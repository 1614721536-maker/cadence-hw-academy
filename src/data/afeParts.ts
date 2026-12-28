import type { ProductSpec } from './productSpec';
import { fmt } from './studio';

export type BoardPartSpec = {
  ref: string;
  name: string;
  value: (s: ProductSpec) => string;
  pkg: string;
  nodes: string;
  selectionBasis: string;
  normal: (s: ProductSpec) => string;
  ifRemoved: string;
  ifShorted: string;
  ifChanged: string;
  faultCheck: string;
  retest: string;
};

export function c1Budget(s: ProductSpec) {
  const t90 = Math.log(10) * s.tauUs * 1.01;
  return { design: t90 * 1.10, bom: t90 * 1.05 };
}

export const BOARD_AFE_PARTS: BoardPartSpec[] = [
  {
    ref: 'D_AIN', name: '入口双向 TVS', pkg: 'SMB',
    nodes: 'J_AIN.1 / TP_VIN ↔ 输入回流地',
    value: () => 'SMBJ18CA · VRWM 18 V',
    selectionBasis: '正常时只允许小漏电。浪涌时就近分流，缩短回路以降低寄生电感引起的附加残压。18 V 是反向工作电压，击穿和钳位电压需另查。',
    normal: s => `正常满量程时 TP_VIN ≈ ${s.vin} V。分压支路约 ${fmt(1000 * s.vin / (s.r1 + s.r2), 2)} µA，端口总电流还包含 TVS 漏电。`,
    ifRemoved: '室温静态读数可能完全正常，但入口失去这条瞬态泄放路径。',
    ifShorted: '端口对地短路，限流激励下 TP_VIN 接近 0 V。先断电排查，不能提高电流硬推。',
    ifChanged: '工作电压选低会增加漏电或提前导通风险。选得过高又可能使后级承受过大残压。',
    faultCheck: '断电放电后隔离测双向低阻故障。万用表两向均高阻不能证明钳位能力，另核对器件丝印及规定脉冲条件。',
    retest: '换回核定料号后比对输入端电压、漏电与温升。瞬态抗扰度须按产品规范单独验证。',
  },
  {
    ref: 'R1', name: '分压上臂', pkg: '0805',
    nodes: 'TP_VIN → R1 → TP_SENSE',
    value: s => `${s.r1} kΩ ±1% · 25 ppm/°C`,
    selectionBasis: '与 R2 设定增益，并限制分压电流。按实际料号核对工作电压和脉冲耐量，封装尺寸不能代表耐压。',
    normal: s => `满量程压降 = VIN − VSENSE ≈ ${fmt(s.vin - s.finalV, 3)} V，耗散 ≈ ${fmt((s.vin - s.finalV) ** 2 / s.r1, 3)} mW。`,
    ifRemoved: '上臂断路，C1 经 R2 放电。TP_VIN 正常，TP_SENSE 稳态接近 0 V。',
    ifShorted: '分压失效，输入可能直接过压损坏运放。断电检查，禁止按满量程激励。',
    ifChanged: '只增大 R1 时，R2 / (R1 + R2) 下降，终值变小。并联等效阻值变大，上升变慢。',
    faultCheck: '断电隔离测 R1 及焊盘连续性，并核对 SENSE 对地是否短路。零输出也可能来自 R2 或 C1 短路。',
    retest: '恢复阻值后按多点输入检查增益，复核满量程分压支路电流 ≤ 180 µA。',
  },
  {
    ref: 'R2', name: '分压下臂', pkg: '0603 / 0805',
    nodes: 'TP_SENSE → R2 → TP_AGND',
    value: s => `${s.r2} kΩ ±1% · 25 ppm/°C`,
    selectionBasis: '提供确定的直流回路，决定输出比例。两臂相对漂移影响比值，R1 偏高且 R2 偏低时输出最小。',
    normal: s => `VSENSE = VIN × R2 / (R1 + R2) ≈ ${fmt(s.finalV, 3)} V，IR2 ≈ ${fmt(s.finalV * 1000 / s.r2, 2)} µA。`,
    ifRemoved: '失去下拉通路，SENSE 被 R1 上拉，可能超出运放输入允许范围。钳位路径和电压视实际器件而定。',
    ifShorted: 'TP_SENSE 接近 0 V，R1 仍有电流。与上臂断路的关键区别是 R1 是否有电流。',
    ifChanged: '只增大 R2，输出比例和并联等效阻值都变大，终值抬高、上升变慢。',
    faultCheck: '若 SENSE 异常抬高，停止激励并断电。检查对地焊点与过孔，必要时隔离测 R2，排除在路并联影响。',
    retest: '恢复后由低输入逐步核对传输比例，并在最大允许工作温度复核最坏输出窗口。',
  },
  {
    ref: 'C1', name: '输入低通滤波', pkg: '0603 · 按实料复核',
    nodes: 'TP_SENSE → C1 → TP_AGND，与 R2 并联',
    value: s => `${s.c1} nF ±5% · C0G/NP0 50 V`,
    selectionBasis: '与 R1 ∥ R2 形成一阶低通。选 C0G 减小偏压和温度引起的容值变化。设计练习按 ±10% 留裕量，实际 BOM 按 ±5% 复核。',
    normal: s => `τ = (R1 ∥ R2) × C1 = ${fmt(s.tauUs, 2)} µs。t10–90 ≈ ${fmt(Math.log(9) * s.tauUs, 2)} µs，截止频率约 ${fmt(1e3 / (2 * Math.PI * s.tauUs), 3)} kHz。`,
    ifRemoved: '只剩寄生电容，SENSE 边沿变快，高频干扰衰减变弱。静态分压可能正常。',
    ifShorted: '将 SENSE 拉到地，与 R2 短路症状相似。不能只看一个电压值判定是哪一颗。',
    ifChanged: '若 C1 翻倍且其余参数不变，理论上升时间翻倍。两只电阻同比例增大也会得到相同波形。',
    faultCheck: '记录 TP_SENSE 的终值和上升时间。先复核分压支路电流，再隔离测量容值以区分错料。',
    retest: '用相同阶跃和探头重测，比较 t10–90 与 ln(9) × τ，并核对末段确实留在误差带内。',
  },
  {
    ref: 'U_BUF', name: '单位增益缓冲运放', pkg: 'SOT23-5 · 核对脚位',
    nodes: 'IN+ 接 TP_SENSE，IN− 回接 OUT，OUT 在 R_ISO 前',
    value: () => '3.3 V · RRIO · 单位增益稳定',
    selectionBasis: '负反馈使输出跟随 SENSE，主要由运放向 ADC 提供瞬态充电电流。替换时分别复核输入共模、输出摆幅、失调、静态电流和容性负载。',
    normal: s => `满量程 TP_AMP ≈ TP_SENSE ≈ ${fmt(s.finalV, 3)} V。题设空载直流跟随误差目标 ≤ 5 mV。`,
    ifRemoved: 'SENSE 与运放输出焊盘之间开路，ADC 侧失去驱动，读数由残余电荷、漏电与外部负载决定。',
    ifShorted: '仅在移除运放并跨接输入与输出的假设下才变成高源阻直采。运放仍在位时跨接会改变反馈和驱动路径。',
    ifChanged: '共模范围不够可导致跟随失真。输出摆幅还受负载和温度影响，不能用同一个固定压降替代两项检查。',
    faultCheck: '先测 TP_3V3A，再随输入扫幅同步看 TP_SENSE 与 TP_AMP。若仅负载增大后偏差加重，复核输出驱动能力。',
    retest: '恢复经核定的运放后对比输入与输出，多点确认直流误差，并在实际 ADC 采样条件下检查振铃与建立。',
  },
  {
    ref: 'C_BUF', name: '运放电源去耦', pkg: '0402',
    nodes: 'U_BUF.V+ ↔ TP_AGND，紧贴电源引脚',
    value: () => '100 nF · X7R · 10 V',
    selectionBasis: '在高频电源回路内本地供电，缩小瞬态电流回路。检查直流偏压下有效容量、走线和地过孔寄生电感。',
    normal: () => 'TP_3V3A 目标 3.30 V ±2%。理想 100 nF 独立供给 1 mA、100 ns 时，ΔV = IΔt / C = 1 mV。',
    ifRemoved: '平均电源电压可能正常，但 ADC 采样或负载切换时电源脚尖峰增大，可能耦入信号。',
    ifShorted: '模拟电源对地短路，可能导致整条 3.3 V 模拟电源掉压。断电检查，避免持续加电。',
    ifChanged: '有效容量仅 10 nF 时，同一理想脉冲产生约 10 mV 压降。实际值还受电源阻抗及寄生参数影响。',
    faultCheck: '短地弹簧贴近运放电源脚观察，比较采样开、关状态下的电源扰动与输出尖峰时间关系。',
    retest: '补装后用相同探头、带宽和负载比较。按题设 20 MHz 限宽核对纹波 < 15 mVpp，另用足够带宽排查窄尖峰。',
  },
  {
    ref: 'R_ISO', name: '容性负载隔离电阻', pkg: '0402',
    nodes: 'TP_AMP（运放输出）→ R_ISO → TP_ADC（PA0）',
    value: () => '49.9 Ω ±1%',
    selectionBasis: '在运放反馈取样点之后串入电阻，减轻大电容对环路稳定性的影响。阻值太大又会增加负载压降和建立时间。',
    normal: () => '空载时两端直流压差接近 0 V。若通过 100 µA，压降约 4.99 mV。与 1 nF 形成的局部 RC 为 49.9 ns。',
    ifRemoved: '串联通路开路，TP_AMP 可以正常跟随，但 PA0 失去驱动。TP_ADC 可能保留旧电压或随漏电漂移。',
    ifShorted: '用 0 Ω 跨接才会让运放直接驱动 C_ADC。具体是否振铃取决于运放、负载和布局。',
    ifChanged: '误贴 10 kΩ 时与 1 nF 构成约 10 µs 局部 RC，采样窗口内可能来不及建立。',
    faultCheck: '断电隔离测阻区分开路、0 Ω 和错料。示波器同步看 TP_AMP 与 TP_ADC，在采样触发附近比较两侧动态差异。',
    retest: '恢复 49.9 Ω 后复查两测点直流差与过冲，分别改变采样速率和负载，确认 ADC 达到所需精度。',
  },
  {
    ref: 'C_ADC', name: 'ADC 输入电荷缓冲', pkg: '0402',
    nodes: 'TP_ADC / PA0 → C_ADC → TP_AGND',
    value: () => '1 nF ±5% · C0G 50 V',
    selectionBasis: '片内采样开关闭合时由外部电容就近补充电荷，减小引脚电压突变。采样间隔内由运放经 R_ISO 重新充电。',
    normal: s => `稳态空载 TP_ADC ≈ ${fmt(s.finalV, 3)} V。若瞬间抽取 5 pC 且忽略驱动补充，ΔV = ΔQ / C ≈ 5 mV。`,
    ifRemoved: '采样回冲直接影响 PA0，万用表看到的平均电压可能正常，连续采样的码值却可能波动。',
    ifShorted: 'PA0 被拉到地，运放经 R_ISO 驱动近短路，可能触发限流或过热。先断电隔离排查。',
    ifChanged: '电容增大可减小单次电荷扰动，却会延长恢复时间。10 nF 与 49.9 Ω 对应局部时间常数 499 ns。',
    faultCheck: '比较采样开、关时 TP_ADC 的毛刺和原始码分布，再与 TP_AMP 同步对照。核对探头自身电容。',
    retest: '恢复容值后在最短采样时间与最大通道切换阶跃下检查码值。局部 RC 估算不能代替 ADC 精度验证。',
  },
];
