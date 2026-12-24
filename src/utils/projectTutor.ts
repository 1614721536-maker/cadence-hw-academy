import { LEVEL_ZERO_BOM } from '../data/levelZeroBom';
import { PART_SCOPE, PROJECT_PARTS, PROJECT_PART_SOURCES, type StudyPart } from '../data/projectParts';
import type { PROJECTS } from '../data/projects';

type Project = (typeof PROJECTS)[number];
type Part = (typeof LEVEL_ZERO_BOM)[number];
type Ref = Part['ref'];

// The Capture BOM owns the values, package and pin mapping. Keep a teaching note
// for each physical part, including components that share a value or footprint.
const notes: Record<Ref, { role: string; failure: string; check: string }> = {
  J1: {
    role: '引入 5 V，2 脚为两路负载提供共同回流路径。',
    failure: '任一脚开路都可能使整板失电。插座方向画反会使 D1 反偏。',
    check: '以 J1.2 为参考，核对 J1.1 约 5 V。若这里就偏低，先查输入与回线。',
  },
  F1: {
    role: '自恢复保险丝过流发热后阻值增大，限制后级故障电流。500 mA 标注不能用作精确动作点或可用输出电流。',
    failure: '漏装使输入开路，短接则丢失过流保护。保持电流选小或温度过高都可能引起掉压。',
    check: '比较 VIN_5V_RAW 和 D1.A。差值就是 F1 压降，结合正常负载和温度核对降额。',
  },
  D1: {
    role: '肖特基管正接时从 A 向 K 供电，反接时阻断主通路。5V_IN = J1 输入电压 − F1 压降 − D1 正向压降。',
    failure: '漏装或反贴会切断正常供电。短接会失去防反接。换成压降更大的管子会减少 U1 的压差余量。',
    check: '比较 D1.A、D1.K。A 端有电而 K 端异常低时，核对色带和焊点，并排查后级短路。正向压降随电流和温度变化。',
  },
  U1: {
    role: '线性稳压器用负反馈调节导通程度，目标为 3.3 V。可用压差 = 5V_IN − 3.3 V。忽略静态电流时，耗散功率约为压差 × 输出电流。',
    failure: '漏装时 3V3 失去供电。散热片 Tab 与 2 脚内部相连，接地会短路。输入压差不足或过热都会影响稳压。',
    check: '对 U1.1 比较 U1.3 和 U1.2。若输入为 4.8 V，可用压差为 1.5 V，仍须核对实际负载下的压差要求。课程输出验收为 3.25～3.35 V。',
  },
  C1: {
    role: '负载突增时就近补充输入电流。忽略寄生参数，电容承担的电流缺口 ΔI 持续 Δt 时，电压变化约为 ΔI × Δt / C。',
    failure: '漏装或有效容量偏小会放大输入下陷，可能使 U1 暂时失去压差余量。',
    check: '示波器在 U1.3 对就近 GND 看负载变化时的最低电压，再对照 U1.2 是否同步下陷。',
  },
  C2: {
    role: '为 U1 输入端快速变化的电流提供短回路。与 C1 并联，实际高频效果还取决于走线和回流电感。',
    failure: '漏装或离 3 脚过远会削弱本地旁路，即使直流读数合格，输入也可能有尖峰。',
    check: '示波器用短接地弹簧跨 C2 观察 U1.3 的尖峰。长地线可能引入额外振铃。',
  },
  C3: {
    role: '在稳压反馈尚未来得及响应时给负载供电。输出电容的有效容量和等效串联电阻 ESR 都影响环路稳定性。',
    failure: '漏装、减容或换成不同 ESR 的器件可能造成下陷或振荡。固体钽有极性，反贴可能损坏，不能仅按容量替换。',
    check: '先对照所选 U1 手册核对容量、ESR 和极性。示波器跨 C3 看 3V3 的下陷、恢复和持续振荡。',
  },
  C4: {
    role: '给 3V3 的快速负载变化提供局部高频旁路，与负责较长瞬态的 C3 并联。',
    failure: '漏装或回路过长可能使输出尖峰增大。仅保留这颗 0.1 µF 也不能据此判定 U1 稳定。',
    check: '示波器短地弹簧跨 C4 观察 U1.2 的高频纹波，同时对照输入端，区分输入扰动与输出变化。',
  },
  SW1: {
    role: '按下时直接将 KEY_SIG 接到 3V3，松开后由 R2 将其拉低。',
    failure: '漏装或触点开路时按下也无高电平。四脚按键若选到内部常通的一对，LED2 可能一直亮。',
    check: '按下前后 KEY_SIG 稳态应约为 0 V、3.3 V。断电并确认放电后用通断档检查是否只有按下才接通。',
  },
  R1: {
    role: '串在按键与栅极之间，限制栅极充放电峰值并抑制振铃。稳态栅流很小，R1 两端压降接近零。R2 接在 R1 前面，两者没有给按下的栅极分压。',
    failure: '漏装使栅极悬空。换成 0 Ω 会失去串联阻尼，阻值过大则拖慢栅极边沿。',
    check: '按住时比较 KEY_SIG 和 Q1.G。前者 3.3 V、后者 0 V 时，断电、确认放电、松开 SW1，等读数稳定后测 R1 两焊盘。OL 提示开路。若约 100 Ω 而栅源近短路，查连锡或 Q1。',
  },
  R2: {
    role: '给 KEY_SIG 和栅极提供确定的放电路径。按住时电流约 3.3 V / 10 kΩ = 0.33 mA，松开后与 C5 决定衰减速度。',
    failure: '漏装使松开后的电位不确定，LED2 可能延迟熄灭或误亮。阻值大则放电慢，阻值小则按下时耗流大。',
    check: '断电并确认放电、松开 SW1，等读数稳定。忽略其他并联路径时，KEY_SIG 对地约 10 kΩ，Q1.G 对地约 10.1 kΩ。',
  },
  C5: {
    role: '与 R2 并联，松开时储存的电荷通过 R2 释放，可抑制短暂断触。按下时经 SW1 直接充电，不适用同一放电时间常数。',
    failure: '漏装会减弱滤波。容量过大会延长关断过程，也会增加按下时的充电量。',
    check: '示波器在 KEY_SIG 触发下降沿，与 Q1.G 对照。松开后看指数衰减和触点反复接通的波形。',
  },
  Q1: {
    role: 'NMOS 低边开关。按住时 VGS = VG − VS ≈ 3.3 V，漏源通道给 LED2 提供回流。核对该栅压下的导通电阻，阈值电压只表示刚开始导通。',
    failure: '漏装或漏源开路，灯路无回流。漏源短路时，即使松开按键，LED2 也可能常亮。',
    check: '先比较 G、S 两脚求 VGS，再看 D 对 S 的压降和 R4 压降。栅压正确只说明控制信号到达，不能证明负载有电流。',
  },
  R3: {
    role: '限制红灯电流。按红灯示例 Vf = 1.8 V，I ≈ (3.3 − 1.8) V / 1 kΩ = 1.5 mA。',
    failure: '漏装则红灯支路开路。短接失去限流，阻值过小增加电流，过大则亮度下降。',
    check: '比较 3V3 和 LED1.A。已确认阻值正常时，两点压差除以 R3 就是支路电流。',
  },
  LED1: {
    role: '电源指示灯从 3V3 经 R3 取电，不受按键控制。点亮只说明支路有电流。',
    failure: '反贴或开路时，即使 3V3 正常也可能不亮。短路时 R3 仍有电流但灯不发光。',
    check: '先查 J2.2 是否在 3.25～3.35 V，再比较 R3 压降和 LED1 两端压降，核对阴极接地。',
  },
  R4: {
    role: '限制绿灯电流。按改板练习，5V_IN = 4.8 V、Vf = 2.1 V，忽略导通时的 VDS，I ≈ (4.8 − 2.1) V / 1 kΩ = 2.7 mA。',
    failure: '漏装则灯路开路，短接失去限流。改大后电流下降，过小可能超过灯的额定电流。',
    check: '按住时测 5V_IN 与 LED2.A 的差值。先确认 R4 完好，再用压差除以实际阻值求电流。',
  },
  LED2: {
    role: '绿灯从 5V_IN 取电。按下 SW1 后，3V3 控制 Q1 接通回路，电流从 R4 经 LED2、Q1 回到 GND。',
    failure: '漏装、反贴或开路使支路无正常正向电流。若短路，R4 可能有压降但灯仍不亮。',
    check: '按住时依次核对 5V_IN、R4 两端、LED2.K 和 Q1.S。即使 VGS 达到 3.3 V，也要比较灯和开关管各自分到的电压。',
  },
  J2: {
    role: '把两条电源轨和公共地引到板边。1 脚是经保护后的电压，2 脚是稳压输出。',
    failure: '漏装只会失去外接接口，板内灯路仍能工作。1、2 脚错接可能使外部负载过压。禁止从 J2.2 倒灌供电。',
    check: '万用表黑表笔接 J2.3，比较 J2.1 与 D1.K、J2.2 与 U1.2，两组同网读数应各自接近。',
  },
};

const rc = '忽略栅电容和漏电，松开后 τ = R2 × C5 = 10 kΩ × 0.1 µF = 1 ms。经过一个 τ，KEY_SIG 约为 3.3 / e ≈ 1.21 V。这个时间常数不能保证完全消抖，也不能直接当作熄灯时间。';
const flow = [
  '【供电】J1 → F1 → D1 → 5V_IN。保护器件有压降，因此这条网的电压通常低于输入的 5 V。U1 在压差足够时输出 3V3，C1、C2 旁路输入，C3、C4 支撑输出。',
  '【松开】3V3 → R3 → LED1 → GND，红灯常亮。R2 把 KEY_SIG 拉至约 0 V，Q1 截止，绿灯无回流路径。',
  '【按住】3V3 → SW1 → KEY_SIG → R1 → Q1.G，稳态 VGS 约 3.3 V。绿灯的电流另走 5V_IN → R4 → LED2 → Q1 → GND。按键只控制栅极，灯电流不流过按键。',
  '【再松开】' + rc,
].join('\n');
const bench = '【读数条件】按热身板模拟，直流电压用万用表对 J2.3（GND）读数，瞬态用示波器对就近地观察。电阻和通断测量须先断电并确认放电。';
const debug = [
  '【按下后 LED2 不亮】先比较 J2.2、KEY_SIG 和 Q1.G，正常稳态都约为 3.3 V。',
  '① J2.2 就偏低，沿 J1 → F1 → D1 → U1 查输入和压差。J2.2 正常但 KEY_SIG 仍低，先查 SW1 供电与触点。',
  '② ' + notes.R1.check,
  '③ 三点正常，确认 Q1.S 接地，再查 5V_IN 和 R4 两端。若完好的 R4 压降接近零，支路电流也接近零。比较 LED2 两端与 Q1 漏源压降，区分灯路开路、反贴和开关未导通。',
].join('\n');

function describe(part: Part) {
  const note = notes[part.ref];
  const study = (PROJECT_PARTS['l0-b' + part.block] ?? []).find(p => p.ref === part.ref);
  return [
    `【${part.ref} · ${part.value} · ${part.pkg}】${part.wiring}。`,
    note.role,
    study ? '取值与选型：' + study.choice : '',
    '删掉或改错会怎样？' + note.failure,
    '如何验证？' + note.check,
    study ? '改型与重设计：' + study.redesign : '',
  ].filter(Boolean).join('\n');
}

// Recalculate only a single explicit change with units. Do not guess what a
// bare number means or use a measured voltage as a replacement component.
function changeEstimate(q: string, ref: Ref) {
  const change = /(?:改|换|调|变|增大|减小)(?:成|为|至|到|用)?\s*(\d+(?:\.\d+)?)\s*(kΩ?|Ω|欧姆?|千欧姆?|[uμnp]F)(?![a-z])/i.exec(q);
  if (!change) return '';
  const amount = Number(change[1]);
  const unit = change[2].toLowerCase();
  const isCap = unit.endsWith('f');
  if (!Number.isFinite(amount) || (ref === 'C5' ? !isCap : isCap || !ref.startsWith('R'))) return '';
  if (amount === 0) {
    if (ref === 'C5') return '0 容量按移除 C5 分析，原来的 1 ms 衰减不再成立。';
    if (ref === 'R2') return 'R2 若为 0 Ω，按下 SW1 将使 3V3 对地短路。仅作纸面故障分析。';
    return '0 Ω 相当于短接，漏装相当于开路，两者后果不同。' + notes[ref].failure;
  }
  const ohms = amount * (/^k|千/.test(unit) ? 1000 : 1);
  const microfarads = amount * (unit === 'pf' ? 1e-6 : unit === 'nf' ? 1e-3 : 1);
  const fmt = (value: number) => Number(value.toPrecision(4));
  const header = `【只改 ${ref} 为 ${change[1]} ${change[2]} 的纸面估算】`;
  if (ref === 'C5' || ref === 'R2') {
    const r = ref === 'R2' ? ohms : 10000;
    const c = ref === 'C5' ? microfarads : 0.1;
    return header + `松开时 τ ≈ ${fmt(r / 1000)} kΩ × ${fmt(c)} µF = ${fmt(r * c / 1000)} ms。按住时 R2 稳态电流约 ${fmt(3300 / r)} mA。以下为原图基准。`;
  }
  if (ref === 'R3' || ref === 'R4') {
    const red = ref === 'R3';
    return header + `沿用下方示例压降，电流约为 ${red ? '1.5' : '2.7'} V / ${ohms} Ω ≈ ${fmt((red ? 1500 : 2700) / ohms)} mA。实际 Vf 会随电流变化，还须复核额定电流和电阻功耗。以下为原图基准。`;
  }
  if (ref === 'R1') {
    return header + `忽略其他阻抗、栅极初始为 0 V 时，理想阶跃充电初始电流约 3.3 V / ${ohms} Ω ≈ ${fmt(3300 / ohms)} mA。缺少栅电荷和驱动参数，无法给出精确开关时间。`;
  }
  return '';
}

const groups: [RegExp, Ref[]][] = [
  [/输入排针|VIN_5V_RAW/i, ['J1']],
  [/保险丝|PPTC/i, ['F1']],
  [/SS14|肖特基|防反接/i, ['D1']],
  [/AMS1117|散热片|\bTab\b|稳压器/i, ['U1']],
  [/输入电容/, ['C1', 'C2']],
  [/输出电容/, ['C3', 'C4']],
  [/钽电容|固体钽/, ['C3']],
  [/下拉|KEY_SIG|消抖|去抖/i, ['R2', 'C5']],
  [/栅极电阻|栅阻/, ['R1']],
  [/按键|开关按钮/, ['SW1']],
  [/AO3400|\b(?:N?MOS(?:FET)?)\b|低边开关/i, ['Q1']],
  [/红灯|红色电源灯|电源指示灯/, ['R3', 'LED1']],
  [/绿灯|受控灯|绿色受控灯/, ['R4', 'LED2']],
  [/输出排针|测试排针/, ['J2']],
];

const partsIntent = /每(?:一)?[个颗种只件]|逐[个件颗一只]|各个|所有|全部|挨个|器件清单|元件清单|\bBOM\b/i;
const principles = /原理(?!图)|工作过程|工作流程|怎么工作|如何工作|怎么运作|如何运作|怎么运行|如何运行|电流路径|电流回路|电流怎么走|信号与电源流|电源流向|信号流向|逐块拆解|讲透|吃透/;
const purpose = /为什么|怎么|如何|作用|干嘛|干什么|干啥|原理|讲|解释|删|去掉|省|拿掉|移除|不装|换|改|开路|短路|测|算|不亮|常亮|失效|后果|影响|现象|选值/;
const otherIntent = /布线|布板|走线|布局|铺铜|回流路径|网表|导出|下载|快捷键|建库|报错|规则|layout|DRC|Gerber|ALG\d+|学习路线/i;
const refPattern = /\b(?:LED|SW|R|C|J|D|Q|U|F|L|TP|JP|FB)\d+\b/g;
const blockNumber = (q: string) => /(?:模块|分块)\s*([1-4])|第\s*([1-4])\s*块/.exec(q)?.slice(1).find(Boolean);

function warmupReply(q: string, project: Project) {
  const requested: string[] = q.toUpperCase().match(refPattern) ?? [];
  const unknown = requested.filter(ref => !LEVEL_ZERO_BOM.some(p => p.ref === ref));
  const warning = unknown.length ? `Level 0 参考 BOM 没有 ${unknown.join('、')}。请核对项目、位号或补充这颗器件两端的网络名。` : '';
  const diagnosis = /LED2|绿灯|受控灯|Q1\.G|KEY_SIG/i.test(q) && /不亮|不发光|故障|排查|排故|异常|(?:^|[^\d.])0(?:\.0+)?\s*V/i.test(q);
  const block = blockNumber(q);
  let selected = LEVEL_ZERO_BOM.filter(p => requested.includes(p.ref));
  if (!requested.length) {
    const refs = groups.filter(([re]) => re.test(q)).flatMap(([, matches]) => matches);
    selected = LEVEL_ZERO_BOM.filter(p => refs.includes(p.ref));
  }
  const all = partsIntent.test(q) && /器件|元件|零件|部件|物料|位号|BOM|逐件|逐个讲|逐个解释|逐颗讲/i.test(q);
  const explain = !unknown.length && principles.test(q);
  if (block) {
    selected = LEVEL_ZERO_BOM.filter(p => p.block === Number(block) && (!requested.length || requested.includes(p.ref)));
  } else if (!requested.length && /电阻|电容/.test(q) && !selected.length && (partsIntent.test(q) || /这[些个块]|本板/.test(q))) {
    selected = LEVEL_ZERO_BOM.filter(p => (q.includes('电阻') && p.ref.startsWith('R')) || (q.includes('电容') && p.ref.startsWith('C')));
  } else if (all && !requested.length && !selected.length) {
    selected = [...LEVEL_ZERO_BOM];
  }
  if (!selected.length && !explain && !diagnosis) return warning || null;
  const wholeBoard = selected.length === LEVEL_ZERO_BOM.length;
  const showFlow = wholeBoard || (!requested.length && explain && !block && (!selected.length || /板|电路|项目/.test(q)));
  const includeRc = !showFlow && selected.some(p => p.ref === 'R2' || p.ref === 'C5');
  const estimate = selected.length === 1 ? changeEstimate(q, selected[0].ref) : '';
  return [
    warning, estimate,
    showFlow && flow,
    block && project.schematicBlocks[Number(block) - 1]?.role,
    diagnosis && debug,
    wholeBoard && `【逐件核对 · Level 0 的 ${selected.length} 个位号】`,
    ...selected.map(describe),
    includeRc && rc,
    showFlow && !diagnosis && debug,
    bench,
  ].filter(Boolean).join('\n\n');
}

// The higher levels only provide selected parts and functional blocks, not
// a complete board BOM. Keep the answer tied to those blocks.
const focus: Record<string, { match: RegExp; parts: RegExp | null; failure: string }> = {
  'l1-b1': {
    match: /USB-?C|R_CC[12]|\bCC[12]\b|USBLC6|U_ESD|\bF1\b|\bTP[12]\b/i,
    parts: /USBLC6|USB-C/,
    failure: '漏一颗 CC 下拉会让对应插入方向缺少识别路径。若 TP1 有电而 TP2 异常低，先查 F1 和后级负载。',
  },
  'l1-b2': {
    match: /CP2102|\bTP3\b|VREGIN|VBUS|分压上臂|分压下臂/i,
    parts: /CP2102/,
    failure: '上臂开路时下臂把 TP3 拉向地，下臂开路时 TP3 可能升近 TP1。用两个读数区分输入异常与分压支路异常。',
  },
  'l1-b3': {
    match: /ADuM1201|B0505S|\bJP1\b|VDD2|VCC_IO|隔离电源/i,
    parts: /ADuM1201|B0505S/,
    failure: '缺少隔离供电会使副边失去工作电压。隔离器任一通道方向接错都会使完整回环失败。两侧电压各对本侧地判读。',
  },
  'l1-b4': {
    match: /TTL|回环|TXD_ISO|RXD_ISO/i,
    parts: null,
    failure: '串阻漏装会中断对应收发路径。改值时对照排针与芯片端的边沿记录，检查是否出现振铃或过缓。',
  },
  'l2-b1': {
    match: /TPS54331|24V_BUS|5V_SYS|自举电容|续流二极管/i,
    parts: /TPS54331/,
    failure: '续流支路开路会使关断时电感电流失去预期路径。24 V 到 28 V 工作上限只有 4 V 余量，须计入容差和过冲。',
  },
  'l2-b2': {
    match: /STM32|VCAP|NRST|BOOT0|VDDA|晶振/i,
    parts: /STM32/,
    failure: '漏装 BOOT0 下拉会使启动电平失去外部约束。对照复位释放时的 BOOT0 电平和 NRST 波形，区分启动配置与复位问题。',
  },
  'l2-b3': {
    match: /LAN8720|HR911105|RJ45|RMII|REF_CLK|网变|以太网/i,
    parts: /LAN8720|HR911105/,
    failure: '漏装 REF_CLK 串阻会断开时钟路径，阻尼不合适可能出现振铃。对照接收端 50 MHz 时钟和复位采样电平。',
  },
  'l2-b4': {
    match: /ADM2483|ISO3082|GDT|PPTC|SM712|RS-?485/i,
    parts: /ADM2483|GDT/,
    failure: '缺少总线端接可能使反射增大。检查总线两端的实际端接与 A、B 差分波形记录，区分反射和方向控制错误。',
  },
  'l3-b1': {
    match: /LTM465[67]|VOSNS|VFB|PGOOD|12V_BUS|24V_BUS/i,
    parts: /LTM465[67]/,
    failure: '取样点若落在模块端，反馈就看不到负载路径的压降。对照模块端、负载端和 PGOOD 记录。升压支路应另按 VFB 分压核算。',
  },
  'l3-b2': {
    match: /TLP4176|TLP3215|联锁|TB_PG|光继电器/i,
    parts: /TLP4176/,
    failure: '漏装一条支路会让该路失去拉低能力。仅看总线电平无法证明九路都正常，须逐路核对常开、常闭真值表和已有测试记录。',
  },
  'l3-b3': {
    match: /Artix|XC7A35T|FPGA|MT25Q[LU]256|QSPI|CCLK|JTAG/i,
    parts: /XC7A35T|MT25QL256/,
    failure: 'CCLK 串阻漏装会中断 Flash 时钟。结合 MODE、CCLK 和 DONE 记录，区分启动模式选错与配置链路故障。',
  },
  'l3-b4': {
    match: /CDCDB800|ADG1409|ULN2803|CF\w*_LED|PCIe/i,
    parts: /CDCDB800|ADG1409/,
    failure: '仅在选定 AC 耦合方案时，漏装一路隔直电容会中断对应通路。DC 耦合与 AC 耦合须按接收器选择，CDCDB800 输出为 LP-HCSL。面板灯支路则按限流电阻压降求电流，另核对驱动输入。',
  },
};

function boundaryFor(project: Project) {
  return project.level === 3
    ? '仅按图纸和已批准流程的记录分析，不旁路联锁。'
    : project.level === 2
      ? '仅按受控 24 V 算例和已有波形分析，不做宽压扫描或浪涌试验。'
      : '原边与副边分别使用本侧参考地。';
}

function projectStudyParts(project: Project) {
  return project.schematicBlocks.flatMap(b =>
    (PROJECT_PARTS[b.id] ?? []).map(part => ({ block: b, part }))
  );
}

function describeStudyPart(part: StudyPart) {
  return [
    `【${part.ref} · ${part.value}】连接：${part.nodes}。`,
    `机理：${part.mechanism}`,
    `取值与选型：${part.choice}`,
    `删掉或改错会怎样？${part.failure}`,
    `如何验证？${part.check}`,
    `改型与重设计：${part.redesign}`,
  ].join('\n');
}

export function projectTutorParts(project: Project) {
  if (project.level === 0) {
    return LEVEL_ZERO_BOM.map(p => ({ label: p.ref + ' · ' + p.value, target: p.ref }));
  }
  return projectStudyParts(project).map(({ part }) => ({
    label: part.ref + ' · ' + part.value,
    target: part.ref,
  }));
}

function explainBlocks(project: Project, blocks = project.schematicBlocks) {
  const boundary = boundaryFor(project);
  return [
    `【Level ${project.level} · 课件列出的关键器件和工作路径】${boundary}`,
    PART_SCOPE,
    ...blocks.map(b => {
      const group = focus[b.id];
      const studyParts = PROJECT_PARTS[b.id] ?? [];
      return [
        `【${b.title}】${b.role}`,
        ...project.keyChips.filter(c => group?.parts?.test(c.part)).map(c => `${c.part} · ${c.role}。${c.reason}`),
        ...b.connections,
        b.keyValues.join('，'),
        group?.failure,
        b.beginnerTrap,
        ...studyParts.map(describeStudyPart),
        ...(PROJECT_PART_SOURCES[b.id] ?? []).map(source => source.title + " " + source.url),
      ].filter(Boolean).join('\n');
    }),
  ].join('\n\n');
}

export function projectTutorContext(project: Project): string {
  if (project.level !== 0) return explainBlocks(project);
  const l0Sources = ['l0-b1', 'l0-b2', 'l0-b3', 'l0-b4']
    .flatMap(id => PROJECT_PART_SOURCES[id] ?? [])
    .map(s => s.title + ' ' + s.url);
  return [
    flow,
    bench,
    `【Level 0 参考 BOM · ${LEVEL_ZERO_BOM.length} 个位号】`,
    ...LEVEL_ZERO_BOM.map(describe),
    debug,
    l0Sources.length ? '【原厂资料】\n' + l0Sources.join('\n') : '',
  ].filter(Boolean).join('\n');
}

export function projectTutorReply(question: string, project: Project): string | null {
  const q = question.normalize('NFKC').trim();
  if (!q || otherIntent.test(q)) return null;
  if (/LDO/i.test(q) && /Buck|DCDC|DC-DC/i.test(q)) return null;
  if (project.level === 0) {
    if (/I2C|SPI|USB|RS485|FPGA|Buck|运放|比较器|三极管|PMOS|恒流|电荷泵|变压器/i.test(q) && !q.toUpperCase().match(refPattern)) return null;
    return warmupReply(q, project);
  }
  const block = blockNumber(q);
  const allParts = projectStudyParts(project);
  const qTokens = new Set(q.toUpperCase().match(/[A-Z0-9_]+/g) ?? []);
  const matchedParts = !block
    ? allParts.filter(({ part }) => qTokens.has(part.ref.toUpperCase()))
    : [];
  if (matchedParts.length) {
    return [
      `【Level ${project.level} · 教学支路单件拆解】${boundaryFor(project)}`,
      PART_SCOPE,
      ...matchedParts.map(({ block: owner, part }) => [`【${owner.title}】`, describeStudyPart(part), ...(PROJECT_PART_SOURCES[owner.id] ?? []).map(source => source.title + " " + source.url)].join("\n")),
    ].join('\n\n');
  }
  const matches = project.schematicBlocks.filter((b, i) => block ? i + 1 === Number(block) : focus[b.id]?.match.test(q));
  if (matches.length) return explainBlocks(project, matches);
  if (/I2C|USB|RS485|FPGA|运放|比较器|三极管|PMOS|恒流|电荷泵/i.test(q)) return null;
  const refs = q.toUpperCase().match(refPattern);
  if (refs && purpose.test(q)) return `Level ${project.level} 课件未标明 ${refs.join('、')} 的连接。请补充所属模块、料号或两端网络名，才能判断作用及删件后果。`;
  if (partsIntent.test(q) || principles.test(q)) return explainBlocks(project);
  return null;
}
