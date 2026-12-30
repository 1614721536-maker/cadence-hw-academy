import type { CircuitBlock } from '../types';
import { CORE_TUTOR_NOTES } from '../data/coreTutorNotes';
import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import { extractPartMatchTokens } from './schematicHighlight';

const clean = (s: string) => s.replace(/\*\*|`/g, '').trim();
const norm = (s: string) => s.replace(/_/g, '').toUpperCase();
const words = (s: string) => (s.match(/[a-z][a-z0-9_]*/gi) ?? []).map(norm);

// Keep group values attached to the original card, never assign the entire value string to a single pin.
function entries(block: CircuitBlock) {
  return Object.entries(CORE_TUTOR_NOTES[block.id].parts).map(([name, note]) => {
    const names = name.split(' / ');
    const cards = block.keyParts.filter(card => {
      const heading = card.part.replace(/[（(][^)）]*[)）]/g, '').trim();
      const tokens = extractPartMatchTokens(heading).primary.map(norm);
      return names.some(n => tokens.includes(norm(n)) || heading === n) ||
        (block.id === 'digital-isolator-spi' && name.startsWith('R_S') && heading.startsWith('R_S'));
    });
    return { name, names, note, cards };
  });
}

export function coreTutorParts(block: CircuitBlock): { label: string; target: string }[] {
  return entries(block).flatMap(({ names, cards, note }) => names.map(target => {
    const description = cards[0]?.part.match(/[（(](.+)[)）]$/)?.[1];
    const hint = description || (names.length > 1 ? names.join(' / ') : note.split(/[，。]/)[0]);
    return { label: target + ' · ' + hint, target };
  }));
}

function stepsFor(block: CircuitBlock) {
  return (CORE_TUTOR_NOTES[block.id].steps ?? block.howItWorks)
    .map((s, i) => (i + 1) + '. ' + clean(s).replace(/^[①-⑩]\s*/, '')).join('\n');
}

function checkFor(block: CircuitBlock) {
  const check = CORE_TUTOR_NOTES[block.id].check ?? block.beginnerGuide?.stepByStep.slice(-1)[0];
  return clean(check ?? block.orcadTip);
}

const cardText = (p: CircuitBlock['keyParts'][number]) => p.part + '（' + p.value + '）';
const formulas = (block: CircuitBlock) => block.formulas.map(f =>
  f.name + '　' + f.expr + '\n算例　' + f.example).join('\n');

export function coreTutorContext(block: CircuitBlock): string {
  const notes = CORE_TUTOR_NOTES[block.id];
  const sources = CORE_PART_DEEP_DIVES[block.id].sources;
  return clean([
    '【当前核心电路】' + block.title + '（' + block.category + ' / ' + block.difficulty + '）',
    '【使用场合】' + block.whenToUse,
    '【工程工作原理】\n' + stepsFor(block),
    '【核心器件清单】课件示例值与备选型号，实际限值按型号手册核对\n' + block.keyParts.map(cardText).join('\n'),
    '【逐件深度拆解（连接/工况/计算/故障/测点/改版，与界面单源一致）】\n' + Object.entries(notes.parts).map(([n,s]) => n + '　' + s).join('\n'),
    '【实板验证】' + checkFor(block),
    '【关键计算公式与算例】\n' + formulas(block),
    '【原厂参考资料与型号边界】\n' + sources.join('\n'),
    '【OrCAD / PCB 提示】' + block.orcadTip,
  ].join('\n'));
}

const aliases: Record<string, string[]> = {
  'pmos-reverse': ['稳压管 D1', '齐纳 D1', '保险 F1', 'PPTC F1', '栅源 Q1 D1', 'Vgs Q1 D1', '下拉 R1', '体二极管 Q1', '电容 C1'],
  'buck-basic': ['欠压 EN R_EN1 R_EN2', 'UVLO EN R_EN1 R_EN2', '使能 EN R_EN1 R_EN2', '反馈 FB Rtop Rbot', 'BST C_BST', '自举 C_BST', '电感 L1', '输入电容 CIN', '输出电容 COUT'],
  'ldo-basic': ['输入电容 C1 C2', '输出电容 C3 C4', 'ESR C3', 'TAB U1', '压差 U1'],
  'pmos-highside-softstart': ['EN Q2 R3 R4', 'MCU_EN Q2 R3 R4'],
};

export function coreTutorReply(question: string, block: CircuitBlock): string | null {
  const q = question.trim().replace('在【' + block.title + '】里，', '').split('（常用值 ')[0];
  if (!q || /生活类比|比喻|怎么学|路线图|DRC|ALG00/i.test(q)) return null;
  if (/ldo/i.test(q) && /buck|dcdc/i.test(q)) return null;
  const topic = q.match(/\b(?:i2c|usb-c|rs485|ddr[34]?|ldo|buck|boost|spi|can|jtag)\b/i)?.[0];
  if (topic && ![block.title, block.subtitle, block.summary, ...block.keyParts.map(p => p.part)].join('').toLowerCase().includes(topic.toLowerCase())) return null;
  const parts = entries(block);
  const ids = words(q);
  const matches = (name: string) => /[\u4e00-\u9fff]/.test(name) ? q.includes(name) : ids.includes(norm(name));
  const exact = parts.filter(p => p.names.some(matches));
  const all = /逐个|逐一|逐颗|逐件|逐器件|每一?[颗只]|每一?[个种](?:器件|元件|元器件|零件|组件|电阻|电容)|(?:所有|全部|各个)(?:器件|元件|元器件)|器件清单/.test(q);
  const principle = /原理|阶段|导通|截止|状态切换|工作过程|工作流程|工作状态|怎么工作|如何工作|因果|电流路径|电流回路|信号流|节点电压|不加这个电路|吃透|讲透|拆解|讲清这套/.test(q);
  const bench = /实板|万用表|测点|测法|测哪|怎么测|如何测|示波器|判断好坏|排查|波形/.test(q);
  const calculation = /计算|怎么算|公式|推导|算例|怎么选/.test(q);
  const falsify = /证伪|竞争假设|两种.*假设|排除/.test(q);
  const sweep = /参数变化|推演|增大.*减小|偏大.*偏小|改值/.test(q);
  const tradeoff = /取舍|替代料|成本.*性能|温升.*可靠|换料/.test(q);
  const title = '【' + block.title + '】';
  const check = '实板万用表排查要点与波形验证\n' + checkFor(block);
  const flow = '工作原理与电流路径\n' + stepsFor(block);
  const deepParts = CORE_PART_DEEP_DIVES[block.id].parts;
  const named = parts.filter(p => p.cards.some(c => {
    const descr = c.part.match(/[（(](.+)[)）]$/)?.[1];
    return q.includes(c.part) || Boolean(descr && descr.length > 1 && q.includes(descr)) ||
      extractPartMatchTokens(c.part, c.value).secondary.some(matches);
  }));
  const hints = (aliases[block.id] ?? []).flatMap(a => {
    const [term, ...targets] = a.split(' ');
    return matches(term) ? targets : [];
  });
  const selected = exact.length ? exact : hints.length
    ? parts.filter(p => p.names.some(n => hints.includes(n)))
    : principle && /这套|整个|电路|工作原理|电流路径/.test(q) ? [] : named;
  const unknown = ids.find(id => /^(?:[RCLQDUFYKTJ]|TVS|DZ|FB)\d+[AB]?$/.test(id) &&
    !parts.some(p => p.names.some(n => norm(n) === id)));
  if (!all && unknown && !exact.length) return title + ' 这张图的讲解清单没有 ' + unknown + '。请核对位号或提供它连接的两个节点，不能据相似位号判断作用。';
  if (!selected.length && !all && !principle && !bench && !calculation && !falsify && !sweep && !tradeoff) return null;
  const rows = all || !selected.length ? parts : selected;
  const values = all || !selected.length ? block.keyParts : [...new Set(rows.flatMap(p => p.cards))];
  const details = rows.map(({ name, note }, i) => (i + 1) + '. ' + name + '　' + note).join('\n');
  const sections = [title];
  if (falsify && !all) {
    const faultItems = Object.entries(deepParts)
      .filter(([k]) => !selected.length || selected.some(s => s.name === k))
      .slice(0, 4);
    sections.push(
      '故障证伪训练（双竞争假设与判别测点 · 不以单读数定论）\n' +
      faultItems.map(([k, d], i) => `假设 ${i + 1}（${k} 支路）：${d.faults}\n判别验证：${d.verify}`).join('\n\n')
    );
  }
  if (sweep && !all) {
    const sweepItems = Object.entries(deepParts)
      .filter(([k]) => !selected.length || selected.some(s => s.name === k))
      .slice(0, 5);
    sections.push(
      '参数变化双向推演（增大 / 减小对指标与边界的影响）\n' +
      sweepItems.map(([k, d], i) => `${i + 1}. ${k}：${d.calc}\n边界与失效：${d.faults}`).join('\n')
    );
  }
  if (tradeoff && !all) {
    const tradeItems = Object.entries(deepParts)
      .filter(([k]) => !selected.length || selected.some(s => s.name === k))
      .slice(0, 5);
    sections.push(
      '工程设计取舍与替代料复核清单（成本 / 性能 / 温升 / 可靠性）\n' +
      tradeItems.map(([k, d], i) => `${i + 1}. ${k}：${d.redesign}`).join('\n')
    );
  }
  if (all || (!selected.length && principle)) sections.push(flow);
  if (all || selected.length || (principle && !falsify && !sweep && !tradeoff)) {
    sections.push((all || !selected.length ? '每个器件为什么放在这里' : rows.map(p => p.name).join('、') + ' 的作用') +
      '，删掉或画错会怎样\n' + details);
    if (values.length) sections.push('课件取值（组合项按位号顺序或方案区分）\n' + values.map(cardText).join('\n'));
  }
  if (calculation || all) sections.push('计算依据\n' + formulas(block));
  const sources = CORE_PART_DEEP_DIVES[block.id].sources;
  if (sources.length) sections.push('原厂资料与型号边界\n' + sources.join('\n'));
  sections.push(check);
  return clean(sections.join('\n\n'));
}
