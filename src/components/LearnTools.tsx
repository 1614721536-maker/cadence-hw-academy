import { recallView, rememberView } from '../utils/trainingView';
import { useState } from 'react';
import { RadarChart } from './StudioProfile';
import type {NavSection,UserProgress} from '../types';
import {CIRCUIT_BLOCKS} from '../data/circuitBlocks';
import {computeMasteryProfile,SRS_INTERVALS,todayDay} from '../data/masteryProfile';
import {LESSONS} from '../data/curriculum';
import type {StudySave} from '../data/dailyStudy';

export const reviews=[
 ['需求与架构','把“串口稳定”改成可验收条款。写出电压域、数据速率、允许误码和试验时长。','画模块边界，给每条需求一个编号和观测点。','常见遗漏是只写器件不写约束。交付需求追踪表，注明未定项和验证人。'],
 ['选型与成本','用两颗 LDO 比较总成本。计入外围电容、封装面积、热处理与备料。','按实际后缀查压差、引脚和温升的条件，列出拒绝替代的硬约束。','相同封装不证明可直接替换。交付两份 BOM 与一份换料复测范围。'],
 ['电源树与预算','从末级向上折算功耗，分别列空闲、稳态满载和启动峰值。','用输入下限、最低效率、最坏负载核对上游电流与余量。','已计入上级输入的下游功率不要重复相加。交付电源树和限流裕量。'],
 ['SI / PI 与 EMC','在 PCB 截图标出时钟换层回流、去耦环路、外部接口防护路径。','选一处风险，给出缩短环路与调整边沿两种方案，分别写出代价。','仅满足等长无法保证参考面连续。交付改前改后截图及测量条件。'],
 ['热与可靠性','对比功率器件高温下的导通损耗和过渡损耗，记录温度系数来源。','列环境温度、铜面积、散热假设、功耗和结温预算，说明待实测项。','热阻来自不同测试板时不能直接当保证值。交付温升预算和降额清单。'],
 ['FMEA 失效分析','假设反馈下臂开路、输入连接器接触电阻增大，各自影响什么？','分别列失效模式、原因、局部影响、整机影响、检测方法与预防动作。','优先处理严重后果。交付责任人、完成期限、整改后验证办法及剩余风险。'],
 ['EVT / DVT / PVT','把一条供电需求分配到工程、设计、生产三个验证阶段。','EVT 查原理和关键波形，DVT 查边界与环境，PVT 查工艺一致性和检出率。','为各阶段写样本数依据和退出条件。交付测试矩阵与不通过时的处置流程。'],
 ['生产异常与改版','选择一个失效批次的教学情境，区分设计、装配、来料与测量系统。','列两种竞争解释，指定能排除其中之一的数据，写改版前后同条件复验计划。','标明受影响批次、图纸版本、回退条件与复测项目。交付一份 ECO 变更单。']
];
const steps=[
 ['Capture 工程与符号','1.1–1.2','建项目和独立 OLB 库，按料号录入引脚及电气类型，另存符号后在空白页放置。','最容易弄反顶视与底视。对照手册逐脚打勾，导出符号表。'],
 ['原理图与网表','1.3–1.4','放置器件并命名网络，逐页核对跨页连接，Annotate 后运行 DRC，导出 BOM 和网表。','注意重号、封装字段和隐式电源脚。对照源图抽查五条网络。'],
 ['Padstack 与封装','2.1–2.4','建立焊盘、阻焊和钢网，按机械图布置焊盘，加入装配外框、丝印和一脚标识，配置库路径后导网表。','检查单位、孔径和焊盘序号。提交一张带尺寸的 1:1 复核图。'],
 ['叠层与约束','3.1–3.3','按板厂参数建立 2、4、6 层候选叠层。用 Constraint Manager 设物理、间距、电气规则并分配网络。','规则未分配会落到默认类。抽查一条差分对和一条电源网的实际约束。'],
 ['布局、布线与回流','3.4–4.4','固定板边和连接器，先布局关键电流环路，再走时钟、差分与普通信号。铺铜并复查参考面。','避免只追求长度数字。标注过孔、层切换和回流绕行，留一张修改前后对照图。'],
 ['终检与制造交付','5.1–5.4','比对网表，更新铜皮，复查未布线和约束。输出 Gerber 与钻孔，在独立查看器叠加板框、孔位和阻焊。','记录每条 DFM 问题的处置，保持原理图、PCB、BOM 和生产文件版本一致。'],
 ['板级验证与改版','6.1–6.4','制作电源、复位、时钟、接口验证矩阵。用课程样本练故障定位，记录初版、原因、修改与复验。','区分计算、仿真和实测。改动后的受影响项必须保留新版本证据。']
];
const levels=['读过','讲清原理','独立计算','独立设计','定位故障','有实测记录'];
export function schedule70(r:string[],day:string,remembered:boolean){
 const stage=remembered?Math.min(4,Math.max(0,parseInt(r[2])||0)+(r[3]?1:0)):0;
 const date=new Date(day+'T00:00:00Z');date.setUTCDate(date.getUTCDate()+SRS_INTERVALS[stage]);
 return [r[0]||'000000',r[1]||'',String(stage),date.toISOString().slice(0,10),day];
}
export function LearnTools({progress,save,go,profile,lesson}:{progress:UserProgress;save:StudySave;go:(s:NavSection)=>void;profile:boolean;lesson:(id:string)=>void}){
 const records=progress.labResponses??{},day=todayDay();
 const due=CIRCUIT_BLOCKS.filter(b=>{const d=records['skill70-'+b.id]?.[3];return d&&d<=day});
 const [i,pickReview]=useState(()=>recallView('review', [...steps,...reviews].map((_,i)=>i),0));
 const [id,pickSkill]=useState(()=>recallView('skill',CIRCUIT_BLOCKS.map(b=>b.id),due[0]?.id??CIRCUIT_BLOCKS[0].id));
 const set=(value:number)=>{pickReview(value);rememberView('review',value)};
 const select=(value:typeof id)=>{pickSkill(value);rememberView('skill',value)};
 const key='skill70-'+id,r=records[key]??[],bits=r[0]||'000000',note=r[1]||'';
 const tasks=[...steps,...reviews.map(([a,b,c,d])=>[a,b,c,d])];
 const t=tasks[i],entry=records['review70-'+i]??[];
 const labels=['版本、需求及主要依据','设计决策、竞争解释或取舍','验收条件、结果来源与剩余风险'];
 const gaps=labels.filter((_,j)=>!entry[j]?.trim());
 const [first,last]=t[1].split('–');
 const related=i>=steps.length?[]:LESSONS.slice(LESSONS.findIndex(l=>l.code===first),LESSONS.findIndex(l=>l.code===last)+1);
 if(!profile)return <div className="inside70">
 <select value={i} aria-label="项目评审主题" onChange={e=>set(+e.target.value)}>
 {tasks.map((a,j)=><option key={a[0]} value={j}>{j<steps.length?'Cadence 17.4':'产品研发'} · {a[0]}{labels.every((_,k)=>records['review70-'+j]?.[k]?.trim())?' · 已记录':''}</option>)}</select>
 <h3>{t[0]}</h3><p>{i<steps.length?'系统课程 '+t[1]:t[1]}</p><p>{t[2]}</p><div className="box70">{t[3]}</div>
 <div className="row70">{related.map(l=><button key={l.id} onClick={()=>lesson(l.id)}>{l.code} {l.title.split(/[（：]/)[0]}</button>)}</div>
 {labels.map((label,j)=><label key={label}>{label}
 <textarea maxLength={360} value={entry[j]??''} onChange={e=>save('review70-'+i,[0,1,2].map(k=>k===j?e.target.value:entry[k]||''))}/></label>)}
 <small>{gaps.length?'还需补充 · '+gaps.join(' / '):new Set(entry.map(v=>v.trim())).size<3?'存在重复内容，请区分依据、决策与验证。':'三项记录已填写，建议交叉复核工况、数值和版本。'}</small>
 <small>自动保存到学习进度。记录供复盘，不替代工程签核。</small>
 <div className="row70"><button onClick={()=>go(i<steps.length?'projects':'studio')}>进入配套训练</button><button onClick={()=>set((i+1)%tasks.length)}>下一项</button></div></div>;
 const axes=computeMasteryProfile(progress,day).radar;
 return <div className="inside70"><b>建议补强 · {[...axes].sort((a,b)=>a.verifiedPct-b.verifiedPct)[0]?.label}</b>
 <RadarChart axes={axes}/><small>雷达图使用站内学习进度。下方单项自查不会提高实证评分。</small>
 <button onClick={()=>go('studio')}>高级工程师训练 · 检查项目证据</button>
 <h3>电路自查　到期 {due.length} 项</h3>
 <select aria-label="能力档案电路" value={id} onChange={e=>select(e.target.value as typeof id)}>{CIRCUIT_BLOCKS.map(b=><option key={b.id} value={b.id}>{due.includes(b)?'待复习 · ':''}{b.title}</option>)}</select>
 <div className="row70">{levels.map((l,j)=><button key={l} aria-pressed={bits[j]==='1'} disabled={j===5&&!note.trim()} onClick={()=>save(key,[bits.slice(0,j)+(bits[j]==='1'?'0':'1')+bits.slice(j+1),note,...r.slice(2)])}>{bits[j]==='1'?'✓ ':''}{l}</button>)}</div>
 <textarea maxLength={350} aria-label="能力证据" placeholder="记录薄弱点、题号、板号或实测文件编号。末项需填写记录，自评不改变实板评级。" value={note} onChange={e=>save(key,[e.target.value.trim()?bits:bits.slice(0,5)+'0',e.target.value,...r.slice(2)])}/>
 <div className="row70"><button onClick={()=>save(key,schedule70(r,day,false))}>需要补练 · 明日再试</button>
 <button disabled={!!r[3]&&r[3]>day} onClick={()=>save(key,schedule70(r,day,true))}>闭卷复述成功</button></div>
 <small>复习间隔依次为 1、3、7、15、30 天。{r[3]?'下次复习 '+r[3]:'完成首次自查后开始排期。'}</small></div>;
}
