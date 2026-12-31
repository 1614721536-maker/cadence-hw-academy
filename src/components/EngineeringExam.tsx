import { recallView, rememberView } from '../utils/trainingView';
import {useState} from 'react';
import {showNum,matches} from '../data/sweep70';
import type { StudySave } from '../data/dailyStudy';
type Problem=[string,string,string,number,string,(x:number)=>number,string,string,string,(x:number,y:number)=>string];
export const problems:Problem[]=[
 ['电源','Buck 电感纹波','L / µH',10,'A',x=>8.7*.275/(.5*x),'理想 CCM，12 V 转 3.3 V，500 kHz，2 A。求电感纹波峰峰值。','电感伏秒平衡给出 D=3.3/12=0.275。导通段 ΔI=(12−3.3)×D/(f×L)，MHz 与 µH 相消。','峰值还要加平均电流（I_pk = 2 A + ΔI/2）。对照同周期的波峰与波谷。',(x,y)=>`D = 3.3 / 12 = 0.275 → ΔI = (12 − 3.3) × 0.275 / (0.5 MHz × ${showNum(x)} µH) = 2.3925 / ${showNum(0.5*x)} = ${showNum(y)} A`],
 ['电源','Boost 输入电流','输出电流 / A',.5,'A',x=>12*x/(.88*5),'5 V 升 12 V，效率 88%，求平均输入电流。','能量守恒给出效率 η=Pout/Pin，因此 Iin=Vout·Iout/(η·Vin)。','实际效率依赖负载。区分输入平均值与峰值。',(x,y)=>`P_out = 12 × ${showNum(x)} = ${showNum(12*x)} W → I_in = ${showNum(12*x)} / (0.88 × 5) = ${showNum(12*x)} / 4.4 = ${showNum(y)} A`],
 ['MOS','导通损耗','导通电流 / A',3,'mW',x=>x*x*20*.6,'矩形电流，占空比 60%，RDS(on)=20 mΩ。求周期平均导通损耗。','由 p=i²R 在导通时间积分，得 P=I²R·D。A² 乘 mΩ 得 mW。','查实际栅压和高温电阻，另计开关损耗。',(x,y)=>`P_cond = I² × RDS(on) × D = ${showNum(x)}² × 20 mΩ × 0.6 = ${showNum(x*x)} × 12 = ${showNum(y)} mW`],
 ['MOS','开关交叠损耗','频率 / kHz',100,'mW',x=>.5*24*2*50*x*.001,'24 V、2 A 硬开关。电流近似恒定时电压线性变化，上升加下降共 50 ns。','每次交叠的能量为三角形面积，P≈VI(tr+tf)f/2。','不含反向恢复和栅驱动，复核电压电流重叠区。',(x,y)=>`单周期交叠能量 E = 0.5 × 24 V × 2 A × 50 ns = 1.2 µJ → P_sw = 1.2 µJ × ${showNum(x)} kHz = ${showNum(y)} mW`],
 ['模拟','ADC 量化步长','基准电压 / V',3.3,'mV',x=>x*1000/4096,'理想 12 位单极 ADC，求每个码阶对应电压。','满量程跨度分成 2¹² 段，LSB=Vref/4096。','不能将量化步长当成总精度。另核对偏置、增益和噪声。',(x,y)=>`1 LSB = V_ref / 2¹² = ${showNum(x*1000)} mV / 4096 = ${showNum(y)} mV`],
 ['模拟','一阶低通','R / kΩ',10,'Hz',x=>1e6/(2*Math.PI*x*100),'电容 100 nF，高阻负载，求 −3 dB 频率。','令容抗等于电阻，fc=1/(2πRC)。kΩ×nF 对应 µs。','扫频看输出幅度降至低频的约 0.707。',(x,y)=>`τ = ${showNum(x)} kΩ × 100 nF = ${showNum(x*100)} µs → fc = 10⁶ / (2π × ${showNum(x*100)}) = ${showNum(y)} Hz`],
 ['数字接口','I²C 上拉上限','总线电容 / pF',100,'kΩ',x=>300/(.8473*x),'假设一阶 RC，要求 30% 到 70% 的上升时间不超过 300 ns。','由指数充电两门槛相减，tr=ln(0.7/0.3)·RC≈0.8473RC。','同时算灌电流下限。上下限倒挂时应减小电容或调整速率。',(x,y)=>`R_max = t_r / (0.8473 × C_bus) = 300 ns / (0.8473 × ${showNum(x)} pF) = 300 / ${showNum(0.8473*x)} = ${showNum(y)} kΩ`],
 ['热设计','LDO 结温估算','负载 / A',.4,'℃',x=>40+70*(1.7*x+.025),'环境 40 ℃、假设热阻 70 ℃/W，5 V 转 3.3 V，静态电流 5 mA。','输入功率减输出功率得 Pd=(Vin−Vo)Io+Vin·Iq。Tj≈Ta+θJA·Pd。','对照板面积与散热条件，再检查温度降额。',(x,y)=>`Pd = (5 − 3.3) × ${showNum(x)} + 5 × 0.005 = ${showNum(1.7*x+0.025)} W → Tj = 40 + 70 × ${showNum(1.7*x+0.025)} = ${showNum(y)} ℃`],
 ['信号完整性','负载反射系数','端接 / Ω',75,'无量纲',x=>(x-50)/(x+50),'无损 50 Ω 线，电阻性负载。求首次电压反射系数，保留正负号。','负载端总电压为两波之和、电流为两波之差除以 Z0。由 V=IR 得 Γ=(R−Z0)/(R+Z0)。','匹配时为零。对照反射极性与传播延时。',(x,y)=>`Γ = (R_L − Z0) / (R_L + Z0) = (${showNum(x)} − 50) / (${showNum(x)} + 50) = ${showNum(x-50)} / ${showNum(x+50)} = ${showNum(y)}`],
 ['电源完整性','目标阻抗','阶跃电流 / A',2,'mΩ',x=>60/x,'允许的瞬态电压变化预算为 60 mV。求等效目标阻抗。','把允许电压变化除以电流阶跃幅值，Ztarget=ΔV/ΔI。','检查目标频段和反谐振峰，不能当作直流电阻指标。',(x,y)=>`Z_target = ΔV / ΔI = 60 mV / ${showNum(x)} A = ${showNum(y)} mΩ`],
 ['最坏情况','分压上界','输入标称 / V',12,'V',x=>x*1.02*10.1/(29.7+10.1),'输入 ±2%，上臂 30 kΩ、下臂 10 kΩ 各 ±1%。空载且忽略温漂。','输出随输入和下臂单调上升、随上臂下降。代入 Vin 高端、下臂高端、上臂低端。','加入温漂、漏电与负载后另算，复核 ADC 允许范围。',(x,y)=>`V_in,max = ${showNum(x)} × 1.02 = ${showNum(x*1.02)} V，上臂最小 29.7 kΩ，下臂最大 10.1 kΩ → V_out,max = ${showNum(x*1.02)} × 10.1 / 39.8 = ${showNum(y)} V`],
 ['数字接口','串行时序余量','时钟频率 / MHz',10,'ns',x=>500/x-18-6-3,'数据在下降沿推出、下个上升沿采样，占空比 50%。最大输出延迟 18 ns、建立时间 6 ns、最坏偏斜 3 ns。求建立余量。','可用时间为半周期。余量 = 500/fMHz − tCO,max − tSU − tskew，负数说明无法保证建立。','另查最短路径的保持时间、占空比失真与抖动。',(x,y)=>`半周期 T/2 = 500 / ${showNum(x)} = ${showNum(500/x)} ns → 余量 = ${showNum(500/x)} − 18 − 6 − 3 = ${showNum(y)} ns`],
];
export function EngineeringExam({records,save}:{records:Record<string,string[]>;save:StudySave}){
 const [idx,set]=useState(()=>recallView('math',problems.map((_,i)=>i),0)),[draft,type]=useState(''),[mark,grade]=useState('');
 const [area,title,label,start,unit,calc,cond,derive,why,subst]=problems[idx];
 const key='calc70-'+idx,r=records[key]??[];
 const seed=Math.max(0,parseInt(r[0])||0)%9;
 const x=+(start*(1+((seed*5+4)%9-4)*.1)).toPrecision(6);
 const y=calc(x);
 function clear(){grade('');type('')}
 return <div className="inside70"><div className="row70 between70"><b>工程计算 · {area}</b><div className="row70">{r[1]==='ok'&&<span className="badge70 ok70">本题已通过</span>}<span className="minor70">通过 {problems.filter((_,i)=>records['calc70-'+i]?.[1]==='ok').length} / {problems.length}</span></div></div>
 <select aria-label="工程计算题目" value={idx} onChange={e=>{set(+e.target.value);rememberView('math',+e.target.value);clear()}}>{problems.map(([a,t],i)=><option key={t} value={i}>{a} · {t}{records['calc70-'+i]?.[1]==='ok'?' ✓':''}</option>)}</select>
 <h3>{title}</h3><p>{cond}</p><div className="box70"><b>{label} = {x}</b>
 <div className="row70"><input disabled={r[1]==='retry'||!!mark} value={draft} maxLength={32} aria-label="我的计算" placeholder={'请填写数值 · '+unit} onChange={e=>{type(e.target.value);grade('')}}/>{unit}
 <button disabled={!draft.trim()||!!mark||r[1]==='retry'} onClick={()=>{const ok=matches(draft,y);const state=ok?'ok':'retry';grade(state);save(key,[String(seed),ok||r[1]==='ok'?'ok':'retry'])}}>核对</button>
 <button onClick={()=>{save(key,[String((seed+1)%9),r[1]==='ok'?'ok':'']);clear()}}>换参数</button></div>
 {(mark||r[1]==='retry')&&<div role="status"><b>{mark==='ok'?'吻合（舍入 1%）':'待纠错，请点「换参数」重新独立计算'}{mark==='retry'&&r[1]==='ok'?'（已保留历史通过记录）':''} · {showNum(y)} {unit}</b><p><b>当前参数逐步代入：</b>{subst(x,y)}</p><p>{derive}</p><p>{why}</p></div>}</div>
 <details key={idx}><summary>推导提示与复核方向</summary>{derive}<br/>{why}</details></div>
}
