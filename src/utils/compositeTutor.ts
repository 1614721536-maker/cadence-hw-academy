import type { CompositeCircuit } from '../types';
import { COMPOSITE_DESIGN_GUIDES } from '../data/compositeDesignGuides';
import {
  COMPOSITE_OBSERVATIONS,
  COMPOSITE_SOURCES,
  COMPOSITE_TUTOR_NOTES,
} from '../data/compositeTutorNotes';
import {
  COMPOSITE_CARD_VALUES,
  COMPOSITE_REF_CONDITIONS,
  COMPOSITE_SINGLE_PARTS,
  splitCompositeRefDes,
} from '../data/compositePartValues';

function refs(raw: string) {
  return splitCompositeRefDes(raw.replace('U4A/B', 'U4A/U4B')).flatMap((ref) =>
    ref === 'R_PU1~4' ? ['R_PU1', 'R_PU2', 'R_PU3', 'R_PU4'] : [ref === 'D_SM712' ? 'SM712' : ref]
  );
}

const splitValues: Record<string, string[]> = {
  'C1/C2': ['10µF/50V', '100nF/50V'],
  'C4/C5': ['22µF/16V', '22µF/16V'],
  'C8/C9': ['10µF/10V', '100nF/16V'],
  'C5/C6': ['18pF C0G', '18pF C0G'],
  'R_PU1~4': Array(4).fill('49.9Ω 1%'),
};

function partsFor(comp: CompositeCircuit) {
  const { id } = comp;
  const cards = COMPOSITE_DESIGN_GUIDES[id].componentMatrix;
  const notes = COMPOSITE_TUTOR_NOTES[id].parts;
  const observations = new Map<string, string>();
  for (const [group, check] of Object.entries(COMPOSITE_OBSERVATIONS[id])) {
    for (const ref of group.split(' ')) observations.set(ref, check);
  }
  const entries = COMPOSITE_SINGLE_PARTS[id].flatMap((p) =>
    refs(p.refDes).map((ref, i) => ({
      ref, name: p.name, value: splitValues[p.refDes]?.[i] ?? p.shortVal,
    }))
  );
  // The SVG omits a few components that the module descriptions and design cards name.
  const extras: Record<string, [string, string]> = {
    R5: ['按键串阻', '100Ω'], JP1: ['终端跳线', '2Pin'], R9: ['调试断开电阻', '0Ω'],
  };
  for (const ref of Object.keys(notes)) {
    if (!entries.some(p => p.ref === ref) && extras[ref]) {
      const [name, value] = extras[ref];
      entries.push({ ref, name, value });
    }
  }
  return entries.map(p => {
    const card = cards.find(c => refs(c.refDes).includes(p.ref));
    const note = notes[p.ref];
    return {
      ...p, card, observe: observations.get(p.ref),
      role: note?.[0] ?? card?.whyHere,
      open: note?.[1] ?? card?.ifRemoved,
      change: note?.[2] ?? card?.ifWrongPart,
      block: comp.subBlocks.find(b => b.refdes.some(r => refs(r).includes(p.ref))),
    };
  });
}

export function compositeTutorParts(comp: CompositeCircuit) {
  return partsFor(comp).map(p => ({ label: p.ref + ' · ' + p.name, target: p.ref }));
}

export interface CompositeSinglePartDeepInfo {
  ref: string;
  name: string;
  value: string;
  blockTag?: string;
  blockTitle?: string;
  role: string;
  open: string;
  change: string;
  observe: string;
  keySpec?: string;
  cardRefDes?: string;
}

/**
 * Single-source lookup powering both CompositeCircuitsView interactive single-part
 * deep cards and the offline/remote AI tutor.
 */
export function getCompositePartDeepInfo(
  comp: CompositeCircuit,
  rawRef: string
): CompositeSinglePartDeepInfo[] {
  const all = partsFor(comp);
  const targets = refs(rawRef).map((r) => r.toUpperCase());
  const matched = all.filter((p) => targets.includes(p.ref.toUpperCase()));
  return matched.map((p) => ({
    ref: p.ref,
    name: p.name,
    value: p.value,
    blockTag: p.block?.tag,
    blockTitle: p.block?.title,
    role: p.role ?? '',
    open: p.open ?? '',
    change: p.change ?? '',
    observe: p.observe ?? COMPOSITE_TUTOR_NOTES[comp.id].check,
    keySpec: p.card?.keySpec,
    cardRefDes: p.card?.refDes,
  }));
}

type Part = ReturnType<typeof partsFor>[number];

const compact = (s: string) => s.replace(/\*\*|`/g, '');
const tokens = (s: string): string[] => s.toUpperCase().match(/[A-Z0-9_]+/g) ?? [];
const isReference = /^(?:(?:R|C|L|Q|U|D|J|JP|F|K|Y|SW|T|FB|PTC|LED|MOV|NTC|RT|DB|CX)\d+[A-Z]?|[RC][AB]|[RCDLQJ]_[A-Z0-9_]+)$/;

function focus(comp: CompositeCircuit, question: string) {
  const all = partsFor(comp);
  const q = question.normalize('NFKC').toUpperCase().replace(/\bU4A\s*\/\s*B\b/g, 'U4A/U4B')
    .replace(/\bR_PU1\s*[~～-]\s*4\b/g, 'R_PU1/R_PU2/R_PU3/R_PU4')
    .replace(/\bD_SM712\b/g, 'SM712').replace(/\bC_BLK\b/g, 'C_BULK');
  const other = [...q.matchAll(/\bSYS[- ]?0?(\d+)\b/g)].some(m => Number(m[1]) !== Number(comp.code.slice(4)));
  const module = comp.subBlocks.find(b => q.includes(b.tag.toUpperCase()));
  const found = new Set<Part>();
  const missing = new Set<string>();
  if (comp.id === 'comp-ate-prog-port' && /(?:U2[.\s]?EN|使能脚).{0,10}下拉|下拉.{0,10}(?:U2[.\s]?EN|使能脚)/.test(q)) {
    const pullDown = all.find(p => p.ref === 'R_EN');
    if (pullDown) found.add(pullDown);
  }
  for (const t of tokens(q)) {
    const p = all.find(p => p.ref === t || p.ref.replace(/_/g, '') === t);
    if (p) found.add(p);
    else if (t === 'RCD' && comp.id === 'comp-acdc-flyback-iso') {
      all.filter(p => ['R_C', 'C_C', 'D_C'].includes(p.ref)).forEach(p => found.add(p));
    } else if (isReference.test(t)) missing.add(t);
  }
  if (!found.size && !missing.size && !module) {
    for (const p of all) {
      if (q.includes(p.name.toUpperCase()) && !q.includes('整图')) found.add(p);
    }
  }
  // Accept an exact printed model as well as its refdes. Do not match a
  // different suffix or treat a common resistor/capacitor value as a model.
  if (!found.size && !missing.size && !module) {
    const models = new Set(q.match(/[A-Z0-9]+(?:-[A-Z0-9]+)*/g) ?? []);
    for (const p of all) {
      if (/^[UDQ]\d+[A-Z]?$/.test(p.ref) && /\d.*\d/.test(p.value) && models.has(p.value.toUpperCase())) {
        found.add(p);
      }
    }
  }
  // SYS-03 learners also ask by voltage setting or part number, without a refdes.
  // Keep explicit part, module and missing-reference queries authoritative.
  if (comp.id === 'comp-ate-prog-port' && !found.size && !missing.size && !module &&
      /(?:^|[^\d.])1\.20*\s*(?:V\b|伏)|\b(?:SN)?(?:74)?(?:LVC|AXC)1T45(?:DBVR?)?\b/.test(q)) {
    const translator = all.find(p => p.ref === 'U4');
    if (translator) found.add(translator);
  }
  const selected = module ? all.filter(p => p.block === module || found.has(p)) : Array.from(found);
  return { all, selected, module, missing: [...missing], other };
}

function partLine(p: Part, detailed: boolean) {
  const heading = `${p.ref} · ${p.name}（${p.value}）`;
  if (!detailed) return `${heading}  ${p.role}｜开路：${p.open}｜选值：${p.change}｜测点：${p.observe}`;
  return [
    heading,
    `作用与连接：${p.role}`,
    `删掉会怎样（按开路）：${p.open}`,
    `换值或选错：${p.change}`,
    `测点：${p.observe}`,
    p.card && `所在电路 ${p.card.refDes} 的选型依据：${p.card.keySpec}`,
  ].filter(Boolean).join('\n');
}

function paths(comp: CompositeCircuit) {
  return comp.traces.map(t => `${t.label}：${t.pathChain.join(' → ')}`).join('\n');
}

function phases(comp: CompositeCircuit, selected: Part[] = []) {
  return COMPOSITE_DESIGN_GUIDES[comp.id].stateWalkthrough.map(s => {
    const steps = selected.length
      ? s.causalChain.filter(step => selected.some(p => tokens(step).includes(p.ref)))
      : s.causalChain;
    if (!steps.length) return '';
    return `${s.phase}\n${s.trigger}\n${steps.join('\n')}\n节点：${s.keyNodeState}`;
  }).filter(Boolean);
}

const eachPart = /逐[件颗]|每[颗只]|(?:逐[项个一]|每一?个?|各个?|所有|全部).{0,10}(?:器件|元件|零件|位号|阻容|电阻|电容|料号)|(?:器件|元件)(?:清单|的作用)|逐个讲[？！。\s]*$/;
const whole = /整张图|整图|整套电路|这张图|本图|这幅图|此图|本电路|这[个套]电路|联锁|工况|信号因果|工作流程|回路怎么切换|从上电到稳态/;
const basic = /^(?:请|帮我|给我|再|讲清楚?|解释|讲讲|讲透|说说|详细|分析|一下|这页|当前|这个|电路|底层|工作|基本|运行|什么是|的|\s)*(?:原理|怎么工作|如何工作|怎么测|怎么量|如何测量|怎么排查|联动|测法|讲透|怎么看|没听懂|看不懂|不懂)[呀呢吗？?。\s]*$/;

function check(comp: CompositeCircuit) {
  const sources = COMPOSITE_SOURCES[comp.id];
  return [
    `测法与判断（参考工况）\n${COMPOSITE_TUTOR_NOTES[comp.id].check}`,
    sources?.length ? `原厂资料与型号边界\n${sources.join('\n')}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export function compositeTutorReply(question: string, comp: CompositeCircuit): string | null {
  const { all, selected, module, missing, other } = focus(comp, question);
  const q = question.trim();
  const title = `${comp.code} · ${comp.title}`;
  if (other) return `当前是 ${title}。请切换到所问整图后再核对，跨页同名位号可能是不同器件。`;
  const warning = missing.length ? `本页逐件资料未列出 ${missing.join('、')}，不按相近位号推断。` : '';
  if (!selected.length && !module && warning) return `${comp.code} · ${warning}`;
  const listAll = eachPart.test(q) && (!selected.length || /整张图|全图/.test(q)) && !module;
  const intro = [title, COMPOSITE_REF_CONDITIONS[comp.id]];
  if (!listAll && (selected.length || module)) {
    const blocks = module ? [module] : [...new Set(selected.map(p => p.block))];
    const related = phases(comp, selected);
    return compact([
      ...intro,
      ...blocks.map(b => b && `${b.tag} · ${b.title}\n${b.principle}`),
      ...selected.map(p => partLine(p, !module)),
      ...(module ? comp.traces.filter(t => t.highlightBlockIds.includes(module.id)).map(t => t.steps.join('\n')) : related.slice(0, 2)),
      check(comp), module ? '' : warning,
    ].filter(Boolean).join('\n\n'));
  }
  if (!listAll && (/从零|独立设计|空白|选型|怎么画|交界|胶水|踩坑|架构|为什么这样/.test(q) ||
      !(whole.test(q) || basic.test(q) || q.includes(comp.code)))) return null;
  const measurement = /怎么测|如何测|怎么量|万用表|示波器|排查|测法/.test(q);
  return compact([
    ...intro, paths(comp),
    measurement && !listAll ? check(comp) : '',
    ...phases(comp),
    listAll && `逐个器件（删掉按开路分析）\n${all.map(p => partLine(p, false)).join('\n\n')}`,
    (!measurement || listAll) && check(comp),
  ].filter(Boolean).join('\n\n'));
}

export function compositeTutorContext(comp: CompositeCircuit, question = ''): string {
  const guide = COMPOSITE_DESIGN_GUIDES[comp.id];
  const { all, selected, module, missing, other } = focus(comp, question);
  const focused = !!selected.length && !other;
  const rows = focused ? selected : all;
  const cards = guide.componentMatrix.filter(c => rows.some(p => p.card === c));
  const related = focused ? phases(comp, selected) : [];
  return compact([
    `【当前进阶整图】${comp.code} ${comp.title}（${comp.domain} / ${comp.sheetName}）`,
    `【独立设计目标】${guide.designGoal}`, COMPOSITE_REF_CONDITIONS[comp.id],
    other && '提问图号不一致，请先说明，禁止跨图套用位号。',
    missing.length > 0 && !module && `本页逐件资料未列出 ${missing.join('、')}，勿按相近位号推断。`,
    focused && `【聚焦】${selected.map(p => p.ref).join('、')}`,
    `【子模块组成】\n${comp.subBlocks.map(b => `${b.tag} ${b.title}（${b.refdes.join(',')}）${b.role}`).join('\n')}`,
    paths(comp),
    (related.length ? related : phases(comp)).join('\n'),
    `【核心器件清单】\n${rows.map(p => partLine(p, false)).join('\n')}`,
    `【取值与选型】\n${cards.map(c => `${c.refDes} ${COMPOSITE_CARD_VALUES[comp.id][c.refDes]} ${c.keySpec}`).join('\n')}`,
    check(comp),
    `【交界处隐藏坑】${comp.interfaceTraps.map(t => `${t.boundary}[${t.glueParts}] ${t.ifIgnored}`).join('\n')}`,
    !focused && `【架构取舍要点】${guide.architectureWhy.map(a => `${a.naiveIdea} → ${a.whyItFails}`).join('\n')}`,
    !focused && `【从零设计步骤】${guide.designFromScratch.map(s => `${s.stepTitle} ${s.keyConstraint}`).join('\n')}`,
  ].filter(Boolean).join('\n'));
}
