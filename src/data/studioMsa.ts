import { near } from './studio';

// Balanced 3 part × 2 operator × 2 repeat study, retained interaction model.
// Values are offsets from 2 V expressed in mV. Rows are parts, columns are operators.
export function study(second:boolean) {
  const shifts = second ? [.2,.4,.6] : [.4,1,1.6];
  const rows = [-6,0,7].map((x,i) => [[x-.2,x+.2],[x+shifts[i]+.2,x+shifts[i]-.2]]);
  const mean = (a:number[]) => a.reduce((n,x)=>n+x,0)/a.length;
  const grand = mean(rows.flat(2));
  const operators = [0,1].map(j=>mean(rows.flatMap(p=>p[j])));
  const msOp = 6 * operators.reduce((s,m)=>s+(m-grand)**2,0);
  let se = 0, interaction = 0;
  for (const p of rows) {
    const part = mean(p.flat());
    p.forEach((cell,j)=>{
      const cm = mean(cell);
      se += cell.reduce((s,x)=>s+(x-cm)**2,0);
      interaction += 2 * (cm-part-operators[j]+grand)**2;
    });
  }
  const repeat = se/6, msInt = interaction/2;
  const op = Math.max(0,(msOp-msInt)/6), mix = Math.max(0,(msInt-repeat)/2);
  const grr = Math.sqrt(op+mix+repeat), pct = 6*grr/40*100;
  return {rows,msOp,msInt,repeat,op,mix,grr,pct};
}
export const msaColumns = ['单板 6σ / 全宽（%）','交叉试验重复性方差（mV²）','再现性方差（mV²）','总 GR&R / 公差（%）'];
export function msaStatus(a:string[], second=false) {
  const s=study(second);
  const expected=[6,s.repeat,s.op+s.mix,s.pct];
  const marks=expected.map((v,i)=>near(a[i],v,[.01,.001,.001,.02][i]));
  marks.push(a[4]===(s.pct<10?'within':'beyond'));
  const submitted=a[5]==='graded';
  return {expected, marks,submitted,passed:submitted && marks.every(Boolean)};
}
