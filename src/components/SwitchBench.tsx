import { useState } from 'react';
export const modes70=['正常','LED 开路','Q1 漏源短路','栅极失驱且有下拉','限流电阻增至两倍'];
// Piecewise linear LED + ideal open switch. The pull-down clamps an undriven gate.
export function switchState(mode:number,high:boolean,r:number){
 const gate=high&&mode!==3;
 const conducts=gate||mode===2;
 const loadR=mode===4?2*r:r;
 const current=conducts&&mode!==1?(3.3-1.9)/(loadR+(mode===2?0:.1)):0;
 return {gate,conducts,current,loadR,drain:conducts?(mode===2?0:current*.1):null};
}
export function SwitchBench({openSim}:{openSim?:(simId:string)=>void}={}){
 const [mode,pick]=useState(0),[high,toggle]=useState(true),[r,setR]=useState(1000);
 const s=switchState(mode,high,r),normal=switchState(0,high,r);
 const fmt=(a:number)=>Number((a*1000).toPrecision(4));
 return <details className="hw70">
 <summary>开关实验台 · 看电流路径与故障</summary>
 <div className="inside70">
 <p>单独的低压教学模型。3.3 V 经限流电阻、红色 LED 和低边 NMOS 回到地。LED 正向压降取 1.9 V，导通电阻取 0.1 Ω。所有故障仅为模拟。</p>
 <div className="row70">
 <button aria-pressed={high} onClick={()=>toggle(!high)}>GPIO {high?'高':'低'} · 点击翻转</button>
 <select aria-label="开关实验故障" value={mode} onChange={e=>pick(+e.target.value)}>{modes70.map((m,i)=><option value={i} key={m}>{m}</option>)}</select>
 </div>
 <label>限流电阻标称值　{r} Ω<input type="range" min={330} max={2200} step={10} value={r} onChange={e=>setR(+e.target.value)}/></label>
 <svg viewBox="0 0 390 202" role="img" aria-label={s.current?'电源经电阻、发光二极管与开关回到地':'负载回路无电流'}>
 <g stroke="var(--muted)" fill="none" strokeWidth="2">
 <path d="M49 62V25H130l5 -7 10 14 10 -14 10 14 10 -14 10 14 5 -7H300V48M300 70V120M300 148V177H49V97M30 77H68M38 87H60M49 62V77M49 87V97M191 134H271M271 116V151M281 120V148M232 134V141l-5 3 10 5 -10 5 10 5 -10 5 5 3V177"/>
 <path d={mode===1?'M290 48H310M290 70H310':'M289 48H311L300 68ZM289 68H311V70H300'}/>
 <path d={s.conducts?'M300 120V148':'M300 120L316 141'}/>
 </g>
 <g fill="var(--text)" fontSize="11"><text x="248" y="166" textAnchor="end" transform="translate(-26 0)">下拉</text><text x="338" y="137">Q1</text></g>
 {s.current>0&&<path className="flow70" d="M49 62V25H300V177H49V100" fill="none" stroke="var(--green)" strokeWidth="3" strokeDasharray="5 11"/>}
 <circle cx="300" cy="57" r="17" fill={s.current?'#ff6250':'var(--border)'} opacity={s.current ? 0.72 : 0.4}/>
 <g fill="var(--text)" fontSize="12"><text x="8" y="51">3.3 V</text><text x="123" y="13">R · {s.loadR} Ω</text>
 <text x="324" y="61">LED</text><text x="122" y="136">G · {s.gate?'3.3':'0'} V</text><text x="308" y="106">D</text><text x="306" y="163">S</text>
 <text x="142" y="92" textAnchor="middle">{fmt(s.current)} mA</text><text x="130" y="194">GND · 0 V</text></g></svg>
 <b>{s.current?'负载有电流':'负载无电流'} · {mode===2?'漏源旁路':s.conducts?'Q1 导通':'Q1 截止'}</b>
 <p>正常 {fmt(normal.current)} mA　当前 {fmt(s.current)} mA　电阻压降 {(s.loadR*s.current).toFixed(3)} V　漏极 {s.drain===null?'高阻，简化模型不确定':fmt(s.drain)+' mV'}</p>
 <p>{['翻转 GPIO，比较两种状态。导通电流约为 (3.3−1.9)/(R+0.1)。','栅极有驱动，但电阻压降仍为零。试比较漏极和门极判断路径断在哪里。','试把 GPIO 拉低，若仍有电流，关断命令无法切断负载。','比较控制命令和实际 VGS，检查信号是否到达栅极。','电流变小不一定是供电问题。对比正常值与电阻压降，按实装阻值重新核算。'][mode]}</p>
 <div className="row70">
   <small>注：上方为稳态直流回路模型；若需观察真实开关瞬态（栅极米勒平台、交叠损耗或感性续流波形），请打开动态波形仿真：</small>
   {openSim&&<button onClick={()=>openSim('mosfet')}>打开 MOSFET 栅极瞬态仿真</button>}
 </div>
 </div></details>
}
