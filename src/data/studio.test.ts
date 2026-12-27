import { describe, expect, it } from 'vitest';
import { assessDesign, designText, editDesign, put, studioKey, studioTab } from './studio';
import { defenseRound } from './defense';
import { study, msaStatus } from './studioMsa';
import { createDefaultProgress, exportProgressJson, parseProgressBackup } from '../utils/storage';
import { buildTutorSystemPrompt, answerOfflineQuestion, type StudyContext } from '../utils/tutor';

const wires=['VIN','SENSE','SENSE','GND','GND','SENSE'];
const notes=['高量程下先核对模拟输入与源阻抗边界。','核对采样节点相对地的直流值和阶跃响应。','reviewed'];
const first=['direct','60','20','10',...wires,'2.940','3.060','151.52','383.73',...notes];
const second=['buffer','80','20','10',...wires,'2.948','3.053','151.52','409.31',...notes];

describe('ATE 采集板与方案答辩',()=>{
  it('两版数值独立，接线端可换，错误拓扑不能通过',()=>{
    expect(assessDesign(first,'A').passed).toBe(true);
    expect(assessDesign(first,'B').passed).toBe(false);
    expect(assessDesign(second,'B').passed).toBe(true);
    expect(assessDesign(put(second,5,'GND',17),'B').passed).toBe(false);
    expect(assessDesign(put(second,8,'SENSE',17),'B').passed).toBe(false);
    expect(assessDesign(put(second,0,'direct',17),'B').checks[6][1]).toBe(false);
    expect(designText(second,'B')).toContain('C1.2 → SENSE');
  });
  it('修改撤销旧判分，备份和未填字段不会自动算通过',()=>{
    expect(assessDesign(editDesign(second,2,'20'),'B').passed).toBe(false);
    for(const value of ['','Infinity','1e1','abc','-1','0','230']) {
      expect(assessDesign(put(second,2,value,17),'B').ready).toBe(false);
    }
    for(const i of [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16])
      expect(assessDesign(put(first,i,'',17),'A').passed).toBe(false);
    expect(studioTab('nonsense')).toBe('route');
  });
  it('演练与本人方案分开，改变参数后旧答辩失效；错答换题保留待练项',()=>{
    let a:string[]=[];
    const read=()=>defenseRound(second,a,0);
    a=read().update({2:'3',3:notes[0],4:'review',5:'confirmed'});
    expect(read().passed).toBe(false);
    expect(read().issue).toBe(true);
    a=read().retry();
    expect(read().q.expected).toBeCloseTo(3.6);
    expect(read().issue).toBe(true);
    a=read().update({2:'3.60',3:notes[0],4:'review'});
    expect(read().passed).toBe(false);
    a=read().update({5:'confirmed'});
    expect(read().passed).toBe(true);
    expect(read().issue).toBe(false);
    const changed=put(put(second,3,'9',17),13,'368.38',17);
    expect(assessDesign(changed,'B').passed).toBe(true);
    expect(defenseRound(changed,a,0).passed).toBe(false);
    expect(defenseRound([],a,0).passed).toBe(false);
  });
  it('四轮答辩可复原，自查文字只进预览，不进入系统提示',()=>{
    let a:string[]=[];
    for (const [i,expected] of [3.2,8,320,6].entries()) {
      const q=defenseRound(second,a,i);
      expect(q.q.expected).toBeCloseTo(expected);
      a=q.update({2:String(expected),3:notes[0],4:'review',5:'confirmed'});
    }
    const p=createDefaultProgress();
    p.labResponses={[studioKey('defense')]:a,[studioKey('B')]:second,'part-rc':['C1','47']};
    const imported=parseProgressBackup(exportProgressJson(p));
    if(!imported.ok) throw Error(imported.error);
    const data=imported.data.labResponses!;
    expect(data['part-rc']).toEqual(['C1','47']);
    for(let i=0;i<4;i++){
      const r=defenseRound(data[studioKey('B')],data[studioKey('defense')],i);
      expect(r.passed).toBe(true);
      const ctx:StudyContext={section:'studio',studioView:['defense','B',String(i)],lessonId:'',circuitBlockId:null,projectId:''};
      const system=buildTutorSystemPrompt(r.prompt,ctx);
      expect(system).toContain('一次只追问一个问题');
      expect(system).not.toContain(notes[0]);
      expect(answerOfflineQuestion('请再追问',ctx)).toContain('复测合格线');
    }
  });
});

describe('交叉测量系统分析',()=>{
  it('保留人员和样件交互项，和同板重复性分离',()=>{
    const g=study(false);
    expect(g.msInt).toBeCloseTo(.36);
    expect(g.msOp).toBeCloseTo(3);
    expect(g.repeat).toBeCloseTo(.08);
    expect(g.op).toBeCloseTo(.44);
    expect(g.mix).toBeCloseTo(.14);
    expect(g.pct).toBeCloseTo(12.19);
    const a=['6','0.080','0.580','12.19','beyond','graded'];
    expect(msaStatus(a).passed).toBe(true);
    expect(msaStatus(put(a,3,'6',6)).passed).toBe(false);
    expect(msaStatus(a,true).passed).toBe(false);
  });
  it('负方差估计按零，复测达标不能替代原流程证据',()=>{
    const g=study(true);
    expect(g.mix).toBe(0);
    expect(g.pct).toBeCloseTo(5.87);
    const a=['6','.080','.073','5.87','within','graded'];
    expect(msaStatus(a,true).passed).toBe(true);
    expect(msaStatus(a,false).passed).toBe(false);
  });
});
