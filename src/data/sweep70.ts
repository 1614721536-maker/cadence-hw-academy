import type {CircuitBlockId} from '../types';
export const showNum=(v:number)=>String(+v.toPrecision(5));
export type Sweep={label:string;initial:number;calc:(x:number)=>number;why:string;step:(x:number,y:number)=>string};
function exercise(label:string,initial:number,calc:(x:number)=>number,why:string,step:(x:number,y:number)=>string):Sweep{
  return {label,initial,calc,why,step};
}
// Table interpolation for the visible 1.1–1.65 kΩ window, not a device model.
// The chart omits the unsupported region. Clamp the plotting helper to the nearest endpoint.
function chargeEstimate(r:number) {
  const points=[[1100,1],[1200,.9],[1400,.78],[1600,.69],[2000,.58]];
  if (r<=points[0][0]) return points[0][1];
  for (let i=1;i<points.length;i++){
    const [a,x]=points[i-1], [b,y]=points[i];
    if(r<=b)return x+(r-a)*(y-x)/(b-a);
  }
  return points[points.length-1][1];
}
export const sweeps:Record<CircuitBlockId,Sweep>={
  'pmos-reverse': exercise('钳位幅值 VZ / V',10,x=>-x,'钳位建立时 VG 比 VS 低 VZ。检查齐纳膝点和栅极极限。',(x,y)=>`VGS = VG − VS = −VZ = −${showNum(x)} = ${showNum(y)} V`),
  'pmos-highside-softstart': exercise('上拉 R1 / kΩ',100,x=>-24*x/(x+100),'忽略驱动管压降，由两电阻串联电流求 R1 压降。另核算浪涌与开启损耗。',(x,y)=>`VGS = −24 × R1 / (R1 + 100) = −24 × ${showNum(x)} / (${showNum(x)} + 100) = ${showNum(y)} V`),
  'power-oring': exercise('备路正向压降 / V',0.45,x=>12-x,'备路单独供电，沿回路扣除二极管压降。实际压降随温度和电流变。',(x,y)=>`V_BUS = 12 − VF = 12 − ${showNum(x)} = ${showNum(y)} V`),
  'ldo-basic': exercise('固定输出设定 / V',3.3,x=>x,'线性稳压成立时输出跟随设定。若设定加压差超过供电则模型失效。',(x,y)=>x>3.7?`可用压差 5 − ${showNum(x)} = ${showNum(5-x)} V < 1.3 V，无法保证稳压。`:`可用压差 5 − ${showNum(x)} = ${showNum(5-x)} V ≥ 1.3 V，稳压环路锁定 VOUT = ${showNum(y)} V`),
  'buck-basic': exercise('占空比 / %',27.5,x=>12*x/100,'令一个周期的电感伏秒代数和为零。仅适用于理想 CCM，闭环占空比不能随意指定。',(x,y)=>`理想 CCM 伏秒平衡：VOUT = VIN × D = 12 V × ${showNum(x)}% = ${showNum(y)} V`),
  'boost-basic': exercise('输出电流 / A',0.5,x=>12*x/4.4,'输入功率等于输出功率除以效率，输入均值不代表开关峰值。',(x,y)=>`I_IN = (VOUT × IOUT) / (η × VIN) = (12 × ${showNum(x)}) / (0.88 × 5) = ${showNum(y)} A`),
  'esd-tvs-protect': exercise('脉冲电流 / A',10,x=>405/x,'由两级电压差除以峰值电流求临界阻值。严格大于临界值才满足题设不等式，实际要验证脉冲能量。',(x,y)=>`R_DEC_min = (V_spark − V_C) / I_pp = (450 − 45) / ${showNum(x)} = ${showNum(y)} Ω`),
  'buck-boost-4sw': exercise('输入电压 / V',5,x=>36/(x*.9),'输出功率固定，按输入侧功率平衡折算。效率随工况变化，此处固定。',(x,y)=>`P_OUT = 12 V × 3 A = 36 W → I_IN = 36 / (${showNum(x)} × 0.9) = ${showNum(y)} A`),
  'charge-pump-neg': exercise('负载电流 / mA',100,x=>-(5-x*.0035),'用等效输出阻抗计算压降，再按反相输出方向标负号。',(x,y)=>`VOUT = −(5 − ${showNum(x)} mA × 3.5 Ω) = −(5 − ${showNum(x*.0035)}) = ${showNum(y)} V`),
  'flyback-isolated': exercise('假设次级电压 / V',12,x=>x*2.495/12,'只推演次级分压网络。假设设计工作点为 12 V，忽略 REF 输入电流，分压比取 2.495/12。下方读数为采样电压，TL431 内部基准保持不变。',(x,y)=>`V采样 = ${showNum(x)} × 2.495 / 12 = ${showNum(y)} V。${Math.abs(x-12)<1e-8?'采样点与标称基准一致，仍需复核阴极电流及环路稳定性。':`采样点${x>12?'高于':'低于'}标称基准，假定光耦负反馈正常且未饱和，控制器趋向${x>12?'减少':'增加'}传输功率。该点为暂态假设。`}`),
  'pi-lc-filter': exercise('电感量 / µH',2.2,x=>Math.sqrt(x),'令电感与电容电抗相等得特征阻抗。阻尼还需看实际源和负载。',(x,y)=>`Z0 = √(L / C) = √(${showNum(x)} µH / 1 µF) = ${showNum(y)} Ω`),
  'liion-charger-path': exercise('设定电阻 / Ω',1100,chargeEstimate,'南京拓品 TP4056 REV_2.3 第 8 页，表内近似线性插值，非实测。1.1 kΩ 对应 1 A，1.2 kΩ 约 0.9 A。实际还受热调节和输入限制。',(x,y)=>x<1100?'低于表列电阻范围，禁止外推。':`R_PROG = ${showNum(x)} Ω，按相邻表值估算 I_BAT ≈ ${showNum(y)} A`),
  'ideal-diode-efuse': exercise('采样电阻 / mΩ',10,x=>50/x,'门槛电压除以电阻得到触发电流，继续核算压降和过载时间。',(x,y)=>`I_LIM = V_th / R_SNS = 50 mV / ${showNum(x)} mΩ = ${showNum(y)} A`),
  'acdc-rectifier-front': exercise('泄放电阻 / MΩ',1,x=>330*x,'由一阶自然响应求 τ，仅纸面核算。时间常数不代表可触碰时间。',(x,y)=>`τ = R_BLEED × CX1 = ${showNum(x)} MΩ × 0.33 µF = ${showNum(y)} ms`),
  'cap-multiplier-refbuf': exercise('基极电阻 / kΩ',1,x=>12-x-.7,'按课件近似固定 1 mA 基极电流，扣除电阻与发射结压降。实际放大倍数有离散性。',(x,y)=>`VOUT = 12 − (${showNum(x)} kΩ × 1 mA) − 0.7 = ${showNum(y)} V`),
  'bjt-switch': exercise('基极电阻 / Ω',270,x=>2.6/x,'基极支路按固定结压降求电流，饱和条件和 GPIO 输出能力还需另查。',(x,y)=>`I_B = (3.3 − 0.7) / ${showNum(x)} Ω = 2.6 / ${showNum(x)} = ${showNum(y)} A`),
  'nmos-lowside': exercise('负载电阻 / Ω',12,x=>12/(x+.05),'串联回路分担供电压降。仅计算阻性负载的导通状态。',(x,y)=>`I_D = 12 V / (R_load + RDS(on)) = 12 / (${showNum(x)} + 0.05) = ${showNum(y)} A`),
  'uln2803-driver': exercise('线圈电阻 / Ω',720,x=>23/x,'从供电扣除达林顿饱和压降后求稳态电流，叠加各路热耗。',(x,y)=>`I_coil = (24 − 1.0) / ${showNum(x)} Ω = 23 / ${showNum(x)} = ${showNum(y)} A`),
  'level-shift-mos': exercise('两边相同上拉 / kΩ',2.2,x=>.0083/x,'低态近似零伏，两路上拉电流相加。阻值也受释放边沿约束。',(x,y)=>`I_sink = (3.3 + 5.0) V / (${showNum(x)} × 10³ Ω) = ${showNum(y)} A`),
  'h-bridge-motor': exercise('回馈能量 / J',.2,x=>Math.sqrt(576+2*x/470e-6),'由电容储能增量反求峰值。忽略吸收、钳位与损耗，离线评估。',(x,y)=>`V_pk = √(24² + 2 × ${showNum(x)} / 470 µF) = √(576 + ${showNum(2*x/470e-6)}) = ${showNum(y)} V`),
  'halfbridge-bootstrap': exercise('栅电荷 / nC',40,x=>.04*x,'用电荷除以容许压降，再用本例假设的 20 倍裕量。需另算静态电流和漏电。',(x,y)=>`C_BOOT = 20 × ${showNum(x)} nC / 0.5 V = ${showNum(x*40)} nF = ${showNum(y)} µF`),
  'relay-snubber-photomos': exercise('稳压管电压 / V',18,x=>24+x+.7,'关断时电源、钳位和二极管压降叠加。寄生尖峰与容差另算。',(x,y)=>`V_D_pk = VCC + VZ + VF = 24 + ${showNum(x)} + 0.7 = ${showNum(y)} V`),
  'level-shift-dir-ioff': exercise('OE 上拉 / kΩ',10,x=>.0018/x,'OE 被拉低时计算直流通路，还需检查掉电漏电和默认状态。',(x,y)=>`I_OE = VCCA / R_OE = 1.8 V / (${showNum(x)} × 10³ Ω) = ${showNum(y)} A`),
  'opamp-amp-buffer': exercise('反馈电阻 / kΩ',20,x=>1+x/10,'线性负反馈使反馈分压等于输入。超出摆幅后不再成立。',(x,y)=>`Av = 1 + Rf / Rg = 1 + ${showNum(x)} / 10 = ${showNum(y)} V/V`),
  'adc-conditioning': exercise('分压下臂 / kΩ',12.1,x=>24*x/(100+x),'串联电流乘下臂电阻。空载公式不含采样负载，注意超量程。',(x,y)=>`V_TH = 24 × ${showNum(x)} / (100 + ${showNum(x)}) = ${showNum(y)} V`),
  'current-sense-highside': exercise('负载电流 / A',2,x=>x,'电阻产生差分电压，乘增益。检查共模范围和输出摆幅。',(x,y)=>`VOUT = 50 × (${showNum(x)} A × 20 mΩ) = 50 × ${showNum(x*20)} mV = ${showNum(y)} V`),
  'hysteresis-comparator': exercise('正反馈电阻 / kΩ',100,x=>2+13/(14.7+x),'上扫前输出高，经上拉与反馈电阻形成串联分压。下扫要换状态重算。',(x,y)=>`V_TH+ = 2 + (3.3 − 2) × 10 / (10 + 4.7 + ${showNum(x)}) = 2 + 13 / ${showNum(14.7+x)} = ${showNum(y)} V`),
  'tl431-reference': exercise('上臂与下臂比',1,x=>2.495*(1+x),'理想稳压时分压点锁定到基准，忽略参考脚电流。须满足阴极电流条件。',(x,y)=>`VOUT = 2.495 × (1 + R1/R2) = 2.495 × (1 + ${showNum(x)}) = ${showNum(y)} V`),
  'opamp-inverting-diff': exercise('反馈电阻 / kΩ',20,x=>-x/10,'反相节点两支电流平衡。计算交流增益，直流输出另加偏置。',(x,y)=>`Av = −Rf / Rin = −${showNum(x)} / 10 = ${showNum(y)} V/V`),
  'opamp-sallen-key': exercise('等值电阻 / kΩ',10,x=>1e6/(2*Math.PI*x*Math.sqrt(2)),'由二阶传递函数常数项和二次项得到固有频率，保持两电阻相等。',(x,y)=>`fc = 1 / (2π × ${showNum(x)} kΩ × √2 nF) = ${showNum(y)} Hz`),
  'constant-current-source': exercise('控制电压 / V',.5,x=>x,'反馈使 1 Ω 上压降跟随控制量，电源余量和 MOS 耗散另核。',(x,y)=>`I_OUT = V_DAC / R_SET = ${showNum(x)} V / 1 Ω = ${showNum(y)} A`),
  'pwm-to-dac': exercise('第一级电阻 / kΩ',10,x=>1e4/(2*Math.PI*x),'令 RC 支路电抗等于电阻。后级加载时总传递函数需重新求解。',(x,y)=>`fc1 = 1 / (2π × ${showNum(x)} kΩ × 0.1 µF) = ${showNum(y)} Hz`),
  'window-comparator-latch': exercise('顶部电阻 / kΩ',3,x=>42.5/(17+x),'三电阻串联，取下两段电压之和。锁存释放与翻转门槛分开检查。',(x,y)=>`V_H = 2.5 × (2 + 15) / (${showNum(x)} + 2 + 15) = 42.5 / ${showNum(17+x)} = ${showNum(y)} V`),
  'instrumentation-amp-bridge': exercise('设定电阻 / kΩ',1,x=>1+100/x,'按课件指定芯片增益关系，确认共模范围和参考引脚。',(x,y)=>`G = 1 + 100 kΩ / R_G = 1 + 100 / ${showNum(x)} = ${showNum(y)} V/V`),
  'tia-photodiode': exercise('光电流 / µA',10,x=>x*.1,'光电流经反馈电阻转换成电压，这里取幅值。实际方向取决于光电二极管接法。',(x,y)=>`ΔV_OUT = I_ph × R_F = ${showNum(x)} µA × 100 kΩ = ${showNum(y)} V`),
  'classab-cap-load-drive': exercise('隔离电阻 / Ω',20,x=>1e6/(2*Math.PI*x),'仅估算隔离电阻和负载电容的极点，不能由此直接判定相位裕量。',(x,y)=>`f_iso = 1 / (2π × ${showNum(x)} Ω × 1 µF) = ${showNum(y)} Hz`),
  'mcu-reset-xtal': exercise('充电电阻 / kΩ',10,x=>x*.1,'时间常数来自一阶充电解。逻辑释放需代入门槛。',(x,y)=>`τ = R × C = ${showNum(x)} kΩ × 100 nF = ${showNum(y)} ms`),
  'power-sequencing': exercise('第二轨达标时刻 / ms',7.9,x=>x-3.9,'以首轨 3.9 ms 为参考作差。这里改变的是波形读数，不是电路元件。',(x,y)=>`Δt = t2 − t1 = ${showNum(x)} − 3.9 = ${showNum(y)} ms`),
  'key-rc-debounce': exercise('等效充电电阻 / kΩ',11,x=>x*.1,'沿释放路径求串联电阻后乘电容，按下路径另算。',(x,y)=>`τ_release = R_eq × C1 = ${showNum(x)} kΩ × 100 nF = ${showNum(y)} ms`),
  'led-drive-debug': exercise('限流电阻 / kΩ',1,x=>.0013/x,'供电减去 LED 和开关压降，再求支路电流。实际正向压降会变化。',(x,y)=>`I_F = (3.3 − 1.9 − 0.1) V / (${showNum(x)} × 10³ Ω) = ${showNum(y)} A`),
  'highspeed-termination': exercise('端接电阻 / Ω',100,x=>x*.0035,'按理想电流驱动求端接压差，线缆反射和合规范围需另验。',(x,y)=>`V_OD = I_LVDS × Rt = 3.5 mA × ${showNum(x)} Ω = ${showNum(y)} V`),
  'spi-flash-jtag': exercise('驱动等效电阻 / Ω',17,x=>50-x,'令驱动与串阻之和等于线阻抗。还需结合边沿与负载核实。',(x,y)=>`R_CLK = Z0 − R_out = 50 − ${showNum(x)} = ${showNum(y)} Ω`),
  'i2c-pullup': exercise('允许灌电流 / mA',3,x=>2900/x,'由低态压差与允许电流求下限，上限由上升时间确定。',(x,y)=>`R_min = (3.3 − 0.4) V / ${showNum(x)} mA = 2900 / ${showNum(x)} = ${showNum(y)} Ω`),
  'usbc-cc': exercise('下拉电阻 / kΩ',5.1,x=>5*x/(22+x),'按电阻型上拉的分压模型求 CC 电平，实际还需核对协议门槛。',(x,y)=>`V_CC = 5 × ${showNum(x)} / (22 + ${showNum(x)}) = ${showNum(y)} V`),
  'rs485-isolated': exercise('远端电阻 / Ω',120,x=>120*x/(120+x),'离线模型两端并联，忽略收发器和偏置通路。',(x,y)=>`R_eq = (120 × ${showNum(x)}) / (120 + ${showNum(x)}) = ${showNum(y)} Ω`),
  'can-transceiver': exercise('分裂电容 / nF',4.7,x=>1e9/(2*Math.PI*30.2*x),'共模下两臂并联后和电容构成一阶网络。差模时不能直接沿用。',(x,y)=>`f_cm = 1 / (2π × 30.2 Ω × ${showNum(x)} nF) = ${showNum(y)} Hz`),
  'opto-iso': exercise('限流电阻 / kΩ',4.7,x=>.0228/x,'输入减结压降后求正向电流，需另查最低 CTR 与温漂。',(x,y)=>`I_F = (24 − 1.2) V / (${showNum(x)} × 10³ Ω) = ${showNum(y)} A`),
  'ethernet-rmii-phy': exercise('终端电流 / mA',20,x=>x*x*49.9e-6,'由 P=UI 和 U=IR 得电阻功耗，适用题设电流型 PHY。',(x,y)=>`P = (${showNum(x)} mA)² × 49.9 Ω = ${showNum(y)} W`),
  'emc-common-mode': exercise('等效电容量 / nF',2.2,x=>2*Math.PI*60*x*1e-9*264,'按正弦容抗求电流有效值。仅纸面练习，不构成安规结论。',(x,y)=>`I_leak = 2π × 60 × ${showNum(x)} nF × 264 V = ${showNum(y)} A`),
  'digital-isolator-spi': exercise('单程传播延迟 / ns',16,x=>5e8/(2*x+15),'半周期预算扣除往返延迟、数据有效及建立时间，按理想边界估算频率上限。',(x,y)=>`T/2 > 2×${showNum(x)} + 15 = ${showNum(2*x+15)} ns → f_max = 5×10⁸ / ${showNum(2*x+15)} = ${showNum(y)} Hz`),
};
export function matches(value:string,expected:number) {
  const clean=value.trim().replace(/[−－]/g,'-');
  return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(clean) &&
    Math.abs(Number(clean)-expected)<=Math.max(1e-10,Math.abs(expected)*.01);
}
