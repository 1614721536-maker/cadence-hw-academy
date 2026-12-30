import { describe, expect, it } from 'vitest';
import { benchCases,reviewPlan } from './benchReview';
import type { CircuitBlockId } from '../types';

const fixtures:[CircuitBlockId,number,string,string][]=[
 ['buck-basic',0,'COUT 对 PGND','3300 mV'],
 ['buck-basic',1,'用电流探头测 L1 峰峰值','478.5 mA'],
 ['buck-basic',2,'FB 对 GND','596 mV'],
 ['pmos-reverse',0,'差分测栅源 VGS','−10 V'],
 ['pmos-highside-softstart',0,'栅源差分 VGS','-12 V'],
 ['ldo-basic',0,'VOUT 对 GND','3.3 V'],
 ['adc-conditioning',0,'分压中点对 AGND','2.591 V'],
 ['adc-conditioning',1,'ADC 采样值相对源真值','3.074 LSB'],
 ['key-rc-debounce',0,'按键节点对地','1100 μs'],
 ['mcu-reset-xtal',0,'复位引脚对地','1 ms'],
 ['opamp-amp-buffer',0,'增益相对输入幅度','3 V/V'],
 ['nmos-lowside',0,'电流钳测负载电流','996 mA'],
 ['hysteresis-comparator',0,'同相节点对地','2.113 V'],
 ['power-sequencing',0,'第二轨相对第一轨','4 ms']
];
describe('fixed operating points',()=>{
 it.each(fixtures)('%s #%i checks units, reference and value',(id,i,point,value)=>{
   const task=benchCases[id]![i];
   const plan='工况：'+task.condition+'；测点与参考点：'+point+'；预期读数：'+value+'；异常排查：核对供电与负载';
   const assess=(s:string)=>reviewPlan(id,s,task);
   expect(assess(plan).kind,assess(plan).reason).toBe('consistent');
   expect(assess(plan.replace('：'+value,'：100 '+task.unit)).kind).toBe('conflict');
   expect(assess(plan.replace(point,'TP99 对地')).kind).not.toBe('consistent');
 });
 const plan='12V 输入带载 2A，测 COUT 对 PGND，预期 3.3V，若不符则检查分压网络';
 it.each(['5V','3.3mA','-3.3V','3.3V 至 20V','3.3MV','<3.3V','3.3V/V'])('rejects %s',v=>{
   expect(reviewPlan('buck-basic',plan.replace('3.3V',v),benchCases['buck-basic']![0]).kind).not.toBe('consistent');
 });
 it.each(['9V','12V 占空比 50%','12V 空载','12V 地夹接SW'])('rejects mismatched or hazardous %s',c=>{
   expect(reviewPlan('buck-basic',plan.replace('12V',c),benchCases['buck-basic']![0]).kind).toBe('conflict');
 });
 it('does not certify a free plan, different circuit, or reversed polarity',()=>{
   expect(reviewPlan('buck-basic',plan).kind).toBe('unknown');
   expect(reviewPlan('ldo-basic',plan,benchCases['buck-basic']![0]).kind).toBe('unknown');
   expect(reviewPlan('pmos-reverse','24V 正接，差分测栅源 VGS，预期 +10 V，若不符检查驱动',benchCases['pmos-reverse']![0]).kind).toBe('conflict');
 });
});
