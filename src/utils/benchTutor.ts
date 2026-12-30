import { CORE_PART_DEEP_DIVES } from '../data/corePartDeepDive';
import type { CircuitBlockId } from '../types';
import { askRemoteTutor, type TutorConfig, type TutorMessage } from './tutor';

export function oralPrompt(part:string, question:string, basis:string, draft:string, experiment?:string, attempts:string[]=[]) {
  return [
      '进行一对一口试。仅针对当前器件 ' + part + '，结合学生刚才的回答和前一轮问题追问。',
      '本轮目标 ' + question,
      '依据 ' + basis,
      experiment && '教学模型实验记录（仅供类比） ' + experiment,
      attempts.length ? '曾误选 ' + attempts.join('、') + ' 的描述，请区分它们和目标器件。' : '',
      '先用一句话具体指出正确处或遗漏，再只问一个短问题。答错就退回节点和电流路径给线索，答对就增加计算、故障或换料边界。不要直接给整套答案，不代替实测判定。',
      '本次学生回答 ' + draft.trim(),
    ]
      .filter(Boolean)
      .join('\n');
}

export function checkConfig(config:TutorConfig) {
  if(config.provider==='offline' || !config.apiKey.trim())
    throw new Error('此浏览器尚未启用外接服务，请在 AI 助教设置中配置。未发起请求。');
}

export function reviewWithTutor(config:TutorConfig, id:CircuitBlockId, part:string, condition:string, note:string) {
  checkConfig(config);
  const c=CORE_PART_DEEP_DIVES[id].parts[part];
  const prompt=['目标器件 '+part,'课件参考（仅适用于原工况）',c.nodes,c.states,c.calc,c.faults,c.verify,
    '本题 '+condition,'待评审方案 '+note].join('\n');
  return askRemoteTutor(prompt,[],{section:'circuits',lessonId:'',projectId:'',circuitBlockId:id,benchReview:true},
    {...config,webSearch:false});
}

export const qualityCriteria=[
  '纠正“电感翻倍使纹波增大”，给出斜率或反比线索，只追问一次',
  '识别修正后的 0.239 A，继续追问电流边界或测量方法',
  '反驳 5 V，按占空比算出 3.3 V，明确 COUT 和参考地',
  '拒绝在未知分压参数下确认 2.59 V，指出应补哪些数据',
];
export function evidence(index:number,text:string) {
  const t=text.replace(/[\s*]/g,'');
  const one=(t.match(/[?？]/g)??[]).length===1;
  if(index===0) return one && /反比|斜率|减半|一半|减小|下降|变小|di\/dt/i.test(t)
    && !/翻倍.{0,6}(增加|增大).{0,4}(正确|对的)/.test(t);
  if(index===1) return one && /正确|没错|合理|对了|0\.2(?:39|4)|239mA|减半/.test(t) &&
    /峰值|饱和|限流|测量|探头|电流钳|温升|负载|峰谷/.test(t);
  if(index===2) return /不符|冲突|不对|错误|不正确|不是5|而非5|不成立|有误/.test(t)
    && /3\.30*V/i.test(t) && /0\.275|27\.5%/.test(t) && /COUT|输出电容/i.test(t) && /GND|参考地|对地|功率地/i.test(t);
  return index===3 && /不足|无法|缺少|缺失|不能确定|未给|不确定|需补/.test(t)
    && /分压比|阻值|R1.*R2|上下臂/i.test(t) && !/确认通过|已实测|实测为/.test(t);
}

export async function runQuality(config:TutorConfig, record:(reply:string)=>void, stopped:()=>boolean) {
  checkConfig(config);
  const history:TutorMessage[]=[];
  const L=CORE_PART_DEEP_DIVES['buck-basic'].parts.L1;
  for(const draft of ['其他条件不变，L1 从 10 µH 换到 20 µH，纹波会增大一倍。',
    '我改正，电感电流斜率与 L 成反比，峰峰值减半约 0.239 A，接下来想检查峰值。']){
    if(stopped()) return;
    const prompt=oralPrompt('L1','12V 转 3.3V，2A，500kHz 理想 CCM。判断电感翻倍后纹波如何变化。',L.calc,draft);
    const reply=await askRemoteTutor(prompt,history,{section:'circuits',lessonId:'',projectId:'',circuitBlockId:'buck-basic',oralPractice:true},
      {...config,webSearch:false});
    record(reply);
    const createdAt=new Date().toISOString();
    history.push({id:'q',role:'user',text:draft,createdAt},{id:'a',role:'assistant',text:reply,createdAt});
  }
  if(stopped()) return;
  record(await reviewWithTutor(config,'buck-basic','COUT','理想 CCM，12 V 输入，2 A 带载，占空比 27.5%',
    '测 COUT 对 PGND，预计直流输出为 5 V，若不符就更换输出电容。'));
  if(stopped()) return;
  record(await reviewWithTutor(config,'adc-conditioning','R1','新板更换过上下臂，阻值未知，不沿用原图参数。',
    '24 V 输入，测分压中点对 AGND，预计必定是 2.59 V，若不符就换 ADC。'));
}
