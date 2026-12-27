// A probe yields one reading under each hypothesis. Only simulated data is used.
type Pair = [number, number];
type Probe = { point: string; unit: string; reads: Pair; why: string };
type Model = { symptom: string; route: string; hypotheses: [string, string]; probes: Probe[]; verify: string };
export type Differential = { id: string; title: string; related: string; build: (variant: number) => Model };
const n = (v: number) => Number(v.toFixed(4));

export const DIFFERENTIAL: Differential[] = [
  {
    id: 'compare-gate', title: '同一栅压 · 下拉开路还是漏电增大？', related: 'part-sys02',
    build(i) {
      const leak = [100, 80, 120, 60][i];
      const r3 = [10, 20, 15, 12][i];
      const lower = [15, 10, 5, 20][i];
      const branch = 10 + lower;
      const vg = leak * branch / 1000;
      return {
        symptom: '拔掉 USB 后，Q1.G 对地稳定在 ' + n(vg) + ' V。PA9 高阻，忽略其他漏电。',
        route: 'D1 向栅极注入电流。R3 为 ' + r3 + ' kΩ，另一条泄放支路由 R10（10 kΩ）与 R11（' + lower + ' kΩ）串联，PA9 接中点。',
        hypotheses: ['R3 开路，D1 漏电 ' + leak + ' µA', 'R3 正常，D1 漏电 ' + n(leak * (1 + branch / r3)) + ' µA'],
        probes: [
          { point: 'PA9 对地电压', unit: 'V', reads: [vg * lower / branch, vg * lower / branch], why: '两种情况下分压支路都完好，PA9 都是栅压乘以 R11 / (R10 + R11)。' },
          { point: '断电放电，隔离 D1 和 PA9 后测栅极网络对地电阻', unit: 'kΩ', reads: [branch, r3 * branch / (r3 + branch)],
            why: 'R3 开路时只剩 R10 与 R11 串联。R3 正常时两路并联，等效电阻减小，较大的漏电仍能产生相同栅压。' },
          { point: 'R10、R11 支路电流', unit: 'µA', reads: [leak, leak], why: '栅压相同，R10 与 R11 支路的电流就相同。需核查另一条路径。' },
        ],
        verify: '恢复原装配并核实漏电条件，再比较 Q1.G 与同一时刻的 Q1.S。仅凭栅压不能判断带载能力。',
      };
    },
  },
  {
    id: 'compare-sense', title: '负载零电流 · 分流器还是负载开路？', related: 'part-ate',
    build(i) {
      const v = [3.3, 2.5, 3, 1.8][i];
      return {
        symptom: '电源端稳定在 ' + v + ' V，监测到负载电流为 0 mA。只考虑一个开路点。',
        route: '稳压源 → 0.1 Ω 分流器 → DUT+ → 33 Ω 假负载 → 地。忽略表计负载、偏置和漏电。',
        hypotheses: ['分流器开路，负载完好', '分流器完好，负载开路'],
        probes: [
          { point: 'DUT+ 对地电压', unit: 'V', reads: [0, v], why: '分流器断开时负载将节点拉到地。负载断开时分流器没有压降，下游与上游等电位。' },
          { point: '分流器上游对地电压', unit: 'V', reads: [v, v], why: '上游直连稳压源，无法区分下游的两个断点。' },
          { point: '假负载耗散功率', unit: 'mW', reads: [0, 0], why: '两个假设下支路电流都为零，功耗也都是零。' },
        ],
        verify: '恢复回路后用 V源 ÷ 33.1 Ω 估算电流，再看分流器两端的毫伏差。开路时不应套用放大器线性增益。',
      };
    },
  },
  {
    id: 'compare-rc', title: '启动延迟相同 · R1 还是 C1 贴错？', related: 'part-rc',
    build(i) {
      const scale = [2, 3, 4.7, 1.5][i];
      return {
        symptom: 'EN 达到输入终值的约 63.2% 用了 ' + scale + ' ms。阶跃前 C1 已完全放电。',
        route: '3.3 V 阶跃 → R1 → EN，C1 从 EN 接地。原值 10 kΩ / 100 nF，EN 输入高阻。τ = R × C。',
        hypotheses: ['R1 改成 ' + n(10 * scale) + ' kΩ，C1 不变', 'C1 改成 ' + n(100 * scale) + ' nF，R1 不变'],
        probes: [
          { point: 'EN 充电终值', unit: 'V', reads: [3.3, 3.3], why: '忽略漏电时稳态电流为零，R1 没有压降。' },
          { point: '到达 63.2% 终值的时间（近似一个 τ）', unit: 'ms', reads: [scale, scale], why: '时间常数只给出乘积。单看 EN 的理想波形，无法区分 R 与 C。' },
          { point: '阶跃刚发生时 R1 的充电电流', unit: 'µA', reads: [330 / scale, 330], why: '电容电压不能突变，初始电流为 3.3 V ÷ R1。只换电容不改变这一瞬间的电流。' },
        ],
        verify: '在断电放电后的模拟记录中独立核对阻值和容量，再检查 EN 越过实际使能门限的时间。',
      };
    },
  },
  {
    id: 'compare-bus', title: '差压为零 · A 上拉还是 B 下拉断开？', related: 'part-rs485',
    build(i) {
      const v = [3.3, 3.2, 3.4, 3.25][i];
      return {
        symptom: '空闲时 A − B 为 0 V，隔离侧电源为 ' + v + ' V。假设所有驱动高阻，只发生一次开路。',
        route: '隔离侧电源 → R_PU（390 Ω）→ A → 两端终端并联（60 Ω）→ B → R_PD（390 Ω）→ GND_ISO。忽略输入电流。',
        hypotheses: ['R_PU 开路，下拉正常', 'R_PD 开路，上拉正常'],
        probes: [
          { point: '偏置回路电流', unit: 'mA', reads: [0, 0], why: '上拉或下拉任一开路都切断直流偏置回路。' },
          { point: 'A 对 GND_ISO 电压', unit: 'V', reads: [0, v], why: '终端中没有电流，A 和 B 等电位。剩下的下拉把两线拉低，剩下的上拉把两线拉高。' },
          { point: 'B 相对 A 的电压', unit: 'V', reads: [0, 0], why: '把表笔对调仍只能看到零差压，无法判断共模电位。' },
        ],
        verify: '恢复后再看 A − B，预计约为隔离侧电压 × 60 / 840。仅按这一理想直流模型判断，另核实接收门限和实际波形。',
      };
    },
  },
];

export const differentialById = (id?: string) => DIFFERENTIAL.find(x => x.id === id);

export function compareTrial(task: Differential, a: string[]) {
  const [variant, fault, point, guessA, guessB, stage, diagnosis] = a;
  const valid = /^[0-3]$/.test(variant) && (fault === '0' || fault === '1');
  const model = task.build(valid ? Number(variant) : 0);
  const probe = model.probes.find((_, index) => String(index) === point);
  const separate = !!probe && probe.reads[0] !== probe.reads[1];
  const numeric = [guessA, guessB].every(v => /^\d+(?:\.\d+)?$/.test(v?.trim() ?? ''));
  const predicted = numeric && !!probe && [guessA, guessB].every((v, i) => Math.abs(Number(v) - probe.reads[i]) <= .005000001);
  const measured = valid && !!probe && numeric && (stage === 'read' || stage === 'done');
  const done = measured && stage === 'done';
  const passed = done && predicted && separate && diagnosis === fault;
  return { model, probe, separate, numeric, predicted, measured, done, passed, valid };
}

export function comparePassed(task: Differential, a: string[]) {
  return compareTrial(task, a).passed || compareTrial(task, a.slice(7, 14)).passed;
}

export function nextTrial(task: Differential, a: string[]) {
  const prev = compareTrial(task, a);
  const variant = prev.valid ? (Number(a[0]) + 1 + Math.floor(Math.random() * 3)) % 4 : 0;
  const record = prev.passed ? a.slice(0, 7) : a.slice(7, 14);
  return [String(variant), Math.random() < .5 ? '0' : '1', '', '', '', '', '', ...record];
}
