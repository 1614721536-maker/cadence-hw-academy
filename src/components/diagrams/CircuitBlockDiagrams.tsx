import React from 'react';
import type { CircuitBlockId } from '../../types';

interface CircuitBlockDiagramProps {
  blockId: CircuitBlockId;
}

export const CircuitBlockDiagram: React.FC<CircuitBlockDiagramProps> = ({ blockId }) => {
  const renderSvg = () => {
    switch (blockId) {
      case 'pmos-reverse':
        return (
          <svg viewBox="0 0 640 185" role="img" aria-label="PMOS 防反接电路原理图">
            <text x={32} y={66} fill="var(--amber)" fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>VIN+</text>
            <line x1={74} y1={62} x2={220} y2={62} stroke="var(--amber)" strokeWidth={2.2} />
            {/* PMOS box (D on left, S on right! Important for body diode direction!) */}
            <rect x={220} y={36} width={160} height={54} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.8} />
            <text x={300} y={58} textAnchor="middle" fill="var(--accent)" fontSize={12} fontWeight={700}>PMOS (AO3401/SI2301)</text>
            <text x={300} y={76} textAnchor="middle" fill="var(--muted)" fontSize={10} fontFamily="var(--font-mono)">D(左进) ─▶|─ S(右出)</text>
            <line x1={380} y1={62} x2={560} y2={62} stroke="var(--green)" strokeWidth={2.2} />
            <text x={568} y={66} fill="var(--green)" fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>VOUT+</text>
            {/* Gate + Zener + Resistor */}
            <line x1={300} y1={90} x2={300} y2={152} stroke="var(--text)" strokeWidth={1.8} />
            <rect x={274} y={108} width={52} height={24} rx={4} fill="var(--elevated)" stroke="var(--amber)" />
            <text x={300} y={124} textAnchor="middle" fill="var(--amber)" fontSize={10} fontFamily="var(--font-mono)">R 10k</text>
            <line x1={300} y1={100} x2={418} y2={100} stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="4 2" />
            <line x1={418} y1={100} x2={418} y2={62} stroke="var(--accent)" strokeWidth={1.5} strokeDasharray="4 2" />
            <text x={490} y={104} fill="var(--muted)" fontSize={10}>10V 稳压管保护 Vgs</text>
            <text x={490} y={120} fill="var(--muted)" fontSize={10}>(高压输入时必备)</text>
            <line x1={32} y1={152} x2={590} y2={152} stroke="var(--green)" strokeWidth={2.2} />
            <text x={32} y={170} fill="var(--green)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>GND</text>
            <text x={320} y={174} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>
              正接时体二极管先导通使 Vgs &lt; 0，PMOS 彻底导通压降仅几十 mV；反接时彻底关断！
            </text>
          </svg>
        );

      case 'ldo-basic':
        return (
          <svg viewBox="0 0 640 185" role="img" aria-label="LDO 线性稳压电路原理图">
            <text x={24} y={66} fill="var(--amber)" fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>5V_IN</text>
            <line x1={74} y1={62} x2={244} y2={62} stroke="var(--amber)" strokeWidth={2.2} />
            {/* CIN */}
            <line x1={134} y1={62} x2={134} y2={100} stroke="var(--text)" strokeWidth={1.6} />
            <line x1={120} y1={100} x2={148} y2={100} stroke="var(--accent)" strokeWidth={2.4} />
            <line x1={120} y1={112} x2={148} y2={112} stroke="var(--accent)" strokeWidth={2.4} />
            <line x1={134} y1={112} x2={134} y2={150} stroke="var(--text)" strokeWidth={1.6} />
            <text x={176} y={104} fill="var(--text)" fontSize={10} fontFamily="var(--font-mono)">10µF+0.1µF</text>
            {/* LDO IC */}
            <rect x={244} y={38} width={150} height={64} rx={8} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.8} />
            <text x={319} y={64} textAnchor="middle" fill="var(--green)" fontSize={12} fontWeight={700}>AMS1117-3.3</text>
            <text x={319} y={84} textAnchor="middle" fill="var(--muted)" fontSize={10} fontFamily="var(--font-mono)">3:IN  2/Tab:OUT  1:GND</text>
            <line x1={319} y1={102} x2={319} y2={150} stroke="var(--green)" strokeWidth={1.8} />
            {/* OUT + COUT */}
            <line x1={394} y1={62} x2={560} y2={62} stroke="var(--accent)" strokeWidth={2.2} />
            <text x={566} y={66} fill="var(--accent)" fontSize={12} fontFamily="var(--font-mono)" fontWeight={700}>3V3</text>
            <line x1={470} y1={62} x2={470} y2={100} stroke="var(--text)" strokeWidth={1.6} />
            <line x1={456} y1={100} x2={484} y2={100} stroke="var(--green)" strokeWidth={2.4} />
            <line x1={456} y1={112} x2={484} y2={112} stroke="var(--green)" strokeWidth={2.4} />
            <line x1={470} y1={112} x2={470} y2={150} stroke="var(--text)" strokeWidth={1.6} />
            <text x={524} y={104} fill="var(--text)" fontSize={10} fontFamily="var(--font-mono)">22µF+0.1µF</text>
            <line x1={24} y1={150} x2={604} y2={150} stroke="var(--green)" strokeWidth={2.2} />
            <text x={320} y={172} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>
              注意：AMS1117 顶部大焊盘(Tab)是 VOUT 不是 GND！输出端务必留 22µF 防自激振荡
            </text>
          </svg>
        );

      case 'buck-basic':
        return (
          <svg viewBox="0 0 640 190" role="img" aria-label="同步 Buck 降压典型电路原理图">
            <text x={18} y={64} fill="var(--amber)" fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>12V</text>
            <line x1={52} y1={60} x2={156} y2={60} stroke="var(--amber)" strokeWidth={2.2} />
            <text x={100} y={96} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>CIN 10µF×2</text>
            <rect x={156} y={34} width={128} height={82} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.8} />
            <text x={220} y={58} textAnchor="middle" fill="var(--accent)" fontSize={12} fontWeight={700}>同步 Buck IC</text>
            <text x={174} y={80} fill="var(--amber)" fontSize={9.5} fontFamily="var(--font-mono)">VIN/EN</text>
            <text x={268} y={64} textAnchor="end" fill="var(--red)" fontSize={9.5} fontFamily="var(--font-mono)">SW</text>
            <text x={268} y={84} textAnchor="end" fill="var(--amber)" fontSize={9.5} fontFamily="var(--font-mono)">BST</text>
            <text x={268} y={104} textAnchor="end" fill="var(--green)" fontSize={9.5} fontFamily="var(--font-mono)">FB</text>
            {/* BST Cap */}
            <path d="M 284 80 L 310 80 L 310 60" fill="none" stroke="var(--amber)" strokeWidth={1.5} />
            <text x={316} y={92} fill="var(--amber)" fontSize={9}>0.1µF BST</text>
            {/* Inductor */}
            <line x1={284} y1={60} x2={348} y2={60} stroke="var(--red)" strokeWidth={2.2} />
            <rect x={348} y={44} width={86} height={32} rx={6} fill="var(--elevated)" stroke="var(--amber)" strokeWidth={1.6} />
            <text x={391} y={64} textAnchor="middle" fill="var(--amber)" fontSize={10.5} fontWeight={700}>L 4.7~10µH</text>
            <line x1={434} y1={60} x2={576} y2={60} stroke="var(--accent)" strokeWidth={2.2} />
            <text x={582} y={64} fill="var(--accent)" fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>3.3V</text>
            <text x={496} y={92} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>COUT 22µF×2</text>
            {/* FB Divider */}
            <path d="M 538 60 L 538 140 L 284 140 L 284 102" fill="none" stroke="var(--green)" strokeWidth={1.8} />
            <rect x={442} y={128} width={80} height={24} rx={4} fill="var(--elevated)" stroke="var(--green)" />
            <text x={482} y={144} textAnchor="middle" fill="var(--green)" fontSize={9.5} fontFamily="var(--font-mono)">Rtop / Rbot</text>
            <text x={320} y={176} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>
              输出电压公式：Vout = Vref × (1 + Rtop/Rbot)；点“去计算器”可直接配 1% E96 电阻
            </text>
          </svg>
        );

      case 'nmos-lowside':
        return (
          <svg viewBox="0 0 640 185" role="img" aria-label="NMOS 低边开关驱动原理图">
            <text x={378} y={32} textAnchor="middle" fill="var(--amber)" fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>+5V / +12V / +24V</text>
            <rect x={320} y={40} width={116} height={36} rx={6} fill="var(--amber-soft)" stroke="var(--amber)" strokeWidth={1.5} />
            <text x={378} y={62} textAnchor="middle" fill="var(--text)" fontSize={11} fontWeight={700}>LED / 继电器线圈</text>
            {/* Freewheeling diode */}
            <rect x={464} y={40} width={132} height={36} rx={6} fill="var(--elevated)" stroke="var(--red)" strokeWidth={1.3} strokeDasharray="4 2" />
            <text x={530} y={62} textAnchor="middle" fill="var(--red)" fontSize={10}>感性负载必并续流二极管</text>
            <line x1={436} y1={58} x2={464} y2={58} stroke="var(--red)" strokeWidth={1.4} strokeDasharray="3 2" />
            <line x1={378} y1={76} x2={378} y2={98} stroke="var(--text)" strokeWidth={2} />
            <rect x={320} y={98} width={116} height={44} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.8} />
            <text x={378} y={118} textAnchor="middle" fill="var(--accent)" fontSize={11.5} fontWeight={700}>NMOS AO3400</text>
            <text x={378} y={134} textAnchor="middle" fill="var(--muted)" fontSize={9.5} fontFamily="var(--font-mono)">D(上) / G(左) / S(下)</text>
            <line x1={378} y1={142} x2={378} y2={166} stroke="var(--green)" strokeWidth={2} />
            <text x={402} y={164} fill="var(--green)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>GND</text>
            {/* MCU Gate */}
            <rect x={36} y={102} width={104} height={36} rx={6} fill="var(--elevated)" stroke="var(--border-strong)" />
            <text x={88} y={124} textAnchor="middle" fill="var(--text)" fontSize={11} fontWeight={700}>MCU GPIO</text>
            <line x1={140} y1={120} x2={320} y2={120} stroke="var(--accent)" strokeWidth={1.8} />
            <rect x={170} y={108} width={54} height={24} rx={4} fill="var(--panel)" stroke="var(--accent)" />
            <text x={197} y={124} textAnchor="middle" fill="var(--accent)" fontSize={10} fontFamily="var(--font-mono)">100Ω</text>
            <line x1={258} y1={120} x2={258} y2={166} stroke="var(--muted)" strokeWidth={1.6} />
            <text x={258} y={178} textAnchor="middle" fill="var(--muted)" fontSize={10}>10kΩ 下拉到 GND（上电默认关断）</text>
          </svg>
        );

      case 'key-rc-debounce':
        return (
          <svg viewBox="0 0 640 185" role="img" aria-label="按键上拉与 RC 硬件消抖原理图">
            <text x={160} y={32} textAnchor="middle" fill="var(--amber)" fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>3.3V</text>
            <line x1={160} y1={38} x2={160} y2={54} stroke="var(--amber)" strokeWidth={2} />
            <rect x={144} y={54} width={32} height={38} rx={4} fill="var(--panel)" stroke="var(--accent)" />
            <text x={208} y={76} fill="var(--accent)" fontSize={10} fontFamily="var(--font-mono)">R1 10kΩ</text>
            <line x1={160} y1={92} x2={160} y2={114} stroke="var(--text)" strokeWidth={2} />
            {/* Switch */}
            <line x1={160} y1={114} x2={144} y2={138} stroke="var(--amber)" strokeWidth={2.2} />
            <line x1={160} y1={138} x2={160} y2={156} stroke="var(--green)" strokeWidth={2} />
            <text x={110} y={132} textAnchor="end" fill="var(--amber)" fontSize={10.5} fontWeight={700}>按键 SW1</text>
            {/* RC filter to MCU */}
            <circle cx={160} cy={104} r={3.5} fill="var(--accent)" />
            <line x1={160} y1={104} x2={458} y2={104} stroke="var(--accent)" strokeWidth={2} />
            <rect x={250} y={92} width={64} height={24} rx={4} fill="var(--panel)" stroke="var(--green)" />
            <text x={282} y={108} textAnchor="middle" fill="var(--green)" fontSize={10} fontFamily="var(--font-mono)">R2 1kΩ</text>
            {/* Cap */}
            <line x1={374} y1={104} x2={374} y2={126} stroke="var(--text)" strokeWidth={1.6} />
            <line x1={360} y1={126} x2={388} y2={126} stroke="var(--accent)" strokeWidth={2.4} />
            <line x1={360} y1={136} x2={388} y2={136} stroke="var(--accent)" strokeWidth={2.4} />
            <line x1={374} y1={136} x2={374} y2={156} stroke="var(--text)" strokeWidth={1.6} />
            <text x={412} y={134} fill="var(--accent)" fontSize={10} fontFamily="var(--font-mono)">C1 0.1µF</text>
            <rect x={458} y={84} width={144} height={42} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.6} />
            <text x={530} y={109} textAnchor="middle" fill="var(--text)" fontSize={11.5} fontWeight={700}>MCU GPIO_IN</text>
            <line x1={80} y1={156} x2={560} y2={156} stroke="var(--green)" strokeWidth={2} />
            <text x={320} y={175} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>
              时间常数 τ ≈ R1×C1 = 1ms（硬件滤除机械触点抖动，R2 同时保护电容放电不拉伤按键触点）
            </text>
          </svg>
        );

      case 'i2c-pullup':
        return (
          <svg viewBox="0 0 640 185" role="img" aria-label="I2C 开漏总线与上拉电阻原理图">
            <text x={320} y={28} textAnchor="middle" fill="var(--amber)" fontSize={11.5} fontFamily="var(--font-mono)" fontWeight={700}>3.3V 公共逻辑电源</text>
            <line x1={230} y1={36} x2={410} y2={36} stroke="var(--amber)" strokeWidth={2} />
            {/* Pull-ups */}
            <rect x={246} y={46} width={52} height={24} rx={4} fill="var(--panel)" stroke="var(--amber)" />
            <text x={272} y={62} textAnchor="middle" fill="var(--amber)" fontSize={10} fontFamily="var(--font-mono)">4.7kΩ</text>
            <line x1={272} y1={36} x2={272} y2={46} stroke="var(--amber)" strokeWidth={1.6} />
            <line x1={272} y1={70} x2={272} y2={98} stroke="var(--accent)" strokeWidth={1.6} />

            <rect x={342} y={46} width={52} height={24} rx={4} fill="var(--panel)" stroke="var(--amber)" />
            <text x={368} y={62} textAnchor="middle" fill="var(--amber)" fontSize={10} fontFamily="var(--font-mono)">4.7kΩ</text>
            <line x1={368} y1={36} x2={368} y2={46} stroke="var(--amber)" strokeWidth={1.6} />
            <line x1={368} y1={70} x2={368} y2={132} stroke="var(--green)" strokeWidth={1.6} />

            {/* Master & Slaves */}
            <rect x={28} y={82} width={132} height={68} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.6} />
            <text x={94} y={110} textAnchor="middle" fill="var(--accent)" fontSize={12} fontWeight={700}>MCU 主机</text>
            <text x={94} y={130} textAnchor="middle" fill="var(--muted)" fontSize={10} fontFamily="var(--font-mono)">开漏输出 OD</text>

            <rect x={476} y={82} width={136} height={68} rx={8} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.6} />
            <text x={544} y={110} textAnchor="middle" fill="var(--green)" fontSize={12} fontWeight={700}>传感器 / EEPROM</text>
            <text x={544} y={130} textAnchor="middle" fill="var(--muted)" fontSize={10} fontFamily="var(--font-mono)">多从机并联挂载</text>

            <line x1={160} y1={98} x2={476} y2={98} stroke="var(--accent)" strokeWidth={2.2} />
            <text x={198} y={92} fill="var(--accent)" fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>SCL</text>
            <line x1={160} y1={132} x2={476} y2={132} stroke="var(--green)" strokeWidth={2.2} />
            <text x={198} y={126} fill="var(--green)" fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>SDA</text>

            <text x={320} y={174} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>
              I2C 只能拉低不能输出高电平：100kHz 常用 4.7kΩ，400kHz 快速模式常用 2.2kΩ（且整条总线只放一对）
            </text>
          </svg>
        );

      case 'usbc-cc':
        return (
          <svg viewBox="0 0 640 185" role="img" aria-label="USB-C 5.1k CC 下拉与 ESD 原理图">
            <rect x={24} y={32} width={132} height={116} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.8} />
            <text x={90} y={56} textAnchor="middle" fill="var(--accent)" fontSize={12} fontWeight={700}>USB-C 16Pin</text>
            <text x={144} y={76} textAnchor="end" fill="var(--amber)" fontSize={10} fontFamily="var(--font-mono)">VBUS</text>
            <text x={144} y={96} textAnchor="end" fill="var(--accent)" fontSize={10} fontFamily="var(--font-mono)">D+ / D-</text>
            <text x={144} y={118} textAnchor="end" fill="var(--green)" fontSize={10} fontFamily="var(--font-mono)">CC1</text>
            <text x={144} y={136} textAnchor="end" fill="var(--green)" fontSize={10} fontFamily="var(--font-mono)">CC2</text>

            {/* VBUS + D+/D- via ESD */}
            <line x1={156} y1={72} x2={560} y2={72} stroke="var(--amber)" strokeWidth={2} />
            <line x1={156} y1={92} x2={560} y2={92} stroke="var(--accent)" strokeWidth={2} />
            <rect x={258} y={58} width={144} height={46} rx={6} fill="var(--elevated)" stroke="var(--red)" strokeWidth={1.5} />
            <text x={330} y={78} textAnchor="middle" fill="var(--red)" fontSize={11} fontWeight={700}>USBLC6-2SC6</text>
            <text x={330} y={95} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>紧贴接口直通泄放静电</text>
            <text x={568} y={76} fill="var(--amber)" fontSize={10.5} fontFamily="var(--font-mono)">5V</text>
            <text x={568} y={96} fill="var(--accent)" fontSize={10.5} fontFamily="var(--font-mono)">MCU/桥接</text>

            {/* Separate 5.1k CC1 / CC2 */}
            <line x1={156} y1={115} x2={236} y2={115} stroke="var(--green)" strokeWidth={1.8} />
            <rect x={236} y={106} width={78} height={18} rx={4} fill="var(--panel)" stroke="var(--green)" />
            <text x={275} y={119} textAnchor="middle" fill="var(--green)" fontSize={9.5} fontFamily="var(--font-mono)">5.1kΩ (独立)</text>
            <line x1={314} y1={115} x2={342} y2={115} stroke="var(--green)" strokeWidth={1.8} />
            <line x1={342} y1={115} x2={342} y2={152} stroke="var(--green)" strokeWidth={1.8} />

            <line x1={156} y1={134} x2={236} y2={134} stroke="var(--green)" strokeWidth={1.8} />
            <rect x={236} y={126} width={78} height={18} rx={4} fill="var(--panel)" stroke="var(--green)" />
            <text x={275} y={139} textAnchor="middle" fill="var(--green)" fontSize={9.5} fontFamily="var(--font-mono)">5.1kΩ (独立)</text>
            <line x1={314} y1={134} x2={342} y2={134} stroke="var(--green)" strokeWidth={1.8} />
            <text x={356} y={146} fill="var(--green)" fontSize={10.5} fontFamily="var(--font-mono)">GND</text>

            <text x={320} y={175} textAnchor="middle" fill="var(--amber)" fontSize={10.5} fontWeight={600}>
              铁律：CC1 与 CC2 必须各接一颗独立 5.1kΩ 下拉，绝不可短接共用一颗（否则 C-to-C 快充线拒供 5V）！
            </text>
          </svg>
        );

      case 'mcu-reset-xtal':
        return (
          <svg viewBox="0 0 640 185" role="img" aria-label="MCU 复位与无源晶振电路原理图">
            {/* Reset */}
            <rect x={16} y={16} width={292} height={152} rx={8} fill="var(--panel)" stroke="var(--green)" strokeWidth={1.5} />
            <text x={162} y={36} textAnchor="middle" fill="var(--green)" fontSize={11.5} fontWeight={700}>上电 RC 复位电路（NRST）</text>
            <text x={100} y={56} textAnchor="middle" fill="var(--amber)" fontSize={10} fontFamily="var(--font-mono)">3.3V</text>
            <line x1={100} y1={60} x2={100} y2={74} stroke="var(--amber)" strokeWidth={1.8} />
            <rect x={86} y={74} width={28} height={28} rx={4} fill="var(--elevated)" stroke="var(--accent)" />
            <text x={122} y={92} fill="var(--accent)" fontSize={9.5} fontFamily="var(--font-mono)">10kΩ</text>
            <line x1={100} y1={102} x2={100} y2={150} stroke="var(--text)" strokeWidth={1.8} />
            <line x1={100} y1={114} x2={228} y2={114} stroke="var(--green)" strokeWidth={2} />
            <text x={234} y={118} fill="var(--text)" fontSize={10.5} fontFamily="var(--font-mono)" fontWeight={700}>→ NRST</text>
            <text x={122} y={142} fill="var(--muted)" fontSize={9.5}>0.1µF 电容 + 按键到 GND</text>

            {/* Crystal */}
            <rect x={324} y={16} width={300} height={152} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.5} />
            <text x={474} y={36} textAnchor="middle" fill="var(--accent)" fontSize={11.5} fontWeight={700}>无源晶振起振回路（8MHz / 25MHz）</text>
            <text x={352} y={76} fill="var(--text)" fontSize={10} fontFamily="var(--font-mono)">OSC_IN</text>
            <text x={596} y={76} textAnchor="end" fill="var(--text)" fontSize={10} fontFamily="var(--font-mono)">OSC_OUT</text>
            <line x1={398} y1={72} x2={444} y2={72} stroke="var(--accent)" strokeWidth={2} />
            <rect x={444} y={56} width={60} height={32} rx={4} fill="var(--elevated)" stroke="var(--amber)" strokeWidth={1.6} />
            <text x={474} y={76} textAnchor="middle" fill="var(--amber)" fontSize={10.5} fontWeight={700}>XTAL</text>
            <line x1={504} y1={72} x2={546} y2={72} stroke="var(--accent)" strokeWidth={2} />
            <line x1={422} y1={72} x2={422} y2={138} stroke="var(--text)" strokeWidth={1.6} />
            <line x1={526} y1={72} x2={526} y2={138} stroke="var(--text)" strokeWidth={1.6} />
            <text x={422} y={118} textAnchor="middle" fill="var(--green)" fontSize={9.5} fontFamily="var(--font-mono)">C1 18pF</text>
            <text x={526} y={118} textAnchor="middle" fill="var(--green)" fontSize={9.5} fontFamily="var(--font-mono)">C2 18pF</text>
            <line x1={396} y1={138} x2={552} y2={138} stroke="var(--green)" strokeWidth={2} />
            <text x={474} y={156} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>CL = (C1×C2)/(C1+C2) + Cstray(3~5pF)</text>
          </svg>
        );

      case 'opto-iso':
        return (
          <svg viewBox="0 0 640 185" role="img" aria-label="光耦隔离输入输出原理图">
            <line x1={320} y1={16} x2={320} y2={166} stroke="var(--amber)" strokeWidth={2} strokeDasharray="6 4" />
            <text x={320} y={178} textAnchor="middle" fill="var(--amber)" fontSize={10} fontWeight={700}>电气隔离边界（光信号传递，两地不共连）</text>

            {/* Input side */}
            <text x={24} y={66} fill="var(--amber)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>IN_24V</text>
            <line x1={76} y1={62} x2={120} y2={62} stroke="var(--amber)" strokeWidth={2} />
            <rect x={120} y={50} width={66} height={24} rx={4} fill="var(--panel)" stroke="var(--accent)" />
            <text x={153} y={66} textAnchor="middle" fill="var(--accent)" fontSize={10} fontFamily="var(--font-mono)">R 2.2kΩ</text>
            <line x1={186} y1={62} x2={244} y2={62} stroke="var(--text)" strokeWidth={2} />

            {/* Opto body */}
            <rect x={244} y={36} width={152} height={96} rx={10} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.8} />
            <text x={282} y={76} textAnchor="middle" fill="var(--amber)" fontSize={11} fontWeight={700}>发光 LED</text>
            <text x={282} y={96} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>If ≈ 5~10mA</text>
            <text x={358} y={76} textAnchor="middle" fill="var(--green)" fontSize={11} fontWeight={700}>光敏管/MOS</text>
            <text x={358} y={96} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>NO 常开 / NC 常闭</text>
            <line x1={244} y1={110} x2={76} y2={110} stroke="var(--green)" strokeWidth={1.8} />
            <text x={24} y={114} fill="var(--green)" fontSize={10.5} fontFamily="var(--font-mono)">GND_IN</text>

            {/* Output side */}
            <text x={490} y={36} textAnchor="middle" fill="var(--amber)" fontSize={10.5} fontFamily="var(--font-mono)">3.3V_MCU</text>
            <rect x={464} y={42} width={52} height={22} rx={4} fill="var(--elevated)" stroke="var(--accent)" />
            <text x={490} y={57} textAnchor="middle" fill="var(--accent)" fontSize={9.5} fontFamily="var(--font-mono)">10kΩ</text>
            <line x1={396} y1={72} x2={560} y2={72} stroke="var(--accent)" strokeWidth={2} />
            <line x1={490} y1={64} x2={490} y2={72} stroke="var(--accent)" strokeWidth={1.8} />
            <text x={568} y={76} fill="var(--accent)" fontSize={11} fontFamily="var(--font-mono)" fontWeight={700}>→ MCU</text>
            <line x1={396} y1={110} x2={540} y2={110} stroke="var(--green)" strokeWidth={1.8} />
            <text x={548} y={114} fill="var(--green)" fontSize={10.5} fontFamily="var(--font-mono)">GND_MCU</text>
          </svg>
        );

      case 'esd-tvs-protect':
        return (
          <svg viewBox="0 0 640 185" role="img" aria-label="外部接口三级防雷静电保护原理图">
            <rect x={18} y={54} width={96} height={54} rx={8} fill="var(--panel)" stroke="var(--amber)" strokeWidth={1.6} />
            <text x={66} y={78} textAnchor="middle" fill="var(--amber)" fontSize={11.5} fontWeight={700}>外部端子</text>
            <text x={66} y={96} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>浪涌/ESD 入口</text>

            <rect x={144} y={48} width={116} height={66} rx={8} fill="var(--elevated)" stroke="var(--red)" strokeWidth={1.5} />
            <text x={202} y={72} textAnchor="middle" fill="var(--red)" fontSize={11} fontWeight={700}>① 粗保护 GDT</text>
            <text x={202} y={90} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>气体放电管泄大电流</text>
            <text x={202} y={104} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>→ 直连机壳 PGND</text>

            <rect x={286} y={56} width={98} height={50} rx={8} fill="var(--elevated)" stroke="var(--amber)" strokeWidth={1.5} />
            <text x={335} y={78} textAnchor="middle" fill="var(--amber)" fontSize={11} fontWeight={700}>② 退耦 PTC</text>
            <text x={335} y={95} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>自恢复限流阻挡</text>

            <rect x={410} y={48} width={112} height={66} rx={8} fill="var(--elevated)" stroke="var(--green)" strokeWidth={1.5} />
            <text x={466} y={72} textAnchor="middle" fill="var(--green)" fontSize={11} fontWeight={700}>③ 精钳位 TVS</text>
            <text x={466} y={90} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>纳秒级钳压保护</text>
            <text x={466} y={104} textAnchor="middle" fill="var(--muted)" fontSize={9.5}>SMBJ / ESD 二极管</text>

            <rect x={548} y={54} width={76} height={54} rx={8} fill="var(--panel)" stroke="var(--accent)" strokeWidth={1.6} />
            <text x={586} y={85} textAnchor="middle" fill="var(--accent)" fontSize={11.5} fontWeight={700}>内部芯片</text>

            <line x1={114} y1={81} x2={144} y2={81} stroke="var(--red)" strokeWidth={2} />
            <line x1={260} y1={81} x2={286} y2={81} stroke="var(--amber)" strokeWidth={2} />
            <line x1={384} y1={81} x2={410} y2={81} stroke="var(--green)" strokeWidth={2} />
            <line x1={522} y1={81} x2={548} y2={81} stroke="var(--accent)" strokeWidth={2} />

            <text x={320} y={154} textAnchor="middle" fill="var(--muted)" fontSize={10.5}>
              布板铁律：必须按「接口 → 保护器件 → 被保护芯片」单向直线排列，绝不可先绕芯片再回保护器件！
            </text>
          </svg>
        );
    }
  };

  return <div className="diagram-box">{renderSvg()}</div>;
};
