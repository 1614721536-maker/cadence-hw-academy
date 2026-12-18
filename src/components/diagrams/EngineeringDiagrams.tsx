import React from 'react';
import type { DiagramId } from '../../types';
import { LEVEL_ZERO_BOM } from '../../data/levelZeroBom';

interface EngineeringDiagramProps {
  diagramId: DiagramId;
}

const DIAGRAM_META: Record<DiagramId, { title: string; caption: string }> = {
  'rc-decouple': {
    title: '电源去耦（大小电容并联）与信号上下拉 / RC 滤波原理图解',
    caption: '10µF 低频储能 + 0.1µF 高频旁路紧贴 IC 引脚；上拉/下拉锁定默认电平防止悬空误触发',
  },
  'mosfet-switch': {
    title: 'NMOS 低边开关与 PMOS 高边开关实战对比',
    caption: '低边开关（NMOS）接地端控制最简单；高边开关（PMOS）控制电源通断，注意 G 极上拉/下拉与续流二极管',
  },
  'ldo-vs-buck': {
    title: 'LDO 线性稳压 vs Buck 开关降压原理与选型对比',
    caption: 'LDO 结构极简、纹波极低但发热大 P=(Vin-Vout)×I；Buck 效率 85%~95% 但需要电感与紧致热回路',
  },
  'mcu-min-sys': {
    title: 'MCU 单片机最小系统“四件套”原理框图',
    caption: '只要“供电去耦 + 上电复位 + 时钟晶振 + SWD/BOOT 下载口”四块画对，芯片上电就能稳定跑起来',
  },
  'proj-l0': {
    title: 'Level 0 热身板架构：5V→3.3V LDO 稳压 + MOSFET 开关指示小板',
    caption: `共 ${LEVEL_ZERO_BOM.length} 个位号。5V_IN 在 D1 阴极，3V3 在 U1 输出端，LED2 由 Q1 控制。`,
  },
  'cadence-flow': {
    title: 'Cadence OrCAD + Allegro 端到端硬件工程流与文件体系',
    caption: '从建库、原理图出网表到 Allegro Layout、CM 约束、光绘出图与上电 Debug / ECO 闭环',
  },
  'stackup-4-6': {
    title: '典型 4 层板与 6 层板工业叠层结构与回流耦合对比',
    caption: '高速信号层必须紧邻完整参考平面（GND/PWR），回流路径沿走线正下方紧密耦合',
  },
  'buck-loop': {
    title: 'DC-DC Buck 高频热回路（Hot Loop）与 Kelvin 远端反馈路径',
    caption: '输入电容→上下管→SW 节点高频脉动环路面积最小化；FB/AGND 采样从输出电容后端独立拉回',
  },
  'tb-pg-chain': {
    title: 'SI-V300 TB_PG 多路光耦线或联锁链与板级 Debug 电压模型',
    caption: '9 路光耦并联监控电源健康状态（TLP4176G 常闭 / TLP3215 常开），含低边 LED 与 ESD 钳位排查要点',
  },
  'proj-l1': {
    title: 'Level 1 · 单路隔离 TTL 串口的供电与信号路径',
    caption: 'TP1、TP2、TP3 对 GND_USB 测量。换到副边时，黑表笔改接 GND_ISO。断电后切换 JP1，重新上电确认 VDD2 跟随所选电源。',
  },
  'proj-l2': {
    title: 'Level 2 系统架构：4 层 STM32 + RMII 以太网 + 隔离 RS485 工控核心板',
    caption: '仅按受控 24 V 台架练习。先验证输入裕量，再检查 5 V 和 3.3 V、50 MHz RMII 时钟与隔离 RS485。',
  },
  'proj-l3': {
    title: 'Level 3 系统架构：6 层 Artix-7 FPGA + 高速总线工业测试主控板（SI-V300）',
    caption: '教学假设为 24V_BUS 经前级产生独立 12V_BUS。LTM4657 从负载端采样，LTM4656 用 VFB 设定 31 V。实板前级须查原图。',
  },
};

function RcDecoupleSvg() {
  return (
    <svg viewBox="0 0 860 225" role="img" aria-label="去耦电容与上下拉电阻原理图解">
      {/* Left: Decoupling */}
      <rect x={16} y={16} width={410} height={192} rx={10} fill="var(--panel)" stroke="var(--border-strong)" strokeWidth={1.4} />
      <text x={34} y={38} fill="var(--accent)" fontSize={12.5} fontWeight={700}>
        1. 电源去耦（先大后小，0.1µF 紧贴芯片脚）
      </text>
      <line x1={38} y1={74} x2={394} y2={74} stroke="var(--amber)" strokeWidth={2.2} />
      <text x={38} y={66} fill="var(--amber)" fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>3.3V 主电源</text>
      <line x1={38} y1={174} x2={394} y2={174} stroke="var(--green)" strokeWidth={2.2} />
      <text x={38} y={192} fill="var(--green)" fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>GND 完整地平面</text>

      {/* 10uF Cap */}
      <line x1={120} y1={74} x2={120} y2={114} stroke="var(--text)" strokeWidth={1.8} />
      <line x1={104} y1={114} x2={136} y2={114} stroke="var(--accent)" strokeWidth={2.6} />
      <line x1={104} y1={128} x2={136} y2={128} stroke="var(--accent)" strokeWidth={2.6} />
      <line x1={120} y1={128} x2={120} y2={174} stroke="var(--text)" strokeWidth={1.8} />
      <text x={120} y={102} textAnchor="middle" fill="var(--text)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700} paintOrder="stroke" stroke="var(--panel)" strokeWidth={4} strokeLinejoin="round">10µF</text>
      <text x={120} y={154} textAnchor="middle" fill="var(--muted)" fontSize={9.5} paintOrder="stroke" stroke="var(--panel)" strokeWidth={4} strokeLinejoin="round">低频储能</text>

      {/* 0.1uF Cap */}
      <line x1={236} y1={74} x2={236} y2={114} stroke="var(--text)" strokeWidth={1.8} />
      <line x1={222} y1={114} x2={250} y2={114} stroke="var(--green)" strokeWidth={2.6} />
      <line x1={222} y1={128} x2={250} y2={128} stroke="var(--green)" strokeWidth={2.6} />
      <line x1={236} y1={128} x2={236} y2={174} stroke="var(--text)" strokeWidth={1.8} />
      <text x={236} y={102} textAnchor="middle" fill="var(--green)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700} paintOrder="stroke" stroke="var(--panel)" strokeWidth={4} strokeLinejoin="round">0.1µF</text>
      <text x={236} y={154} textAnchor="middle" fill="var(--muted)" fontSize={9.5} paintOrder="stroke" stroke="var(--panel)" strokeWidth={4} strokeLinejoin="round">高频旁路(最近)</text>

      {/* IC Box */}
      <rect x={306} y={62} width={96} height={124} rx={8} fill="var(--elevated)" stroke="var(--accent)" strokeWidth={1.8} />
      <text x={354} y={96} textAnchor="middle" fill="var(--text)" fontSize={12} fontWeight={700}>MCU / IC</text>
      <text x={354} y={118} textAnchor="middle" fill="var(--amber)" fontSize={10} fontFamily="var(--font-mono)">VDD Pin</text>
      <text x={354} y={158} textAnchor="middle" fill="var(--green)" fontSize={10} fontFamily="var(--font-mono)">GND Pin</text>

      {/* Right: Pull-up / Pull-down */}
      <rect x={442} y={16} width={402} height={192} rx={10} fill="var(--panel)" stroke="var(--border-strong)" strokeWidth={1.4} />
      <text x={460} y={38} fill="var(--green)" fontSize={12.5} fontWeight={700}>
        2. 上拉电阻（默认高电平）与按键防悬空
      </text>
      <text x={530} y={66} textAnchor="middle" fill="var(--amber)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>3.3V</text>
      <line x1={530} y1={72} x2={530} y2={88} stroke="var(--amber)" strokeWidth={2} />
      <rect x={516} y={88} width={28} height={42} rx={4} fill="var(--elevated)" stroke="var(--accent)" strokeWidth={1.6} />
      <text x={552} y={113} fill="var(--accent)" fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>R=10kΩ</text>
      <line x1={530} y1={130} x2={530} y2={152} stroke="var(--text)" strokeWidth={2} />
      <circle cx={530} cy={142} r={3.5} fill="var(--accent)" />
      <line x1={530} y1={142} x2={690} y2={142} stroke="var(--accent)" strokeWidth={2} />
      <rect x={690} y={122} width={128} height={42} rx={6} fill="var(--elevated)" stroke="var(--accent)" strokeWidth={1.5} />
      <text x={754} y={147} textAnchor="middle" fill="var(--text)" fontSize={11} fontWeight={700}>MCU GPIO 输入</text>
      {/* Key to GND */}
      <line x1={530} y1={152} x2={514} y2={174} stroke="var(--amber)" strokeWidth={2} />
      <line x1={530} y1={174} x2={530} y2={188} stroke="var(--green)" strokeWidth={2} />
      <text x={552} y={178} fill="var(--muted)" fontSize={10}>按下=0V / 松开=3.3V</text>
      <text x={650} y={96} fill="var(--muted)" fontSize={10.5}>无上拉时引脚悬空</text>
      <text x={650} y={112} fill="var(--red)" fontSize={10.5}>→ 易受手触/电磁干扰乱跳</text>
    </svg>
  );
}

function MosfetSwitchSvg() {
  return (
    <svg viewBox="0 0 860 225" role="img" aria-label="NMOS 低边开关与 PMOS 高边开关对比">
      {/* Left: NMOS Low-Side */}
      <rect x={16} y={16} width={406} height={192} rx={10} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />
      <text x={34} y={38} fill="var(--accent)" fontSize={12.5} fontWeight={700}>
        NMOS 低边开关（MCU 3.3V 控 12V 负载最常用）
      </text>
      <text x={286} y={62} textAnchor="middle" fill="var(--amber)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>+12V / +5V</text>
      <rect x={238} y={68} width={96} height={34} rx={6} fill="var(--amber-soft)" stroke="var(--amber)" strokeWidth={1.4} />
      <text x={286} y={89} textAnchor="middle" fill="var(--text)" fontSize={11} fontWeight={700}>负载 (LED/继电器)</text>
      <line x1={286} y1={102} x2={286} y2={122} stroke="var(--text)" strokeWidth={2} />
      <rect x={232} y={122} width={108} height={46} rx={6} fill="var(--elevated)" stroke="var(--accent)" strokeWidth={1.6} />
      <text x={286} y={142} textAnchor="middle" fill="var(--accent)" fontSize={11} fontWeight={700}>NMOS (AO3400)</text>
      <text x={286} y={159} textAnchor="middle" fill="var(--muted)" fontSize={9.5} fontFamily="var(--font-mono)">D 上 / S 接地</text>
      <line x1={286} y1={168} x2={286} y2={192} stroke="var(--green)" strokeWidth={2} />
      <text x={312} y={190} fill="var(--green)" fontSize={10.5} fontFamily="var(--font-mono)">GND</text>
      {/* Gate drive */}
      <rect x={34} y={126} width={92} height={36} rx={6} fill="var(--elevated)" stroke="var(--border-strong)" />
      <text x={80} y={148} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontWeight={700}>MCU IO (3.3V)</text>
      <line x1={126} y1={144} x2={232} y2={144} stroke="var(--accent)" strokeWidth={1.8} />
      <text x={178} y={136} textAnchor="middle" fill="var(--muted)" fontSize={9.5} fontFamily="var(--font-mono)">R_g=100Ω</text>
      <line x1={178} y1={144} x2={178} y2={188} stroke="var(--muted)" strokeWidth={1.4} strokeDasharray="3 2" />
      <text x={178} y={198} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>下拉 10k 防误开</text>

      {/* Right: PMOS High-Side */}
      <rect x={438} y={16} width={406} height={192} rx={10} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.5} />
      <text x={456} y={38} fill="var(--green)" fontSize={12.5} fontWeight={700}>
        PMOS 高边开关（控制整路电源通断，低电平导通）
      </text>
      <rect x={458} y={76} width={86} height={38} rx={6} fill="var(--amber-soft)" stroke="var(--amber)" />
      <text x={501} y={99} textAnchor="middle" fill="var(--amber)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>VIN (5V)</text>
      <line x1={544} y1={95} x2={590} y2={95} stroke="var(--amber)" strokeWidth={2} />
      <rect x={590} y={70} width={114} height={50} rx={6} fill="var(--elevated)" stroke="var(--green)" strokeWidth={1.6} />
      <text x={647} y={92} textAnchor="middle" fill="var(--green)" fontSize={11} fontWeight={700}>PMOS (AO3401)</text>
      <text x={647} y={109} textAnchor="middle" fill="var(--muted)" fontSize={9.5} fontFamily="var(--font-mono)">S 接输入 / D 输出</text>
      <line x1={704} y1={95} x2={746} y2={95} stroke="var(--accent)" strokeWidth={2} />
      <rect x={746} y={76} width={82} height={38} rx={6} fill="var(--accent-soft)" stroke="var(--accent)" />
      <text x={787} y={99} textAnchor="middle" fill="var(--text)" fontSize={11} fontWeight={700}>受控 VOUT</text>
      <line x1={647} y1={120} x2={647} y2={166} stroke="var(--green)" strokeWidth={1.8} />
      <rect x={548} y={154} width={220} height={38} rx={6} fill="var(--elevated)" stroke="var(--border-strong)" />
      <text x={658} y={172} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontWeight={600}>
        G 极上拉 10k 到 S（默认关断）
      </text>
      <text x={658} y={186} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>
        拉低 G 极使 Vgs &lt; -2V 时导通供电
      </text>
    </svg>
  );
}

function LdoVsBuckSvg() {
  return (
    <svg viewBox="0 0 860 220" role="img" aria-label="LDO 线性稳压与 Buck 开关降压对比">
      {/* Left: LDO */}
      <rect x={16} y={16} width={402} height={188} rx={10} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.5} />
      <text x={34} y={38} fill="var(--green)" fontSize={12.5} fontWeight={700}>
        LDO 线性稳压（如 AMS1117 / RT9013）— 极简低噪声
      </text>
      <text x={52} y={98} fill="var(--amber)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>5V</text>
      <line x1={74} y1={94} x2={156} y2={94} stroke="var(--amber)" strokeWidth={2.2} />
      <text x={115} y={128} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>CIN 10µF</text>
      <rect x={156} y={66} width={118} height={58} rx={8} fill="var(--elevated)" stroke="var(--green)" strokeWidth={1.6} />
      <text x={215} y={92} textAnchor="middle" fill="var(--text)" fontSize={12} fontWeight={700}>LDO 芯片</text>
      <text x={215} y={110} textAnchor="middle" fill="var(--muted)" fontSize={10}>相当于可变电阻</text>
      <line x1={274} y1={94} x2={352} y2={94} stroke="var(--accent)" strokeWidth={2.2} />
      <text x={313} y={128} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>COUT 10µF</text>
      <text x={360} y={98} fill="var(--accent)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>3.3V</text>
      <rect x={34} y={146} width={366} height={44} rx={6} fill="var(--amber-soft)" stroke="var(--amber)" strokeWidth={1} />
      <text x={217} y={165} textAnchor="middle" fill="var(--amber)" fontSize={10.5} fontWeight={700}>
        发热公式：P = (Vin - Vout) × I（12V→3.3V @ 0.5A 发热 4.35W 会烫手！）
      </text>
      <text x={217} y={182} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        适用：压差小、电流 &lt; 500mA、或模拟/射频/ADC 洁净供电
      </text>

      {/* Right: Buck */}
      <rect x={438} y={16} width={406} height={188} rx={10} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />
      <text x={456} y={38} fill="var(--accent)" fontSize={12.5} fontWeight={700}>
        Buck 同步降压（如 TPS54202 / LTM4657）— 高效大电流
      </text>
      <text x={464} y={98} fill="var(--amber)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>12V</text>
      <line x1={492} y1={94} x2={530} y2={94} stroke="var(--amber)" strokeWidth={2.2} />
      <rect x={530} y={66} width={96} height={58} rx={8} fill="var(--elevated)" stroke="var(--accent)" strokeWidth={1.6} />
      <text x={578} y={92} textAnchor="middle" fill="var(--text)" fontSize={11.5} fontWeight={700}>Buck IC</text>
      <text x={578} y={110} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>PWM 开关+BST</text>
      <line x1={626} y1={94} x2={654} y2={94} stroke="var(--red)" strokeWidth={2.2} />
      <rect x={654} y={76} width={66} height={36} rx={6} fill="var(--elevated)" stroke="var(--amber)" strokeWidth={1.5} />
      <text x={687} y={98} textAnchor="middle" fill="var(--amber)" fontSize={10.5} fontWeight={700}>电感 L</text>
      <line x1={720} y1={94} x2={786} y2={94} stroke="var(--accent)" strokeWidth={2.2} />
      <text x={792} y={98} fill="var(--accent)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>3.3V</text>
      <path d="M 754 94 L 754 134 L 578 134 L 578 124" fill="none" stroke="var(--green)" strokeWidth={1.6} strokeDasharray="4 3" />
      <text x={666} y={130} textAnchor="middle" fill="var(--green)" fontSize={9.5}>FB 分压 Rtop / Rbot</text>
      <rect x={456} y={146} width={370} height={44} rx={6} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1} />
      <text x={641} y={165} textAnchor="middle" fill="var(--accent)" fontSize={10.5} fontWeight={700}>
        效率高达 85%~95%，大压差 / 大电流（1A~10A+）首选！
      </text>
      <text x={641} y={182} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        抄 Datasheet 重点：CIN 紧靠芯片、电感饱和电流 ≥ 1.5×Imax、FB 远离 SW
      </text>
    </svg>
  );
}

function McuMinSysSvg() {
  return (
    <svg viewBox="0 0 860 230" role="img" aria-label="MCU 单片机最小系统四件套框图">
      {/* Center MCU */}
      <rect x={320} y={54} width={220} height={124} rx={12} fill="var(--panel)" stroke="var(--accent)" strokeWidth={2} />
      <text x={430} y={88} textAnchor="middle" fill="var(--accent)" fontSize={14} fontWeight={700}>MCU 主控芯片</text>
      <text x={430} y={110} textAnchor="middle" fill="var(--muted)" fontSize={10.5} fontFamily="var(--font-mono)">STM32 / GD32 / ESP32</text>
      <text x={430} y={136} textAnchor="middle" fill="var(--text)" fontSize={10.5}>只要四周 4 块电路正确</text>
      <text x={430} y={156} textAnchor="middle" fill="var(--green)" fontSize={10.5} fontWeight={600}>上电即可烧录点灯！</text>

      {/* 1. Power & Decoupling */}
      <rect x={24} y={20} width={230} height={82} rx={8} fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.6} />
      <text x={139} y={44} textAnchor="middle" fill="var(--amber)" fontSize={12} fontWeight={700}>① 供电与去耦（生命线）</text>
      <text x={139} y={64} textAnchor="middle" fill="var(--muted)" fontSize={10}>每对 VDD/VSS 紧贴 0.1µF 电容</text>
      <text x={139} y={82} textAnchor="middle" fill="var(--muted)" fontSize={10}>VDDA 经磁珠 + 1µF/0.1µF 独立滤波</text>
      <line x1={254} y1={62} x2={320} y2={88} stroke="var(--amber)" strokeWidth={1.8} />

      {/* 2. Reset */}
      <rect x={24} y={128} width={230} height={82} rx={8} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.6} />
      <text x={139} y={152} textAnchor="middle" fill="var(--green)" fontSize={12} fontWeight={700}>② 上电复位（NRST）</text>
      <text x={139} y={172} textAnchor="middle" fill="var(--muted)" fontSize={10}>10kΩ 上拉 + 0.1µF 对地电容 + 复位按键</text>
      <text x={139} y={190} textAnchor="middle" fill="var(--muted)" fontSize={10}>保证电源稳定后再释放低电平启动</text>
      <line x1={254} y1={168} x2={320} y2={144} stroke="var(--green)" strokeWidth={1.8} />

      {/* 3. Crystal */}
      <rect x={606} y={20} width={230} height={82} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.6} />
      <text x={721} y={44} textAnchor="middle" fill="var(--accent)" fontSize={12} fontWeight={700}>③ 时钟晶振（心脏）</text>
      <text x={721} y={64} textAnchor="middle" fill="var(--muted)" fontSize={10}>8MHz/25MHz 无源晶振 + 2 颗 12~22pF</text>
      <text x={721} y={82} textAnchor="middle" fill="var(--muted)" fontSize={10}>紧贴 OSC_IN/OUT 引脚，底层完整地</text>
      <line x1={540} y1={88} x2={606} y2={62} stroke="var(--accent)" strokeWidth={1.8} />

      {/* 4. SWD / BOOT */}
      <rect x={606} y={128} width={230} height={82} rx={8} fill="var(--panel)" stroke="var(--red)" strokeWidth={1.6} />
      <text x={721} y={152} textAnchor="middle" fill="var(--red)" fontSize={12} fontWeight={700}>④ 下载调试与 BOOT 启动</text>
      <text x={721} y={172} textAnchor="middle" fill="var(--muted)" fontSize={10}>SWDIO / SWCLK / GND / 3.3V 排针</text>
      <text x={721} y={190} textAnchor="middle" fill="var(--muted)" fontSize={10}>BOOT0 经 10kΩ 下拉到 GND 正常启动</text>
      <line x1={540} y1={144} x2={606} y2={168} stroke="var(--red)" strokeWidth={1.8} />
    </svg>
  );
}

function ProjectL0Svg() {
  return (
    <svg viewBox="0 0 860 205" role="img" aria-label="Level 0 稳压与 MOSFET 开关热身小板框图">
      <rect x={20} y={44} width={150} height={110} rx={8} fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.6} />
      <text x={95} y={72} textAnchor="middle" fill="var(--amber)" fontSize={12} fontWeight={700}>① 5V 电源入口</text>
      <text x={95} y={96} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontFamily="var(--font-mono)">J1 · 2.54 mm 排针</text>
      <text x={95} y={116} textAnchor="middle" fill="var(--muted)" fontSize={10}>F1 · 500 mA PPTC</text>
      <text x={95} y={136} textAnchor="middle" fill="var(--muted)" fontSize={10}>D1 · SS14 防反接</text>

      <rect x={218} y={44} width={174} height={110} rx={8} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.6} />
      <text x={305} y={72} textAnchor="middle" fill="var(--green)" fontSize={12} fontWeight={700}>② AMS1117-3.3 稳压</text>
      <text x={305} y={96} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontFamily="var(--font-mono)">U1 · SOT-223</text>
      <text x={305} y={116} textAnchor="middle" fill="var(--muted)" fontSize={10}>C1 / C2 · 输入滤波</text>
      <text x={305} y={136} textAnchor="middle" fill="var(--muted)" fontSize={10}>C3 / C4 · 输出滤波</text>

      <rect x={440} y={44} width={182} height={110} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.6} />
      <text x={531} y={72} textAnchor="middle" fill="var(--accent)" fontSize={12} fontWeight={700}>③ 按键 + NMOS 开关</text>
      <text x={531} y={96} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontFamily="var(--font-mono)">Q1 · AO3400</text>
      <text x={531} y={116} textAnchor="middle" fill="var(--muted)" fontSize={10}>SW1 · R2 / C5 滤波</text>
      <text x={531} y={136} textAnchor="middle" fill="var(--muted)" fontSize={10}>R1 · 100 Ω 栅极串阻</text>

      <rect x={670} y={44} width={170} height={110} rx={8} fill="var(--panel)" stroke="var(--red)" strokeWidth={1.5} />
      <text x={755} y={72} textAnchor="middle" fill="var(--red)" fontSize={12} fontWeight={700}>④ LED 指示与测点</text>
      <text x={755} y={96} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontFamily="var(--font-mono)">LED1 / LED2 · 0805</text>
      <text x={755} y={116} textAnchor="middle" fill="var(--muted)" fontSize={10}>R3 / R4 · 1 kΩ</text>
      <text x={755} y={136} textAnchor="middle" fill="var(--muted)" fontSize={10}>J2 · 5V_IN / 3V3 / GND</text>

      <line x1={170} y1={99} x2={218} y2={99} stroke="var(--amber)" strokeWidth={2} />
      <line x1={392} y1={99} x2={440} y2={99} stroke="var(--green)" strokeWidth={2} />
      <line x1={622} y1={99} x2={670} y2={99} stroke="var(--accent)" strokeWidth={2} />

      <text x={430} y={186} textAnchor="middle" fill="var(--muted)" fontSize={11}>
        按功能分成四块。具体接线见「原理图逐块拆解」，核对位号后再导出网表。
      </text>
    </svg>
  );
}

function CadenceFlowSvg() {
  const steps = [
    { x: 18, title: '1. 符号与封装建库', files: '.olb / .pad / .dra / .psm', sub: 'Heterogeneous 多 Part + IPC 焊盘', color: 'var(--accent)' },
    { x: 186, title: '2. OrCAD 原理图', files: '.opj / .dsn / DRC', sub: '层次化设计 + 属性/BOM/出网表', color: 'var(--accent)' },
    { x: 354, title: '3. Allegro 布局布线', files: '.brd / env / CM', sub: '叠层阻抗 + 差分等长 + 扇出铺铜', color: 'var(--green)' },
    { x: 522, title: '4. 光绘与 DFM 投板', files: '.art / .drl / IPC-356', sub: 'Status 四零 + CAM350 复查', color: 'var(--amber)' },
    { x: 690, title: '5. 上电 Debug & ECO', files: '带载波形 / 改版回注', sub: '先测阻抗再限流上电 + 反标', color: 'var(--red)' },
  ];

  return (
    <svg viewBox="0 0 860 220" role="img" aria-label="Cadence 端到端硬件工程流程">
      <defs>
        <marker id="arrow-accent" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)" />
        </marker>
        <marker id="arrow-amber" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--amber)" />
        </marker>
      </defs>

      {steps.map((s, idx) => (
        <g key={s.title}>
          <rect
            x={s.x}
            y={26}
            width={150}
            height={118}
            rx={10}
            fill="var(--panel)"
            stroke={s.color}
            strokeWidth={1.6}
          />
          <rect x={s.x} y={26} width={150} height={28} rx={10} fill={s.color} fillOpacity={0.16} />
          <text x={s.x + 75} y={45} textAnchor="middle" fill="var(--text)" fontSize={12} fontWeight={700}>
            {s.title}
          </text>
          <text
            x={s.x + 75}
            y={80}
            textAnchor="middle"
            fill={s.color}
            fontSize={10.5}
            fontFamily="var(--font-mono)"
            fontWeight={600}
          >
            {s.files}
          </text>
          <text x={s.x + 75} y={110} textAnchor="middle" fill="var(--muted)" fontSize={10}>
            {s.sub.slice(0, 14)}
          </text>
          <text x={s.x + 75} y={126} textAnchor="middle" fill="var(--muted)" fontSize={10}>
            {s.sub.slice(14)}
          </text>

          {idx < steps.length - 1 && (
            <line
              x1={s.x + 150}
              y1={85}
              x2={steps[idx + 1].x - 4}
              y2={85}
              stroke="var(--accent)"
              strokeWidth={1.8}
              markerEnd="url(#arrow-accent)"
            />
          )}
        </g>
      ))}

      {/* Back-annotation / ECO loop */}
      <path
        d="M 765 144 L 765 186 L 261 186 L 261 148"
        fill="none"
        stroke="var(--amber)"
        strokeWidth={1.6}
        strokeDasharray="6 4"
        markerEnd="url(#arrow-amber)"
      />
      <rect x={410} y={173} width={220} height={24} rx={12} fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.2} />
      <text x={520} y={189} textAnchor="middle" fill="var(--amber)" fontSize={11} fontWeight={600}>
        ECO 改版 / Back-Annotation 回注原理图
      </text>
    </svg>
  );
}

function Stackup46Svg() {
  const layers4 = [
    { name: 'L1 TOP (信号 + 器件)', type: 'sig', thick: '1 oz (35µm)', color: '#38bdf8' },
    { name: 'PP 介质 (H ≈ 4~5 mil)', type: 'diel', thick: 'Er ≈ 4.2', color: '#475569' },
    { name: 'L2 GND (完整主参考地)', type: 'gnd', thick: '1 oz (35µm)', color: '#10b981' },
    { name: 'Core 芯板 (≈ 1.1~1.2 mm)', type: 'core', thick: 'FR-4 Core', color: '#334155' },
    { name: 'L3 PWR (电源平面分割)', type: 'pwr', thick: '1 oz (35µm)', color: '#f59e0b' },
    { name: 'PP 介质 (H ≈ 4~5 mil)', type: 'diel', thick: 'Er ≈ 4.2', color: '#475569' },
    { name: 'L4 BOT (低速信号 + 器件)', type: 'sig', thick: '1 oz (35µm)', color: '#38bdf8' },
  ];

  const layers6 = [
    { name: 'L1 TOP (器件 + 高速微带)', type: 'sig', thick: '1 oz', color: '#38bdf8' },
    { name: 'L2 GND02 (完整主参考地)', type: 'gnd', thick: '1 oz', color: '#10b981' },
    { name: 'L3 SIG03 (高速带状线 / 差分)', type: 'sig', thick: '0.5~1 oz', color: '#38bdf8' },
    { name: 'L4 SIG04 (正交信号 / 次地)', type: 'sig', thick: '0.5~1 oz', color: '#818cf8' },
    { name: 'L5 PWR05 (多电源轨平面)', type: 'pwr', thick: '1 oz', color: '#f59e0b' },
    { name: 'L6 BOT (器件 + 低速走线)', type: 'sig', thick: '1 oz', color: '#38bdf8' },
  ];

  return (
    <svg viewBox="0 0 860 285" role="img" aria-label="4层板与6层板叠层对比">
      {/* Left: 4-layer */}
      <text x={205} y={24} textAnchor="middle" fill="var(--text)" fontSize={13.5} fontWeight={700}>
        4 层板标准工业叠层（1.6mm FR-4）
      </text>
      {(() => {
        let y = 40;
        return layers4.map((l) => {
          const h = l.type === 'core' ? 48 : l.type === 'diel' ? 20 : 28;
          const cy = y + h / 2 + 4;
          const currentY = y;
          y += h + 3;
          return (
            <g key={l.name}>
              <rect
                x={30}
                y={currentY}
                width={350}
                height={h}
                rx={4}
                fill={l.color}
                fillOpacity={l.type === 'diel' || l.type === 'core' ? 0.22 : 0.24}
                stroke={l.color}
                strokeWidth={1.3}
              />
              <text x={44} y={cy} fill="var(--text)" fontSize={11.5} fontWeight={l.type === 'diel' || l.type === 'core' ? 400 : 600}>
                {l.name}
              </text>
              <text x={368} y={cy} textAnchor="end" fill="var(--muted)" fontSize={10.5} fontFamily="var(--font-mono)">
                {l.thick}
              </text>
            </g>
          );
        });
      })()}
      {/* Return path coupling note */}
      <path d="M 386 54 C 402 54, 402 98, 386 98" fill="none" stroke="var(--green)" strokeWidth={1.6} strokeDasharray="3 2" />
      <text x={392} y={79} fill="var(--green)" fontSize={10} fontWeight={600}>
        紧耦合
      </text>

      {/* Right: 6-layer */}
      <text x={650} y={24} textAnchor="middle" fill="var(--text)" fontSize={13.5} fontWeight={700}>
        6 层板高速推荐叠层（假八层 / 高密 BGA）
      </text>
      {layers6.map((l, idx) => {
        const y = 40 + idx * 36;
        return (
          <g key={l.name}>
            <rect
              x={470}
              y={y}
              width={360}
              height={28}
              rx={4}
              fill={l.color}
              fillOpacity={0.24}
              stroke={l.color}
              strokeWidth={1.3}
            />
            <text x={484} y={y + 18} fill="var(--text)" fontSize={11.5} fontWeight={600}>
              {l.name}
            </text>
            <text x={818} y={y + 18} textAnchor="end" fill="var(--muted)" fontSize={10.5} fontFamily="var(--font-mono)">
              {l.thick}
            </text>
          </g>
        );
      })}
      <rect x={470} y={256} width={360} height={22} rx={6} fill="var(--accent-soft)" stroke="var(--accent)" strokeWidth={1} />
      <text x={650} y={271} textAnchor="middle" fill="var(--accent)" fontSize={10.5} fontWeight={600}>
        要点：L3/L4 严格正交布线减少串扰；差分换层旁必放双回流 GND 过孔
      </text>
      <rect x={30} y={256} width={350} height={22} rx={6} fill="var(--green-soft)" stroke="var(--green)" strokeWidth={1} />
      <text x={205} y={271} textAnchor="middle" fill="var(--green)" fontSize={10.5} fontWeight={600}>
        要点：优先 L1 走高速线参考 L2 GND；20H 原则内缩 L3 电源层
      </text>
    </svg>
  );
}

function BuckLoopSvg() {
  return (
    <svg viewBox="0 0 860 250" role="img" aria-label="Buck DC-DC 热回路与 Kelvin 反馈图">
      <defs>
        <marker id="arrow-red" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--red)" />
        </marker>
        <marker id="arrow-green" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--green)" />
        </marker>
      </defs>

      {/* Hot Loop Zone */}
      <rect x={28} y={22} width={320} height={162} rx={12} fill="var(--red-soft)" stroke="var(--red)" strokeWidth={1.6} strokeDasharray="6 4" />
      <text x={44} y={42} fill="var(--red)" fontSize={12} fontWeight={700}>
        高频 di/dt 热回路（Hot Loop）— 面积必须最小！
      </text>

      {/* VIN + CIN */}
      <rect x={48} y={66} width={86} height={86} rx={8} fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.5} />
      <text x={91} y={96} textAnchor="middle" fill="var(--amber)" fontSize={12} fontWeight={700}>
        CIN 陶瓷电容
      </text>
      <text x={91} y={116} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        10µF + 0.1µF
      </text>
      <text x={91} y={134} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        紧贴 VIN/PGND
      </text>

      {/* Buck IC / LTM4657 */}
      <rect x={182} y={58} width={144} height={106} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.8} />
      <text x={254} y={82} textAnchor="middle" fill="var(--text)" fontSize={12.5} fontWeight={700}>
        Buck IC / LTM4657
      </text>
      <text x={254} y={102} textAnchor="middle" fill="var(--muted)" fontSize={10.5} fontFamily="var(--font-mono)">
        HS-FET + LS-FET
      </text>
      <text x={200} y={128} fill="var(--amber)" fontSize={10} fontFamily="var(--font-mono)">VIN</text>
      <text x={200} y={148} fill="var(--green)" fontSize={10} fontFamily="var(--font-mono)">PGND</text>
      <text x={294} y={108} fill="var(--red)" fontSize={10} fontFamily="var(--font-mono)">SW</text>
      <text x={294} y={148} fill="var(--green)" fontSize={10} fontFamily="var(--font-mono)">FB</text>

      {/* Connections in Hot Loop */}
      <line x1={134} y1={94} x2={182} y2={94} stroke="var(--red)" strokeWidth={2.2} markerEnd="url(#arrow-red)" />
      <line x1={182} y1={142} x2={134} y2={142} stroke="var(--red)" strokeWidth={2.2} markerEnd="url(#arrow-red)" />

      {/* SW -> Inductor -> COUT -> Load */}
      <rect x={392} y={76} width={116} height={54} rx={8} fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.6} />
      <text x={450} y={100} textAnchor="middle" fill="var(--amber)" fontSize={12} fontWeight={700}>
        功率电感 L1
      </text>
      <text x={450} y={118} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        SW 铜皮短而宽
      </text>
      <line x1={326} y1={103} x2={392} y2={103} stroke="var(--amber)" strokeWidth={2.4} />
      <text x={359} y={95} textAnchor="middle" fill="var(--red)" fontSize={10} fontWeight={700}>SW</text>

      <rect x={556} y={66} width={112} height={80} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />
      <text x={612} y={96} textAnchor="middle" fill="var(--accent)" fontSize={12} fontWeight={700}>
        COUT 输出电容
      </text>
      <text x={612} y={115} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        低 ESR 陶瓷 + 钽
      </text>
      <text x={612} y={132} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        先过电容再给负载
      </text>
      <line x1={508} y1={103} x2={556} y2={103} stroke="var(--accent)" strokeWidth={2.4} />

      <rect x={718} y={76} width={112} height={56} rx={8} fill="var(--panel)" stroke="var(--border-strong)" strokeWidth={1.5} />
      <text x={774} y={101} textAnchor="middle" fill="var(--text)" fontSize={12} fontWeight={700}>
        VOUT 负载
      </text>
      <text x={774} y={119} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        FPGA / MCU 核心
      </text>
      <line x1={668} y1={103} x2={718} y2={103} stroke="var(--accent)" strokeWidth={2.4} />

      {/* Quiet Kelvin Sense Feedback Path */}
      <path
        d="M 692 103 L 692 214 L 460 214 L 460 214 L 254 214 L 254 166"
        fill="none"
        stroke="var(--green)"
        strokeWidth={2}
        markerEnd="url(#arrow-green)"
      />
      <rect x={378} y={196} width={226} height={34} rx={8} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.4} />
      <text x={491} y={211} textAnchor="middle" fill="var(--green)" fontSize={11} fontWeight={700}>
        安静 Kelvin Sense 反馈线（远离 SW / 电感）
      </text>
      <text x={491} y={225} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>
        Rtop / Rbot 紧靠芯片 FB 与 AGND 引脚，单点接 PGND
      </text>
    </svg>
  );
}

function TbPgChainSvg() {
  return (
    <svg viewBox="0 0 860 265" role="img" aria-label="SI-V300 TB_PG 光耦联锁与 LED 排查图">
      <defs>
        <marker id="arrow-accent-2" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--accent)" />
        </marker>
      </defs>

      {/* Left: 9-opto TB_PG wired-OR */}
      <rect x={18} y={18} width={485} height={230} rx={12} fill="var(--panel)" stroke="var(--border-strong)" strokeWidth={1.4} />
      <text x={36} y={40} fill="var(--text)" fontSize={12.5} fontWeight={700}>
        SI-V300 TB_PG 9 路光耦并联线或（Wired-OR）联锁链
      </text>

      {/* Pull-up rail */}
      <line x1={76} y1={72} x2={468} y2={72} stroke="var(--accent)" strokeWidth={2.2} />
      <text x={40} y={76} fill="var(--accent)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
        TB_PG
      </text>
      <rect x={386} y={48} width={78} height={20} rx={4} fill="var(--accent-soft)" stroke="var(--accent)" />
      <text x={425} y={62} textAnchor="middle" fill="var(--accent)" fontSize={10} fontFamily="var(--font-mono)">
        上拉 3.3V
      </text>

      {/* Opto 1..3 */}
      {[
        { x: 96, title: 'CH1 (TLP4176G)', sub: '1-Form-B 常闭 NC', state: '失电闭合→拉低告警', col: 'var(--amber)' },
        { x: 226, title: 'CH2..8 电源轨', sub: 'LTM4657 PGOOD', state: '任一异常→拉低总轨', col: 'var(--accent)' },
        { x: 356, title: 'CH9 (TLP3215)', sub: '1-Form-A 常开 NO', state: '选型误混→逻辑反转', col: 'var(--red)' },
      ].map((c) => (
        <g key={c.title}>
          <line x1={c.x + 52} y1={72} x2={c.x + 52} y2={98} stroke={c.col} strokeWidth={1.8} />
          <rect x={c.x} y={98} width={108} height={92} rx={8} fill="var(--elevated)" stroke={c.col} strokeWidth={1.4} />
          <text x={c.x + 54} y={118} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontWeight={700}>
            {c.title}
          </text>
          <text x={c.x + 54} y={137} textAnchor="middle" fill={c.col} fontSize={10} fontFamily="var(--font-mono)">
            {c.sub}
          </text>
          <text x={c.x + 54} y={158} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>
            {c.state.slice(0, 9)}
          </text>
          <text x={c.x + 54} y={173} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>
            {c.state.slice(9)}
          </text>
          <line x1={c.x + 52} y1={190} x2={c.x + 52} y2={216} stroke="var(--green)" strokeWidth={1.8} />
        </g>
      ))}
      <line x1={76} y1={216} x2={468} y2={216} stroke="var(--green)" strokeWidth={2.2} />
      <text x={44} y={220} fill="var(--green)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
        GND
      </text>
      <text x={270} y={237} textAnchor="middle" fill="var(--muted)" fontSize={10}>
        先核对每路输入和设计状态。检查联锁须遵守设备流程，禁止带电拆改或旁路联锁。
      </text>

      {/* Right: CF3_LED & ESD 0.64V Debug */}
      <rect x={520} y={18} width={322} height={230} rx={12} fill="var(--panel)" stroke="var(--border-strong)" strokeWidth={1.4} />
      <text x={538} y={40} fill="var(--text)" fontSize={12.5} fontWeight={700}>
        CF3_LED 不亮，能从读数确定什么？
      </text>

      {/* LED Circuit */}
      <rect x={542} y={56} width={278} height={82} rx={8} fill="var(--elevated)" stroke="var(--green)" strokeWidth={1.3} />
      <text x={556} y={76} fill="var(--green)" fontSize={11} fontWeight={700}>
        先测 330 Ω 限流电阻两端
      </text>
      <text x={556} y={96} fill="var(--text)" fontSize={10.5} fontFamily="var(--font-mono)">
        3.30 V ─[330 Ω]─ 3.30 V (A) → LED → 0 V (K)
      </text>
      <text x={556} y={116} fill="var(--muted)" fontSize={10}>
        压降约 0 V，支路电流在测量分辨率内接近零。
      </text>
      <text x={556} y={131} fill="var(--amber)" fontSize={10} fontWeight={600}>
        查极性、开路与焊点，再检查阴极是否对地短路。
      </text>

      {/* ESD Bypass */}
      <rect x={542} y={150} width={278} height={84} rx={8} fill="var(--elevated)" stroke="var(--amber)" strokeWidth={1.3} />
      <text x={556} y={170} fill="var(--amber)" fontSize={11} fontWeight={700}>
        阴极为 0 V 不能证明 FPGA 配置成功
      </text>
      <text x={556} y={190} fill="var(--muted)" fontSize={10}>
        检查驱动输入、DONE、INIT_B 和上电时序。
      </text>
      <text x={556} y={206} fill="var(--muted)" fontSize={10}>
        断电放电后，在路测得 0.64 V 可能来自 ESD 旁路。
      </text>
      <text x={556} y={223} fill="var(--accent)" fontSize={10} fontWeight={600}>
        另核对 LED 极性及独立器件测量结果。
      </text>
    </svg>
  );
}

function ProjectL1Svg() {
  return (
    <svg viewBox="0 0 860 282" role="img" aria-label="CP2102N 单路隔离串口。TP1 经保险丝到 TP2 供电，TP1 经分压到 TP3 检测。副边 JP1 选择 VDD2 电压。">
      <path d="M544 10 V251" stroke="var(--amber)" strokeWidth={2} strokeDasharray="6 5" />
      <g fontSize={11} textAnchor="middle" fontWeight={600}>
        <text x={257} y={272} fill="var(--accent)">原边 · GND_USB</text>
        <text x={544} y={272} fill="var(--amber)">隔离带</text>
        <text x={731} y={272} fill="var(--green)">副边 · GND_ISO</text>
      </g>

      {/* TP1 feeds the divider before F1. TP2 powers the bridge and the isolated supply. */}
      <g stroke="var(--amber)" strokeWidth={2} fill="none">
        <path d="M116 51 H212 M262 51 H476 M287 51 V113 H312" />
        <path d="M148 51 V85 M148 117 V177 M148 209 V229 M148 148 H312" />
        <path d="M136 229 H160 M140 234 H156 M144 239 H152" />
      </g>
      <g fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.5}>
        <rect x={212} y={40} width={50} height={22} rx={3} />
        <rect x={140} y={85} width={16} height={32} />
        <rect x={140} y={177} width={16} height={32} />
      </g>
      <g fill="var(--amber)">
        <circle cx={148} cy={51} r={4} />
        <circle cx={287} cy={51} r={4} />
        <circle cx={148} cy={148} r={4} />
      </g>
      <g fill="var(--text)" fontSize={11.5}>
        <text x={148} y={22} textAnchor="middle" fontWeight={700}>TP1 · 5.00 V</text>
        <text x={148} y={38} textAnchor="middle">VBUS_RAW</text>
        <text x={237} y={55} textAnchor="middle">F1</text>
        <text x={287} y={34} fontWeight={700}>TP2 · 5V_USB</text>
        <text x={169} y={105}>22.1 kΩ</text>
        <text x={169} y={197}>47.5 kΩ</text>
        <text x={170} y={138} fontWeight={700}>TP3 · 3.41 V</text>
      </g>

      {/* USB data, primary UART, isolated UART. */}
      <path d="M65 219 V248 H381 V227 M446 165 H476 M446 199 H476 M612 165 H658 M612 199 H658"
        fill="none" stroke="var(--accent)" strokeWidth={2} />
      <rect x={14} y={30} width={102} height={189} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />
      <g textAnchor="middle" fill="var(--text)" fontSize={11}>
        <text x={65} y={55} fill="var(--amber)">VBUS</text>
        <text x={65} y={88} fontSize={13} fontWeight={700}>USB-C</text>
        <text x={65} y={115}>CC1、CC2</text>
        <text x={65} y={134}>各 5.1 kΩ 下拉</text>
        <text x={65} y={184}>D+ / D−</text>
        <text x={65} y={203} fill="var(--accent)">ESD 保护</text>
      </g>
      <rect x={312} y={82} width={134} height={145} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />
      <g fill="var(--text)" fontSize={11.5}>
        <text x={379} y={99} fontWeight={700} textAnchor="middle">CP2102N</text>
        <text x={320} y={118} fill="var(--amber)">VREGIN 供电</text>
        <text x={320} y={152} fill="var(--amber)">VBUS 检测</text>
        <text x={435} y={169} textAnchor="end">TXD →</text>
        <text x={435} y={203} textAnchor="end">RXD ←</text>
        <text x={322} y={219} fill="var(--accent)">D+ / D−</text>
      </g>

      {/* Both isolation components straddle the fence. The selector remains on the secondary. */}
      <path d="M612 51 H658 M749 98 V115 H587 V130" stroke="var(--green)" strokeWidth={2} fill="none" />
      <g fill="var(--panel)" strokeWidth={1.5}>
        <rect x={476} y={24} width={136} height={54} rx={8} stroke="var(--amber)" />
        <rect x={476} y={130} width={136} height={97} rx={8} stroke="var(--amber)" />
        <rect x={658} y={12} width={184} height={86} rx={8} stroke="var(--green)" />
        <rect x={658} y={130} width={184} height={97} rx={8} stroke="var(--green)" />
      </g>
      <g textAnchor="middle" fontSize={11.5} fill="var(--text)">
        <text x={544} y={46} fill="var(--amber)" fontWeight={700}>B0505S</text>
        <text x={544} y={64}>隔离电源</text>
        <text x={544} y={148} fill="var(--amber)" fontWeight={700}>ADuM1201</text>
        <text x={544} y={169}>VIB → VOB</text>
        <text x={544} y={203}>VOA ← VIA</text>
        <text x={750} y={33} fill="var(--green)" fontWeight={700}>JP1 · 副边电平</text>
        <text x={750} y={52}>5V_ISO 或稳压后 3V3_ISO</text>
        <text x={750} y={70}>中脚 VCC_IO → VDD2</text>
        <text x={750} y={87} fill="var(--green)">默认 3.3 V</text>
        <text x={750} y={149} fill="var(--green)" fontWeight={700}>单路 TTL 串口</text>
        <text x={750} y={169}>TXD_ISO → TXD</text>
        <text x={750} y={203}>RXD_ISO ← RXD</text>
        <text x={750} y={219} fill="var(--muted)">回环时短接 TXD 和 RXD</text>
      </g>
    </svg>
  );
}

function ProjectL2Svg() {
  return (
    <svg viewBox="0 0 860 230" role="img" aria-label="Level 2 STM32 RMII 以太网与隔离 RS485 框图">
      {/* Power */}
      <rect x={20} y={24} width={170} height={82} rx={8} fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.6} />
      <text x={105} y={48} textAnchor="middle" fill="var(--amber)" fontSize={12} fontWeight={700}>受控 24 V 台架供电</text>
      <text x={105} y={68} textAnchor="middle" fill="var(--muted)" fontSize={10}>先核输入峰值与保护裕量</text>
      <text x={105} y={88} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontFamily="var(--font-mono)">24 V → 5 V → 3.3 V</text>

      {/* Debug / Clock */}
      <rect x={20} y={126} width={170} height={78} rx={8} fill="var(--panel)" stroke="var(--border-strong)" strokeWidth={1.4} />
      <text x={105} y={150} textAnchor="middle" fill="var(--text)" fontSize={11.5} fontWeight={700}>晶振 / SWD / 复位</text>
      <text x={105} y={170} textAnchor="middle" fill="var(--muted)" fontSize={10}>8MHz + 25MHz 包地走线</text>
      <text x={105} y={188} textAnchor="middle" fill="var(--muted)" fontSize={10}>4Pin SWD 调试排针</text>

      {/* MCU */}
      <rect x={244} y={46} width={200} height={138} rx={10} fill="var(--panel)" stroke="var(--accent)" strokeWidth={2} />
      <text x={344} y={76} textAnchor="middle" fill="var(--accent)" fontSize={13.5} fontWeight={700}>STM32F407VGT6</text>
      <text x={344} y={98} textAnchor="middle" fill="var(--muted)" fontSize={10.5} fontFamily="var(--font-mono)">LQFP100 / 168MHz</text>
      <text x={344} y={122} textAnchor="middle" fill="var(--text)" fontSize={10.5}>4 层 TOP-GND-PWR-BOT</text>
      <text x={344} y={144} textAnchor="middle" fill="var(--muted)" fontSize={10}>MAC RMII + USART + CAN</text>
      <text x={344} y={164} textAnchor="middle" fill="var(--green)" fontSize={10}>每组 VDD 紧贴 0.1µF 去耦</text>

      {/* RMII Ethernet */}
      <rect x={502} y={24} width={160} height={82} rx={8} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.6} />
      <text x={582} y={48} textAnchor="middle" fill="var(--green)" fontSize={12} fontWeight={700}>LAN8720A PHY</text>
      <text x={582} y={68} textAnchor="middle" fill="var(--muted)" fontSize={10}>50MHz RMII 等长 ±50mil</text>
      <text x={582} y={88} textAnchor="middle" fill="var(--muted)" fontSize={10}>TX/RX 100Ω 差分对</text>

      <rect x={696} y={24} width={144} height={82} rx={8} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.6} />
      <text x={768} y={48} textAnchor="middle" fill="var(--text)" fontSize={12} fontWeight={700}>HR911105A RJ45</text>
      <text x={768} y={68} textAnchor="middle" fill="var(--amber)" fontSize={10} fontWeight={600}>网变下方全层挖空</text>
      <text x={768} y={88} textAnchor="middle" fill="var(--muted)" fontSize={10}>Bob-Smith 75Ω + 2kV</text>

      {/* Isolated RS485 */}
      <rect x={502} y={126} width={160} height={78} rx={8} fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.6} />
      <text x={582} y={150} textAnchor="middle" fill="var(--amber)" fontSize={12} fontWeight={700}>ADM2483 / ISO3082</text>
      <text x={582} y={170} textAnchor="middle" fill="var(--muted)" fontSize={10}>磁耦隔离 RS485 收发</text>
      <text x={582} y={188} textAnchor="middle" fill="var(--muted)" fontSize={10}>120Ω 终端电阻跳线</text>

      <rect x={696} y={126} width={144} height={78} rx={8} fill="var(--panel)" stroke="var(--red)" strokeWidth={1.5} />
      <text x={768} y={150} textAnchor="middle" fill="var(--red)" fontSize={12} fontWeight={700}>三级防雷浪涌</text>
      <text x={768} y={170} textAnchor="middle" fill="var(--muted)" fontSize={10}>GDT → PTC → SM712</text>
      <text x={768} y={188} textAnchor="middle" fill="var(--muted)" fontSize={8.8}>GDT→PGND / TVS→GND_485</text>

      {/* Connections */}
      <line x1={190} y1={65} x2={244} y2={88} stroke="var(--amber)" strokeWidth={1.8} />
      <line x1={190} y1={165} x2={244} y2={145} stroke="var(--muted)" strokeWidth={1.6} />
      <line x1={444} y1={85} x2={502} y2={65} stroke="var(--green)" strokeWidth={1.8} />
      <line x1={662} y1={65} x2={696} y2={65} stroke="var(--green)" strokeWidth={1.8} />
      <line x1={444} y1={145} x2={502} y2={165} stroke="var(--amber)" strokeWidth={1.8} />
      <line x1={662} y1={165} x2={696} y2={165} stroke="var(--red)" strokeWidth={1.8} />
    </svg>
  );
}

function ProjectL3Svg() {
  return (
    <svg viewBox="0 0 860 245" role="img" aria-label="Level 3 6层 Artix-7 FPGA SI-V300 架构框图">
      {/* Power Tree */}
      <rect x={18} y={12} width={228} height={111} rx={8} fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.6} />
      <g textAnchor="middle" fontSize={11} fill="var(--text)">
        <text x={132} y={31} fill="var(--amber)" fontWeight={700}>24V_BUS 分两路 · 教学假设</text>
        <text x={132} y={53}>前级 → 12V_BUS → LTM4657</text>
        <text x={132} y={70} fill="var(--accent)">VOSNS± 取样于 FPGA 负载端</text>
        <text x={132} y={91}>24V_BUS → LTM4656 → 31 V</text>
        <text x={132} y={108} fill="var(--green)">VFB 外接设定电阻到地</text>
      </g>

      {/* TB_PG Interlock */}
      <rect x={18} y={136} width={196} height={88} rx={8} fill="var(--panel)" stroke="var(--red)" strokeWidth={1.5} />
      <text x={116} y={160} textAnchor="middle" fill="var(--red)" fontSize={12} fontWeight={700}>TB_PG 9 路光耦联锁</text>
      <text x={116} y={180} textAnchor="middle" fill="var(--muted)" fontSize={10}>TLP4176G(NC) / TLP3215(NO)</text>
      <text x={116} y={200} textAnchor="middle" fill="var(--muted)" fontSize={10}>任一电源异常即触发保护停机</text>

      {/* Core FPGA */}
      <rect x={274} y={36} width={236} height={174} rx={10} fill="var(--panel)" stroke="var(--accent)" strokeWidth={2} />
      <text x={392} y={66} textAnchor="middle" fill="var(--accent)" fontSize={14} fontWeight={700}>Artix-7 FPGA</text>
      <text x={392} y={88} textAnchor="middle" fill="var(--text)" fontSize={11} fontFamily="var(--font-mono)">XC7A35T-2FGG484</text>
      <text x={392} y={114} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>6 层板 / 1.0mm BGA 十字通道扇出</text>
      <text x={392} y={136} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>NSMD 焊盘 + Region 4/4mil 规则</text>
      <text x={392} y={158} textAnchor="middle" fill="var(--green)" fontSize={10.5}>MT25QL256 QSPI Flash + JTAG 链</text>
      <text x={392} y={182} textAnchor="middle" fill="var(--amber)" fontSize={10}>核对各 Bank 的供电与去耦</text>

      {/* High-speed Clock */}
      <rect x={574} y={20} width={264} height={94} rx={8} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.6} />
      <text x={706} y={44} textAnchor="middle" fill="var(--green)" fontSize={12} fontWeight={700}>CDCDB800 PCIe 时钟扇出 & 高速总线</text>
      <text x={706} y={66} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontFamily="var(--font-mono)">100MHz HCSL 100Ω Diff (±5mil)</text>
      <text x={706} y={86} textAnchor="middle" fill="var(--muted)" fontSize={10}>背板高速连接器 + 紧邻回流过孔</text>
      <text x={706} y={102} textAnchor="middle" fill="var(--muted)" fontSize={10}>SI 串扰隔离 ≥ 3W 间距约束</text>

      {/* Switch Matrix & Bench IO */}
      <rect x={574} y={130} width={264} height={94} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.6} />
      <text x={706} y={154} textAnchor="middle" fill="var(--accent)" fontSize={12} fontWeight={700}>测试矩阵与状态诊断接口</text>
      <text x={706} y={176} textAnchor="middle" fill="var(--text)" fontSize={10.5} fontFamily="var(--font-mono)">ADG1409 模拟开关 + ULN2803 驱动</text>
      <text x={706} y={196} textAnchor="middle" fill="var(--muted)" fontSize={10}>板载测试点 TP + CF3_LED 状态灯阵</text>
      <text x={706} y={212} textAnchor="middle" fill="var(--muted)" fontSize={10}>完整上电核验 / 示波器接地弹簧测点</text>

      {/* Connecting Lines */}
      <line x1={246} y1={61} x2={274} y2={61} stroke="var(--amber)" strokeWidth={2} />
      <line x1={214} y1={180} x2={274} y2={166} stroke="var(--red)" strokeWidth={2} />
      <line x1={510} y1={92} x2={574} y2={67} stroke="var(--green)" strokeWidth={2} />
      <line x1={510} y1={166} x2={574} y2={176} stroke="var(--accent)" strokeWidth={2} />
    </svg>
  );
}

export const EngineeringDiagram: React.FC<EngineeringDiagramProps> = ({ diagramId }) => {
  const meta = DIAGRAM_META[diagramId];

  const renderSvg = () => {
    switch (diagramId) {
      case 'rc-decouple':
        return <RcDecoupleSvg />;
      case 'mosfet-switch':
        return <MosfetSwitchSvg />;
      case 'ldo-vs-buck':
        return <LdoVsBuckSvg />;
      case 'mcu-min-sys':
        return <McuMinSysSvg />;
      case 'proj-l0':
        return <ProjectL0Svg />;
      case 'cadence-flow':
        return <CadenceFlowSvg />;
      case 'stackup-4-6':
        return <Stackup46Svg />;
      case 'buck-loop':
        return <BuckLoopSvg />;
      case 'tb-pg-chain':
        return <TbPgChainSvg />;
      case 'proj-l1':
        return <ProjectL1Svg />;
      case 'proj-l2':
        return <ProjectL2Svg />;
      case 'proj-l3':
        return <ProjectL3Svg />;
    }
  };

  return (
    <div className="diagram-box stack-sm">
      <div className="flex-between flex-wrap">
        <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--text)' }}>{meta.title}</span>
        <span className="badge badge-accent">矢量工程图解</span>
      </div>
      {renderSvg()}
      <p style={{ fontSize: '12px', color: 'var(--muted)', textAlign: 'center' }}>{meta.caption}</p>
    </div>
  );
};

interface ImpedanceSectionDiagramProps {
  topology: 'microstrip' | 'stripline';
  er: number;
  hMil: number;
  wMil: number;
  tMil: number;
  sMil: number;
}

export const ImpedanceSectionDiagram: React.FC<ImpedanceSectionDiagramProps> = ({
  topology,
  er,
  hMil,
  wMil,
  tMil,
  sMil,
}) => {
  const safeVal = (v: number) => (Number.isFinite(v) && v > 0 ? v.toFixed(1) : '--');

  if (topology === 'microstrip') {
    return (
      <div className="diagram-box stack-sm">
        <div className="flex-between">
          <span style={{ fontSize: '12.5px', fontWeight: 600 }}>外层微带线（Microstrip）横截面示意</span>
          <span className="badge badge-accent mono">Er = {safeVal(er)}</span>
        </div>
        <svg viewBox="0 0 560 190" role="img" aria-label="微带线阻抗横截面图">
          {/* Solder Mask / Air */}
          <text x={280} y={20} textAnchor="middle" fill="var(--muted)" fontSize={11}>
            空气 / 绿油阻焊层（Soldermask）
          </text>

          {/* Differential Pair Traces */}
          <rect x={148} y={54} width={96} height={22} rx={3} fill="var(--amber)" fillOpacity={0.85} stroke="var(--amber)" strokeWidth={1.5} />
          <text x={196} y={69} textAnchor="middle" fill="#06131f" fontSize={11} fontWeight={700} fontFamily="var(--font-mono)">
            W = {safeVal(wMil)} mil
          </text>

          <rect x={316} y={54} width={96} height={22} rx={3} fill="var(--amber)" fillOpacity={0.85} stroke="var(--amber)" strokeWidth={1.5} />
          <text x={364} y={69} textAnchor="middle" fill="#06131f" fontSize={11} fontWeight={700} fontFamily="var(--font-mono)">
            W = {safeVal(wMil)} mil
          </text>

          {/* Spacing S */}
          <line x1={244} y1={42} x2={316} y2={42} stroke="var(--accent)" strokeWidth={1.5} />
          <line x1={244} y1={36} x2={244} y2={48} stroke="var(--accent)" strokeWidth={1.5} />
          <line x1={316} y1={36} x2={316} y2={48} stroke="var(--accent)" strokeWidth={1.5} />
          <text x={280} y={36} textAnchor="middle" fill="var(--accent)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            S = {safeVal(sMil)} mil
          </text>

          {/* Copper thickness T */}
          <line x1={426} y1={54} x2={426} y2={76} stroke="var(--red)" strokeWidth={1.5} />
          <text x={436} y={69} fill="var(--red)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={600}>
            T = {safeVal(tMil)} mil
          </text>

          {/* Dielectric substrate */}
          <rect x={44} y={76} width={472} height={66} rx={4} fill="var(--accent-soft)" stroke="var(--border-strong)" strokeWidth={1.4} />
          <text x={280} y={113} textAnchor="middle" fill="var(--text)" fontSize={12} fontWeight={600}>
            FR-4 / 高速介质层（Er = {safeVal(er)}）
          </text>

          {/* Height H dimension */}
          <line x1={82} y1={76} x2={82} y2={142} stroke="var(--green)" strokeWidth={1.8} />
          <line x1={74} y1={76} x2={90} y2={76} stroke="var(--green)" strokeWidth={1.5} />
          <line x1={74} y1={142} x2={90} y2={142} stroke="var(--green)" strokeWidth={1.5} />
          <text x={94} y={113} fill="var(--green)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>
            H = {safeVal(hMil)} mil
          </text>

          {/* Reference GND Plane */}
          <rect x={44} y={142} width={472} height={28} rx={4} fill="var(--green)" fillOpacity={0.28} stroke="var(--green)" strokeWidth={1.5} />
          <text x={280} y={160} textAnchor="middle" fill="var(--green)" fontSize={11.5} fontWeight={700}>
            完整参考地平面（GND Reference Plane）
          </text>
        </svg>
      </div>
    );
  }

  return (
    <div className="diagram-box stack-sm">
      <div className="flex-between">
        <span style={{ fontSize: '12.5px', fontWeight: 600 }}>内层对称带状线（Stripline）横截面示意</span>
        <span className="badge badge-accent mono">Er = {safeVal(er)}</span>
      </div>
      <svg viewBox="0 0 560 205" role="img" aria-label="带状线阻抗横截面图">
        {/* Top Reference Plane */}
        <rect x={44} y={16} width={472} height={26} rx={4} fill="var(--green)" fillOpacity={0.28} stroke="var(--green)" strokeWidth={1.5} />
        <text x={280} y={33} textAnchor="middle" fill="var(--green)" fontSize={11.5} fontWeight={700}>
          上参考平面（Upper Reference Plane）
        </text>

        {/* Dielectric Sandwich */}
        <rect x={44} y={42} width={472} height={116} rx={4} fill="var(--accent-soft)" stroke="var(--border-strong)" strokeWidth={1.4} />

        {/* Total H dimension */}
        <line x1={72} y1={42} x2={72} y2={158} stroke="var(--green)" strokeWidth={1.8} />
        <line x1={64} y1={42} x2={80} y2={42} stroke="var(--green)" strokeWidth={1.5} />
        <line x1={64} y1={158} x2={80} y2={158} stroke="var(--green)" strokeWidth={1.5} />
        <text x={82} y={104} fill="var(--green)" fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>
          总 H={safeVal(hMil)}
        </text>

        {/* Inner Differential Traces */}
        <rect x={162} y={89} width={92} height={22} rx={3} fill="var(--amber)" fillOpacity={0.85} stroke="var(--amber)" strokeWidth={1.5} />
        <text x={208} y={104} textAnchor="middle" fill="#06131f" fontSize={10.5} fontWeight={700} fontFamily="var(--font-mono)">
          W={safeVal(wMil)}
        </text>

        <rect x={316} y={89} width={92} height={22} rx={3} fill="var(--amber)" fillOpacity={0.85} stroke="var(--amber)" strokeWidth={1.5} />
        <text x={362} y={104} textAnchor="middle" fill="#06131f" fontSize={10.5} fontWeight={700} fontFamily="var(--font-mono)">
          W={safeVal(wMil)}
        </text>

        {/* Spacing S */}
        <line x1={254} y1={77} x2={316} y2={77} stroke="var(--accent)" strokeWidth={1.5} />
        <text x={285} y={71} textAnchor="middle" fill="var(--accent)" fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>
          S = {safeVal(sMil)} mil
        </text>

        {/* Thickness T */}
        <line x1={422} y1={89} x2={422} y2={111} stroke="var(--red)" strokeWidth={1.5} />
        <text x={432} y={104} fill="var(--red)" fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={600}>
          T={safeVal(tMil)}
        </text>

        <text x={285} y={142} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>
          上下介质包覆（Er = {safeVal(er)}，抗 EMI 能力显著优于表层微带线）
        </text>

        {/* Bottom Reference Plane */}
        <rect x={44} y={158} width={472} height={26} rx={4} fill="var(--green)" fillOpacity={0.28} stroke="var(--green)" strokeWidth={1.5} />
        <text x={280} y={175} textAnchor="middle" fill="var(--green)" fontSize={11.5} fontWeight={700}>
          下参考平面（Lower Reference Plane）
        </text>
      </svg>
    </div>
  );
};
