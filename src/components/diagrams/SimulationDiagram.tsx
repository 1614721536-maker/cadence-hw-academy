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
  } else if (id === 'buck-loop') {
    const fbOpen = Math.round(values.fault ?? 0) === 1;
    drawing = <>
      <Vcc x={56} y={62} label={label('vin', 'VIN')} /><Wire d="M56 62 V84 H84" />
      <Block x={84} y={60} width={104} height={48} name="同步 Buck 功率级" label="闭环 PWM / 限流" />
      <Wire d="M188 84 H228" /><InductorH cx={254} cy={84} refDes="L" val={label('l')} core={false} />
      <Wire d="M280 84 H488 V126" /><Dot x={338} y={84} /><Dot x={416} y={84} />
      <Label x={456} y={68} accent>{label('vout', 'VOUT')}</Label>
      <Wire d="M338 84 V144" /><CapV cx={338} cy={160} refDes="C_OUT" val={label('c')} />
      <Wire d="M338 176 V220 H488" /><Gnd x={338} y={220} />
      <Block x={446} y={126} width={84} height={46} name="阶跃负载" label={label('iload', 'I_LOAD')} />
      <Wire d="M488 172 V220" />
      <Wire d="M416 84 V104" />
      {fbOpen
        ? <><Wire d="M416 104 V112 M416 132 V142" /><path d="M416 112 L430 128" stroke="var(--red)" strokeWidth={2} /><Label x={452} y={122}>R_TOP 开路</Label></>
        : <ResV cx={416} cy={126} refDes="R_TOP" val={label('rTop')} />}
      <Wire d="M416 148 V162" /><Dot x={416} y={158} />
      <ResV cx={416} cy={184} refDes="R_BOT" val={label('rBot')} />
      <Wire d="M416 206 V220" />
      <Wire d="M416 158 H136 V108" dashed />
      <Label x={256} y={150} accent>FB = {label('vfb', 'VREF')}（闭环误差与 COMP）</Label>
    </>;
  } else if (id === 'ldo') {
    drawing = <>
      <Vcc x={68} y={76} label={label('vin', 'VIN')} /><Wire d="M68 76 V104 H140" />
      <Dot x={110} y={104} /><Wire d="M110 104 V146" /><CapV cx={110} cy={162} refDes="C_IN" val="10 µF" />
      <Wire d="M110 178 V216 H472" /><Gnd x={232} y={216} />
      <Block x={140} y={74} width={154} height={60} name="LDO 线性调整管" label={'P_D=' + label('pd') + ' · T_J=' + label('tj')} />
      <Wire d="M217 134 V216" />
      <Wire d="M294 104 H472 V136" /><Dot x={368} y={104} />
      <Label x={420} y={84} accent>{label('vout', 'VOUT')}</Label>
      <Wire d="M368 104 V130" /><ResV cx={368} cy={150} refDes="ESR" val={label('esr')} />
      <Wire d="M368 172 V176" /><CapV cx={368} cy={190} refDes="C_OUT" val={label('cout')} />
      <Wire d="M368 206 V216" />
      <Block x={426} y={136} width={92} height={46} name="阶跃负载" label={label('iload', 'I_LOAD')} />
      <Wire d="M472 182 V216" />
      <Label x={286} y={42}>压差、限流、结温热耗与输出电容 ESR 稳定窗</Label>
    </>;
  } else if (id === 'adc-sh') {
    const hasCfilt = (values.cFilt ?? 10) > 0;
    drawing = <>
      <Block x={24} y={84} width={92} height={48} name="信号源" label={label('vsrc', 'V_SRC')} />
      <Wire d="M116 108 H144" /><ResH cx={166} cy={108} refDes="R_SRC" val={label('rsrc')} />
      <Wire d="M188 108 H222" /><ResH cx={244} cy={108} refDes="R_F" val={label('rfilt')} />
      <Wire d="M266 108 H332" /><Dot x={302} y={108} />
      <Label x={302} y={82} accent>V_PIN {label('vpin')}</Label>
      {hasCfilt
        ? <><Wire d="M302 108 V152" /><CapV cx={302} cy={168} refDes="C_F" val={label('cfilt')} /><Wire d="M302 184 V220" /></>
        : <Label x={302} y={168}>无外置 C_F</Label>}
      <rect x={332} y={56} width={212} height={154} rx={8} fill="none" stroke="var(--accent)" strokeDasharray="5 4" strokeWidth={1.3} />
      <Label x={438} y={72} accent>SAR ADC 片内采样保持</Label>
      <Wire d="M332 108 H356" /><ResH cx={378} cy={108} refDes="R_SW" val={label('rsw')} />
      <Wire d="M400 108 H472 V152" /><Dot x={472} y={108} />
      <Label x={472} y={96} accent>V_SH {label('vsh')}</Label>
      <CapV cx={472} cy={168} refDes="C_SH" val={label('csh')} />
      <Wire d="M472 184 V220 H70 V132" /><Gnd x={302} y={220} />
      <Label x={438} y={248} accent>窗口末误差：{label('err', 'LSB')}</Label>
    </>;
  } else if (id === 'pmos-highside') {
    const orientRev = Math.round(values.orientation ?? 0) === 1;
    const directTrap = Math.round(values.driveMode ?? 0) === 1;
    const vExt = values.vOutExt ?? 0;
    const sTapX = orientRev ? 384 : 134;
    drawing = <>
      <Vcc x={74} y={60} label={label('vin', 'VIN')} /><Wire d="M74 60 V86 H188" />
      <Block x={188} y={56} width={156} height={62} name={'PMOS · ' + label('orient')} label={orientRev ? '体二极管 D → S' : '体二极管 S ← D'} />
      <Wire d="M344 86 H472 V134" /><Dot x={472} y={86} />
      <Label x={436} y={70} accent>{label('vout', 'VOUT')}</Label>
      {vExt > 0 && (
        <>
          <Wire d="M472 86 H524 V60" />
          <Vcc x={524} y={60} label={'外源 ' + vExt + 'V'} />
        </>
      )}
      <ResV cx={472} cy={156} refDes="R_LOAD" val={values.rLoad + ' Ω'} /><Wire d="M472 178 V224" /><Gnd x={472} y={224} />
      <Wire d="M266 118 V146" /><Dot x={266} y={146} />
      <Wire d={`M266 146 H${sTapX} V86`} dashed /><Dot x={sTapX} y={86} />
      <Label x={orientRev ? 176 : 352} y={142} accent>V_GS = {label('vgs')}</Label>
      <Label x={orientRev ? 325 : 200} y={136}>{label('rpu')} / {label('vz')}</Label>
      {directTrap
        ? <><Wire d="M266 146 V174" /><Block x={198} y={174} width={136} height={42} name="3.3V GPIO 直连!" label="高压关不断且倒灌" /></>
        : <>
          <Wire d="M266 146 V150" /><ResV cx={266} cy={172} refDes="R_G" val={label('rg')} />
          <Wire d="M266 194 V200" />
          <Block x={210} y={200} width={112} height={40} name="低边 NMOS" label={values.driveMode === 2 ? 'EN=0 · 截止' : 'EN=1 · 导通'} />
          <Wire d="M266 240 V244" /><Gnd x={266} y={244} />
        </>}
    </>;
  } else if (id === 'power-seq') {
    drawing = <>
      <Vcc x={48} y={78} label={label('vin', 'VIN')} /><Wire d="M48 78 V98 H78" />
      <Block x={78} y={66} width={114} height={64} name="Rail 1 (Core)" label={label('v1', '1.0 V')} />
      <Wire d="M192 98 H228" /><Label x={210} y={84} accent>PG1</Label>
      <Label x={210} y={118}>{label('rc1')}</Label>
      <Block x={228} y={66} width={114} height={64} name="Rail 2 (AUX)" label={label('v2', '1.8 V')} />
      <Wire d="M342 98 H378" /><Label x={360} y={84} accent>PG2</Label>
      <Label x={360} y={118}>{label('rc2')}</Label>
      <Block x={378} y={66} width={114} height={64} name="Rail 3 (I/O)" label={label('v3', '3.3 V')} />
      <Wire d="M492 98 H544" /><Label x={520} y={84} accent>{label('pg')}</Label>
      <Wire d="M135 130 V178 H435 V130" dashed />
      <Block x={196} y={162} width={178} height={46} name="时序监控与主动泄放" label="顺上逆下 · 防倒灌残压" />
      <Wire d="M285 208 V232" /><Gnd x={285} y={232} />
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
