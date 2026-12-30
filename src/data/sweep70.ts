import type {CircuitBlockId} from '../types';
export type Sweep={label:string;initial:number;calc:(x:number)=>number;why:string};
function exercise(label:string,initial:number,calc:(x:number)=>number,why:string):Sweep{
  return {label,initial,calc,why};
}
export const sweeps:Record<CircuitBlockId,Sweep>={
  'pmos-reverse': exercise('钳位幅值 VZ / V',10,x=>-x,'钳位建立时 VG 比 VS 低 VZ。检查齐纳膝点和栅极极限。'),
  'pmos-highside-softstart': exercise('上拉 R1 / kΩ',100,x=>-24*x/(x+100),'忽略驱动管压降，由两电阻串联电流求 R1 压降。另核算浪涌与开启损耗。'),
  'power-oring': exercise('备路正向压降 / V',0.45,x=>12-x,'备路单独供电，沿回路扣除二极管压降。实际压降随温度和电流变。'),
  'ldo-basic': exercise('固定输出设定 / V',3.3,x=>x,'线性稳压成立时输出跟随设定。若设定加压差超过供电则模型失效。'),
  'buck-basic': exercise('占空比 / %',27.5,x=>12*x/100,'令一个周期的电感伏秒代数和为零。仅适用于理想 CCM，闭环占空比不能随意指定。'),
  'boost-basic': exercise('输出电流 / A',0.5,x=>12*x/4.4,'输入功率等于输出功率除以效率，输入均值不代表开关峰值。'),
  'esd-tvs-protect': exercise('脉冲电流 / A',10,x=>405/x,'由两级电压差除以峰值电流求临界阻值。严格大于临界值才满足题设不等式，实际要验证脉冲能量。'),
  'buck-boost-4sw': exercise('输入电压 / V',5,x=>36/(x*.9),'输出功率固定，按输入侧功率平衡折算。效率随工况变化，此处固定。'),
  'charge-pump-neg': exercise('负载电流 / mA',100,x=>-(5-x*.0035),'用等效输出阻抗计算压降，再按反相输出方向标负号。'),
  'flyback-isolated': exercise('参考基准 / V',2.495,x=>x,'闭环平衡时参考脚跟随基准。仅讨论次级理想模型，不对应改动分压输出的结果。'),
  'pi-lc-filter': exercise('电感量 / µH',2.2,x=>Math.sqrt(x),'令电感与电容电抗相等得特征阻抗。阻尼还需看实际源和负载。'),
  'liion-charger-path': exercise('设定电阻 / Ω',1200,x=>1200/x,'用课件恒流区比例关系换算，忽略热调节及恒压段，仅作离线设定计算。'),
  'ideal-diode-efuse': exercise('采样电阻 / mΩ',10,x=>50/x,'门槛电压除以电阻得到触发电流，继续核算压降和过载时间。'),
  'acdc-rectifier-front': exercise('泄放电阻 / MΩ',1,x=>330*x,'由一阶自然响应求 τ，仅纸面核算。时间常数不代表可触碰时间。'),
  'cap-multiplier-refbuf': exercise('基极电阻 / kΩ',1,x=>12-x-.7,'按课件近似固定 1 mA 基极电流，扣除电阻与发射结压降。实际放大倍数有离散性。'),
  'bjt-switch': exercise('基极电阻 / Ω',270,x=>2.6/x,'基极支路按固定结压降求电流，饱和条件和 GPIO 输出能力还需另查。'),
  'nmos-lowside': exercise('负载电阻 / Ω',12,x=>12/(x+.05),'串联回路分担供电压降。仅计算阻性负载的导通状态。'),
  'uln2803-driver': exercise('线圈电阻 / Ω',720,x=>23/x,'从供电扣除达林顿饱和压降后求稳态电流，叠加各路热耗。'),
  'level-shift-mos': exercise('两边相同上拉 / kΩ',2.2,x=>.0083/x,'低态近似零伏，两路上拉电流相加。阻值也受释放边沿约束。'),
  'h-bridge-motor': exercise('回馈能量 / J',.2,x=>Math.sqrt(576+2*x/470e-6),'由电容储能增量反求峰值。忽略吸收、钳位与损耗，离线评估。'),
  'halfbridge-bootstrap': exercise('栅电荷 / nC',40,x=>.04*x,'用电荷除以容许压降，再用本例假设的 20 倍裕量。需另算静态电流和漏电。'),
  'relay-snubber-photomos': exercise('稳压管电压 / V',18,x=>24+x+.7,'关断时电源、钳位和二极管压降叠加。寄生尖峰与容差另算。'),
  'level-shift-dir-ioff': exercise('OE 上拉 / kΩ',10,x=>.0018/x,'OE 被拉低时计算直流通路，还需检查掉电漏电和默认状态。'),
  'opamp-amp-buffer': exercise('反馈电阻 / kΩ',20,x=>1+x/10,'线性负反馈使反馈分压等于输入。超出摆幅后不再成立。'),
  'adc-conditioning': exercise('分压下臂 / kΩ',12.1,x=>24*x/(100+x),'串联电流乘下臂电阻。空载公式不含采样负载，注意超量程。'),
  'current-sense-highside': exercise('负载电流 / A',2,x=>x,'电阻产生差分电压，乘增益。检查共模范围和输出摆幅。'),
  'hysteresis-comparator': exercise('正反馈电阻 / kΩ',100,x=>2+13/(14.7+x),'上扫前输出高，经上拉与反馈电阻形成串联分压。下扫要换状态重算。'),
  'tl431-reference': exercise('上臂与下臂比',1,x=>2.495*(1+x),'理想稳压时分压点锁定到基准，忽略参考脚电流。须满足阴极电流条件。'),
  'opamp-inverting-diff': exercise('反馈电阻 / kΩ',20,x=>-x/10,'反相节点两支电流平衡。计算交流增益，直流输出另加偏置。'),
  'opamp-sallen-key': exercise('等值电阻 / kΩ',10,x=>1e6/(2*Math.PI*x*Math.sqrt(2)),'由二阶传递函数常数项和二次项得到固有频率，保持两电阻相等。'),
  'constant-current-source': exercise('控制电压 / V',.5,x=>x,'反馈使 1 Ω 上压降跟随控制量，电源余量和 MOS 耗散另核。'),
  'pwm-to-dac': exercise('第一级电阻 / kΩ',10,x=>1e4/(2*Math.PI*x),'令 RC 支路电抗等于电阻。后级加载时总传递函数需重新求解。'),
  'window-comparator-latch': exercise('顶部电阻 / kΩ',3,x=>42.5/(17+x),'三电阻串联，取下两段电压之和。锁存释放与翻转门槛分开检查。'),
  'instrumentation-amp-bridge': exercise('设定电阻 / kΩ',1,x=>1+100/x,'按课件指定芯片增益关系，确认共模范围和参考引脚。'),
  'tia-photodiode': exercise('光电流 / µA',10,x=>x*.1,'光电流经反馈电阻转换成电压，这里取幅值。实际方向取决于光电二极管接法。'),
  'classab-cap-load-drive': exercise('隔离电阻 / Ω',20,x=>1e6/(2*Math.PI*x),'仅估算隔离电阻和负载电容的极点，不能由此直接判定相位裕量。'),
  'mcu-reset-xtal': exercise('充电电阻 / kΩ',10,x=>x*.1,'时间常数来自一阶充电解。逻辑释放需代入门槛。'),
  'power-sequencing': exercise('第二轨达标时刻 / ms',7.9,x=>x-3.9,'以首轨 3.9 ms 为参考作差。这里改变的是波形读数，不是电路元件。'),
  'key-rc-debounce': exercise('等效充电电阻 / kΩ',11,x=>x*.1,'沿释放路径求串联电阻后乘电容，按下路径另算。'),
  'led-drive-debug': exercise('限流电阻 / kΩ',1,x=>.0013/x,'供电减去 LED 和开关压降，再求支路电流。实际正向压降会变化。'),
  'highspeed-termination': exercise('端接电阻 / Ω',100,x=>x*.0035,'按理想电流驱动求端接压差，线缆反射和合规范围需另验。'),
  'spi-flash-jtag': exercise('驱动等效电阻 / Ω',17,x=>50-x,'令驱动与串阻之和等于线阻抗。还需结合边沿与负载核实。'),
  'i2c-pullup': exercise('允许灌电流 / mA',3,x=>2900/x,'由低态压差与允许电流求下限，上限由上升时间确定。'),
  'usbc-cc': exercise('下拉电阻 / kΩ',5.1,x=>5*x/(22+x),'按电阻型上拉的分压模型求 CC 电平，实际还需核对协议门槛。'),
  'rs485-isolated': exercise('远端电阻 / Ω',120,x=>120*x/(120+x),'离线模型两端并联，忽略收发器和偏置通路。'),
  'can-transceiver': exercise('分裂电容 / nF',4.7,x=>1e9/(2*Math.PI*30.2*x),'共模下两臂并联后和电容构成一阶网络。差模时不能直接沿用。'),
  'opto-iso': exercise('限流电阻 / kΩ',4.7,x=>.0228/x,'输入减结压降后求正向电流，需另查最低 CTR 与温漂。'),
  'ethernet-rmii-phy': exercise('终端电流 / mA',20,x=>x*x*49.9e-6,'由 P=UI 和 U=IR 得电阻功耗，适用题设电流型 PHY。'),
  'emc-common-mode': exercise('等效电容量 / nF',2.2,x=>2*Math.PI*60*x*1e-9*264,'按正弦容抗求电流有效值。仅纸面练习，不构成安规结论。'),
  'digital-isolator-spi': exercise('单程传播延迟 / ns',16,x=>5e8/(2*x+15),'半周期预算扣除往返延迟、数据有效及建立时间，按理想边界估算频率上限。'),
};
export const showNum=(v:number)=>String(+v.toPrecision(5));
export function matches(value:string,expected:number) {
  const clean=value.trim().replace(/[−－]/g,'-');
  return /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(clean) &&
    Math.abs(Number(clean)-expected)<=Math.max(1e-10,Math.abs(expected)*.01);
}
