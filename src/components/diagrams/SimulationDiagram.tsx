import React from 'react';
import { CapV, DiodeH, DiodeV, Dot, Gnd, InductorH, NmosSym, OpAmpSym, ResH, ResV, Vcc } from './SchematicPrimitives';
import type { SimulationResult, SimulationValues } from '../../data/simulationTypes';

const Wire = ({ d, dashed = false }: { d: string; dashed?: boolean }) =>
  <path d={d} fill="none" stroke="var(--text)" strokeWidth={1.8} strokeDasharray={dashed ? '5 4' : undefined} strokeLinejoin="round" />;
const Label = ({ x, y, children, accent = false }: { x: number; y: number; children: React.ReactNode; accent?: boolean }) =>
  <text x={x} y={y} textAnchor="middle" fontSize={12} fill={accent ? 'var(--accent)' : 'var(--muted)'} fontWeight={accent ? 650 : 400}>{children}</text>;
const Block = ({ x, y, width, height, name, label }: { x: number; y: number; width: number; height: number; name: string; label: string }) =>
  <g><rect x={x} y={y} width={width} height={height} rx={5} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />
    <text x={x+width/2} y={y+height/2-3} textAnchor="middle" fontSize={12} fontWeight={700} fill="var(--text)">{name}</text>
    <text x={x+width/2} y={y+height/2+14} textAnchor="middle" fontSize={10.5} fill="var(--muted)">{label}</text></g>;

interface Props { id: string; result: SimulationResult; values: SimulationValues; }

export function SimulationDiagram({ id, result, values }: Props) {
  const label = (key: string, fallback = '') =>
    result.labels[key] ?? Object.entries(result.labels).find(([k]) => k.toLowerCase() === key.toLowerCase())?.[1] ?? fallback;

  let drawing: React.ReactNode;
  if (id === 'divider') {
    const connected = values.loadOn !== 0;
    drawing = <>
      <Vcc x={160} y={45} label={label('vin', 'VIN')} />
      <Wire d="M160 45 V78" /><ResV cx={160} cy={100} refDes="R_TOP" val={label('rTop')} />
      <Wire d="M160 122 V142 H345" /><Dot x={160} y={142} />
      <Label x={256} y={130} accent>{label('vout','VOUT')}</Label>
      <Wire d="M160 142 V162" /><ResV cx={160} cy={184} refDes="R_BOT" val={label('rBottom')} />
      <Wire d="M160 206 V225 H345" /><Gnd x={160} y={225} />
      {connected ? <><Wire d="M345 142 V162" />{values.rLoad===0 ? <><Wire d="M345 162 V206"/><Label x={405} y={184}>负载短路</Label></> : <ResV cx={345} cy={184} refDes="R_LOAD" val={label('rLoad')} />}<Wire d="M345 206 V225" /></>
        : <><Wire d="M345 142 V151 M345 161 V162"/><path d="M345 161 L358 146" stroke="var(--red)" strokeWidth={2}/><ResV cx={345} cy={184} refDes="R_LOAD" val="断开" /><Wire d="M345 206 V225" /></>}
      <Label x={345} y={120}>{connected ? '负载支路' : '负载开路'}</Label>
    </>;
  } else if (id === 'rc') {
    drawing = <>
      <Block x={58} y={62} width={110} height={60} name="阶跃源" label={label('vin','VIN')}/>
      <Wire d="M168 92 H218" /><ResH cx={240} cy={92} refDes="R" val={label('r')} />
      <Wire d="M262 92 H410 V150" /><Dot x={410} y={92} /><Label x={410} y={75} accent>{label('vcap','VC')}</Label>
      {values.cFault===1 ? <><Wire d="M410 150 V157 M410 176 V182"/><path d="M410 157 L427 173" stroke="var(--red)" strokeWidth="2" /><Label x={459} y={171}>C 开路</Label></> : values.cFault===2 ? <><Wire d="M410 150 V182"/><Label x={462} y={171}>C 短路</Label></> : <CapV cx={410} cy={166} refDes="C" val={label('c')} />}
      <Wire d="M410 182 V218 H113 V122" /><Gnd x={410} y={218} />
      <Label x={270} y={177}>{label('tau','τ = RC')}</Label>
      <Label x={268} y={202}>输入切换至 0 V 后经 R 放电</Label>
    </>;
  } else if (id === 'rl') {
    drawing = <>
      <Vcc x={88} y={91} label={label('vin','VIN')} />
      <Wire d="M88 91 V115 H165" /><Dot x={109} y={115}/>
      <ResH cx={187} cy={115} refDes="R" val={label('r')} />
      <Wire d="M209 115 H299" /><InductorH cx={325} cy={115} refDes="L" val={label('l')} core={false} />
      {values.coilOpen===1 ? <><Wire d="M351 115 H374 M390 115 H453 V158"/><path stroke="var(--red)" strokeWidth="2" d="M374 115 L388 101"/><Label x={382} y={148}>线圈开路</Label></> : <Wire d="M351 115 H453 V158" />}<Dot x={453} y={115}/>
      <Wire d="M109 115 V56 H264 M300 56 H453 V115"/>
      <DiodeH cx={282} cy={56} reverse refDes="D" val="续流"/>
      <Block x={405} y={158} width={96} height={45} name="低边开关" label="通/断" />
      <Wire d="M453 203 V228"/><Gnd x={453} y={228}/>
      <Label x={248} y={169} accent>{label('coilI','I(L)')}</Label>
      <Label x={248} y={193}>{label('tau','τ = L/R')}</Label>
      <Label x={248} y={218}>关断时从 SW 经 D 回到线圈上端</Label>
    </>;
  } else if (id === 'mosfet') {
    drawing = <>
      <Vcc x={364} y={37} label={label('vin','VIN')} />
      <Wire d="M364 37 V63" /><ResV cx={364} cy={85} refDes="R_LOAD" val={label('load',label('rLoad'))} />
      <Wire d="M364 107 V144" /><Dot x={364} y={125}/><Label x={433} y={122} accent>{label('vds','VD')}</Label>
      <NmosSym cx={356} cy={170} refDes="Q1" part="NMOS" labelPos="right"/>
      <Wire d="M364 196 V220" /><Gnd x={364} y={220} />
      <Block x={42} y={152} width={100} height={52} name="驱动阶跃" label={label('vdrive',label('drive','VDRV'))}/>
      <Wire d="M142 178 H194" /><ResH cx={216} cy={178} refDes="R_G" val={label('rg')}/>
      <Wire d="M238 178 H330" /><Dot x={270} y={178}/><Label x={275} y={158} accent>{label('vg','VG')}</Label>
      <Wire d="M270 178 V193"/><CapV cx={270} cy={209} refDes="C_G" val={label("cgate")}/><Wire d="M270 225 V234 H364 V220"/><Label x={270} y={252}>门极等效电容</Label>
    </>;
  } else if (id === 'opamp') {
    drawing = <>
      <Block x={35} y={73} width={95} height={52} name="输入源" label={label('vin','VIN')} />
      <Wire d="M130 99 H242" /><OpAmpSym x={242} cy={115} label="U1" />
      <Wire d="M304 115 H460 V181" /><Dot x={460} y={115} />
      <Label x={453} y={99} accent>{label('vout','VOUT')}</Label>
      <Wire d="M242 131 H202 V181 H286" /><Dot x={202} y={181} />
      <ResH cx={308} cy={181} refDes="R_F" val={label('rf')} />
      <Wire d="M330 181 H460" /><Wire d="M202 181 V211 H130"/>
      <ResH cx={108} cy={211} refDes="R_G" val={label('rg')} labelBelow={false}/>
      <Wire d="M86 211 H60 V225"/><Gnd x={60} y={225}/>
      <Label x={273} y={54}>有限增益与输出摆幅的闭环模型</Label>
    </>;
  } else if (id === 'buck') {
    drawing = <>
      <Vcc x={75} y={80} label={label('vin','VIN')} /><Wire d="M75 80 V100 H104"/>
      <Block x={104} y={77} width={84} height={46} name="高边开关" label={label('duty','PWM')}/>
      <Wire d="M188 100 H238" /><Dot x={216} y={100}/>
      <Label x={216} y={70} accent >SW</Label>
      <InductorH cx={264} cy={100} refDes="L" val={label('l')} core={false}/>
      <Wire d="M290 100 H457 V134"/><Dot x={371} y={100}/><Label x={421} y={82} accent>{label('vout','VOUT')}</Label>
      <Wire d="M216 100 V158" /><DiodeV cx={216} cy={176} up refDes="D" val="续流"/>
      <Wire d="M216 194 V220 H457 V178"/><ResV cx={457} cy={156} refDes="R_LOAD" val={label('load',label('rLoad'))}/>
      <Wire d="M371 100 V160"/><CapV cx={371} cy={176} refDes="C_OUT" val={label('c')}/>
      <Wire d="M371 192 V220"/><Gnd x={371} y={220}/>
    </>;
  } else if (id === 'pmu') {
    drawing = <>
      <Block x={24} y={68} width={118} height={58} name="控制/输出级" label={label('mode','FV / FI')}/>
      <Wire d="M142 97 H196"/><Label x={170} y={82} accent>{label('v_force')}</Label><ResH cx={218} cy={97} refDes="R_SH" val={label('r_sh')}/>
      <Wire d="M240 97 H296"/><ResH cx={318} cy={97} refDes="R_PATH" val={label('r_path')}/>
      <Wire d="M340 97 H456 V131"/><Dot x={456} y={97}/>
      <ResV cx={456} cy={153} refDes="DUT" val={label('dut')}/>
      <Wire d="M456 175 V218 H83 V126"/><Gnd x={456} y={218}/>
      <Wire d={values.sense===0 ? "M148 97 V47 H83 V68" : "M456 97 V47 H83 V68"} dashed/>
      <Label x={273} y={37} accent>{values.sense===0 ? "近端：" : "远端："}{label('v_sense','电压 Sense 回授')}</Label>
      <Wire d="M196 97 V145 M240 97 V145" dashed/>
      <Block x={155} y={145} width={126} height={48} name="电流采样" label={label('i_dut','I(DUT)')}/>
      <Wire d="M155 169 H83 V126" dashed/>
      <Label x={414} y={82} accent>{label('v_dut','VDUT')}</Label>
    </>;
  } else {
    drawing = <>
      <Block x={33} y={111} width={110} height={48} name="扫描输入" label={label('vin','VIN')}/>
      <Wire d="M143 135 H244"/><OpAmpSym x={244} cy={119} plusOnTop={true} label="U1"/>
      <Wire d="M306 119 H454 V82 H336"/><Dot x={454} y={119}/><Dot x={454} y={82}/>
      <Vcc x={454} y={27} label={label('v_pu','VPU')}/><ResV cx={454} cy={49} refDes="R_PU" val={label('r_pu')}/><Wire d="M454 71 V82"/>
      <Label x={474} y={142} accent>{label('vout','VOUT')}</Label>
      <ResH cx={314} cy={82} refDes="R_FB" val={label('r_fb')} />
      <Wire d="M292 82 H208 V103 H244"/><Dot x={208} y={103}/><Dot x={208} y={82}/>
      <Wire d="M208 82 H176"/><ResH cx={154} cy={82} refDes="R_REF" val={label('r_ref')}/>
      <Wire d="M132 82 H65 V43"/><Vcc x={65} y={43} label={label('vref','VREF')}/>
      <Label x={274} y={160}>开漏输出</Label>
      <Label x={274} y={188}>{label('vth_low','低门限')} / {label('vth_high','高门限')}</Label>
      <Label x={274} y={214}>正反馈改变同相端门限，输出状态决定下一次翻转</Label>
    </>;
  }
  return (
    <svg className="sim-diagram" viewBox="0 0 570 270" role="img" aria-label="当前仿真教学电路连接示意">
      <title>当前仿真教学电路连接示意</title>
      {drawing}
    </svg>
  );
}
