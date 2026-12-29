import type { CircuitBlockId, PartDeepDive, UserProgress } from '../types';
import { CIRCUIT_BLOCKS } from './circuitBlocks';
import { CORE_PART_DEEP_DIVES } from './corePartDeepDive';
import { simulationsForCircuit } from './simulations';
import { todayDay } from './masteryProfile';

export const modes = { read: '分层读图', sim: '改参仿真', coach: '连续追问', bench: '验证方案' };
export type StudyMode = keyof typeof modes;
export type StudyLaunch = { id: CircuitBlockId; mode: StudyMode };
export type StudySave = (key: string, values: string[]) => void;
export const recordKey = (id: string) => 'daily-circuit-' + id;
export const planKey = 'daily-study';
export const budgets = [30, 60, 120];
export const intro: CircuitBlockId[] = ['key-rc-debounce','adc-conditioning','nmos-lowside','pmos-reverse',
  'ldo-basic','opamp-amp-buffer','hysteresis-comparator','buck-basic','power-sequencing'];
// First four slots are task dates. Never award circuit mastery or a board pass from study activity.
export const slot = {read:0,sim:1,coach:2,bench:3};
export function dailyStudy(progress: UserProgress, due: number, weak: boolean, today = todayDay()) {
  const records = progress.labResponses ?? {};
  const [savedBudget, date, pinned, reviewed, reviewType] = records[planKey] ?? [];
  const minutes = budgets.includes(Number(savedBudget)) ? Number(savedBudget) : 120;
  const ordered = Array.from(new Set([...intro, ...CIRCUIT_BLOCKS.map(b=>b.id)]));
  const log = (id: CircuitBlockId) => records[recordKey(id)] ?? [];
  const retry = ordered.find(id=>log(id)[4]);
  const current = ordered.find(id=>log(id).slice(0,4).includes(today));
  const fresh = ordered.find(id=>!progress.masteredCircuits?.includes(id) && !log(id)[2]);
  const oldest = [...ordered].sort((a,b)=>(log(a)[2] || '').localeCompare(log(b)[2] || ''))[0];
  const id = (date === today && ordered.find(k=>k===pinned)) || current || retry || fresh || oldest;
  const record = log(id);
  const review = reviewed === today ? reviewType : due ? 'due' : weak ? 'weak' : '';
  const tasks: {key: StudyMode | 'review'; minutes: number; done: boolean}[] = [];
  const unit = minutes / 6;
  if (review) tasks.push({key:'review', minutes:unit, done:reviewed === today});
  const sim = simulationsForCircuit(id).length > 0;
  for (const key of Object.keys(modes) as StudyMode[]) {
    if (!sim && key === 'sim') continue;
    const weight = key === 'read' ? (review ? 1 : 2) : key === 'coach' ? (sim ? 1 : 2) :
      key === 'bench' ? (sim ? 1 : 2) : 2;
    tasks.push({key, minutes:unit*weight, done:record[slot[key]] === today});
  }
  return {id,minutes,record,review,tasks,day:today,reviewed,reviewType};
}

export const layers = [
  ['主通路','从输入追到负载，再找回流路径。哪个器件决定能量或信号能否通过？'],
  ['偏置与反馈','找出设定静态工作点、增益或开关门槛的支路。它开路时哪个节点会先变？'],
  ['滤波与储能','比较上电、稳态与负载突变时的充放电路径。什么参数决定响应速度？'],
  ['故障保护','设想瞬态或接反，沿故障电流找钳位和限流路径，检查剩余应力。'],
  ['信号完整性与 EMC','找边沿电流与高频回流路径。阻尼、端接或共模抑制会牺牲什么？'],
];
const specials: Partial<Record<CircuitBlockId, Record<string,number>>> = {
  'esd-tvs-protect':{PTC1:0}, 'uln2803-driver':{COM:3}, 'emc-common-mode':{CMC:0,CX1:2},
  'highspeed-termination':{C_AC:0}, 'i2c-pullup':{R_SCL:0,R_SDA:0},
  'power-oring': {D1:0,D2:0}, 'boost-basic':{D1:0}, 'flyback-isolated':{D1:0,RCD:3,U2:1},
  'liion-charger-path':{D1:0}, 'charge-pump-neg':{C_FLY:0},
  'halfbridge-bootstrap': {D_BOOT:1,C_BOOT:1,D_OFF:1}, 'classab-cap-load-drive':{D1:1,R_iso:4,C_F:1},
  'buck-basic':{FB:1,EN:1,C_BST:1}, 'pmos-highside-softstart':{R3:4},
  'nmos-lowside':{R1:4}, 'power-sequencing':{R1:2,R2:2},
  'key-rc-debounce':{R1:0,R2:2},'opamp-sallen-key':{R1:2},'pwm-to-dac':{R1:2,R2:2},
  'tia-photodiode':{D_PD:0,C_f:1},'ideal-diode-efuse':{R_ILIM:3},
  'current-sense-highside':{R_SHUNT:0,R_F:2},'adc-conditioning':{R1:0,R2:0,R_F:2},
  'instrumentation-amp-bridge':{R_F1:2}, 'window-comparator-latch':{V_REF:1},
  'acdc-rectifier-front':{R_BLEED:3},'can-transceiver':{R1:4,C_SPLIT:4},
};
export function layerOf(id: CircuitBlockId, part: string) {
  const ref = part.split(' / ')[0];
  if (specials[id]?.[ref] !== undefined) return specials[id]![ref];
  if (/^(CX|CY|C_Y|C_HV|L_CMC|CMC|RT$|Rt$|Rs$|R_CLK|R_TERM|R_S\d|R_STOP|串联阻尼)/.test(ref)) return 4;
  if (/^(D|F\d|MOV|NTC|U_ESD|TVS|GDT|PTC|[RC]_SNUB)/.test(ref)) return 3;
  if (/^(C|母线储能)/.test(ref) && ref !== 'COM') return 2;
  if (/^R/.test(ref) && ref !== 'RL') return 1;
  return 0;
}

// Explicit conceptual links only. A teaching model is never a netlist extracted from the schematic.
type Links = Partial<Record<CircuitBlockId, Record<string,[string,string]>>>;
export const controls: Links = {
  'pmos-reverse':{Q1:['pmos-highside','orientation'],R1:['pmos-highside','rDrive'],D1:['pmos-highside','vZener']},
  'pmos-highside-softstart':{Q1:['pmos-highside','orientation'],Q2:['pmos-highside','driveMode'],R1:['pmos-highside','rPull'],R2:['pmos-highside','rDrive'],C_ss:['pmos-highside','cGs']},
  'buck-basic':{L1:['buck','L'],COUT:['buck','C'],Rtop:['buck-loop','rTop'],Rbot:['buck-loop','rBot'],U1:['buck-loop','vref']},
  'ldo-basic':{C3:['ldo','cout'],U1:['ldo','vdo']},
  'nmos-lowside':{Q1:['mosfet','rds'],R1:['mosfet','rg'],LOAD:['mosfet','load']},
  'halfbridge-bootstrap':{Q1:['mosfet','rds'],Q2:['mosfet','rds'],R_G1:['mosfet','rg']},
  'relay-snubber-photomos':{K1:['rl','l']},
  'key-rc-debounce':{R2:['rc','r'],C1:['rc','c']},
  'mcu-reset-xtal':{R_RST:['rc','r'],C_RST:['rc','c']},
  'adc-conditioning':{R1:['divider','rTop'],R2:['divider','rBottom'],R_F:['adc-sh','rFilt'],C_F:['adc-sh','cFilt']},
  'opamp-amp-buffer':{Rf:['opamp','rf'],Rg:['opamp','rg'],U1:['opamp','gbw']},
  'hysteresis-comparator':{R_HYS:['comparator','rFb'],R1:['comparator','rRef'],R_PU:['comparator','rPull']},
  'window-comparator-latch':{R_PU:['comparator','rPull']},
  'constant-current-source':{LOAD:['pmu','rLoad']},
  'power-sequencing':{R1:['power-seq','rc1'],R2:['power-seq','rc2']},
};
export function linkedControl(id: CircuitBlockId, part: string) {
  return controls[id]?.[part.split(' / ')[0]];
}

export const rounds = [
  ['nodes','它连接了哪些节点？指出输入、输出或参考点。'],
  ['states','沿电流路径解释它为什么放在这里，状态切换时会发生什么？'],
  ['calc','选一个设计边界，代入数值并说明单位和余量。'],
  ['faults','若它开路、短路或取值不当，哪个现象能区分这些故障？'],
  ['verify','如何用测点、参考点和预期读数验证上面的判断？'],
  ['redesign','换料或改变工况时，哪些指标需要重新核算？'],
] as const;
export function choices(id: CircuitBlockId, part: string, field: keyof PartDeepDive, variation=0) {
  const parts = CORE_PART_DEEP_DIVES[id].parts;
  const answer = parts[part][field];
  const alternatives = Object.keys(parts).filter(k=>parts[k][field] !== answer);
  const offset = rounds.findIndex(r=>r[0]===field) + Object.keys(parts).indexOf(part) + variation;
  const options = [...alternatives.slice(offset % Math.max(1,alternatives.length)),...alternatives].slice(0,Math.min(2,alternatives.length));
  options.splice((offset + part.charCodeAt(0)) % (options.length+1),0,part);
  return options;
}
