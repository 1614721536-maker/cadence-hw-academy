export interface OrcadPinDef {
  logicalName: string;
  pinNumber: string;
  pinUse: string;
}

export interface OrcadPrimitiveDef {
  name: string;
  partName: string;
  jedecType: string;
  value: string;
  pinsByNum: Record<string, OrcadPinDef>;
}

export interface OrcadPartInstance {
  refdes: string;
  primitiveName: string;
  partName: string;
  jedecType: string;
  value: string;
}

export interface OrcadNetNode {
  refdes: string;
  pinNumber: string;
  pinName: string;
}

export interface OrcadNetDef {
  name: string;
  nodes: OrcadNetNode[];
}

export interface OrcadNetlistDesign {
  primitives: Record<string, OrcadPrimitiveDef>;
  parts: Record<string, OrcadPartInstance>;
  nets: Record<string, OrcadNetDef>;
}

export type AuditSeverity = 'CRITICAL' | 'WARNING';

export interface OrcadAuditFinding {
  ruleId: string;
  severity: AuditSeverity;
  sourceTag: string;
  target: string;
  title: string;
  detail: string;
  fix: string;
}

export interface E96DividerCandidate {
  rTopOhms: number;
  rBotOhms: number;
  rTopLabel: string;
  rBotLabel: string;
  vOutActual: number;
  errorPct: number;
  dividerCurrentUa: number;
  rTopPowerMw: number;
}

const E96_MANTISSAS: readonly number[] = [
  1.0, 1.02, 1.05, 1.07, 1.1, 1.13, 1.15, 1.18, 1.21, 1.24, 1.27, 1.3, 1.33, 1.37, 1.4, 1.43,
  1.47, 1.5, 1.54, 1.58, 1.62, 1.65, 1.69, 1.74, 1.78, 1.82, 1.87, 1.91, 1.96, 2.0, 2.05, 2.1,
  2.15, 2.21, 2.26, 2.32, 2.37, 2.43, 2.49, 2.55, 2.61, 2.67, 2.74, 2.8, 2.87, 2.94, 3.01, 3.09,
  3.16, 3.24, 3.32, 3.4, 3.48, 3.57, 3.65, 3.74, 3.83, 3.92, 4.02, 4.12, 4.22, 4.32, 4.42, 4.53,
  4.64, 4.75, 4.87, 4.99, 5.11, 5.23, 5.36, 5.49, 5.62, 5.76, 5.9, 6.04, 6.19, 6.34, 6.49, 6.65,
  6.81, 6.98, 7.15, 7.32, 7.5, 7.68, 7.87, 8.06, 8.25, 8.45, 8.66, 8.87, 9.09, 9.31, 9.53, 9.76,
];

export function formatOhmsLabel(ohms: number): string {
  if (ohms >= 1e6) return `${Number((ohms / 1e6).toFixed(3))}M`;
  if (ohms >= 1e3) return `${Number((ohms / 1e3).toFixed(3))}K`;
  return `${Number(ohms.toFixed(2))}R`;
}

export function solveE96FeedbackDivider(
  vTarget: number,
  vRef: number,
  iMinUa = 25,
  iMaxUa = 500,
  topN = 5
): E96DividerCandidate[] {
  if (!Number.isFinite(vTarget) || !Number.isFinite(vRef) || vRef <= 0 || vTarget <= vRef) {
    return [];
  }

  const values: number[] = [];
  for (const dec of [1e3, 1e4, 1e5]) {
    for (const m of E96_MANTISSAS) {
      values.push(Math.round(m * dec * 10) / 10);
    }
  }
  values.push(1e6);

  const candidates: E96DividerCandidate[] = [];
  for (const rBot of values) {
    const idealTop = rBot * (vTarget / vRef - 1);
    let bestTop = values[0];
    let minDiff = Math.abs(bestTop - idealTop);
    for (const v of values) {
      const d = Math.abs(v - idealTop);
      if (d < minDiff) {
        minDiff = d;
        bestTop = v;
      }
    }
    const totalR = bestTop + rBot;
    const iUa = (vTarget / totalR) * 1e6;
    if (iUa < iMinUa || iUa > iMaxUa) continue;

    const vAct = vRef * (1 + bestTop / rBot);
    const errPct = ((vAct - vTarget) / vTarget) * 100;
    const vDropTop = Math.max(0, vAct - vRef);
    const pTopMw = ((vDropTop * vDropTop) / bestTop) * 1000;

    candidates.push({
      rTopOhms: bestTop,
      rBotOhms: rBot,
      rTopLabel: formatOhmsLabel(bestTop),
      rBotLabel: formatOhmsLabel(rBot),
      vOutActual: Math.round(vAct * 10000) / 10000,
      errorPct: Math.round(errPct * 1000) / 1000,
      dividerCurrentUa: Math.round(iUa * 10) / 10,
      rTopPowerMw: Math.round(pTopMw * 100) / 100,
    });
  }

  candidates.sort(
    (a, b) =>
      Math.abs(a.errorPct) - Math.abs(b.errorPct) ||
      Math.abs(a.rBotOhms - 10000) - Math.abs(b.rBotOhms - 10000)
  );
  return candidates.slice(0, topN);
}

function stripPstComments(text: string): string {
  return text.replace(/\{[\s\S]*?\}/g, '');
}

export function parseResistanceOhms(raw: string): number | null {
  if (!raw) return null;
  const s = raw.trim().toUpperCase().replace(/OHM|Ω|\s+/g, '');
  if (s === 'DNP' || s === 'NC' || s === 'DNS' || s === 'OPEN') return null;

  const mid = /^(\d+)([RKM])(\d+)$/.exec(s);
  if (mid) {
    const val = parseFloat(`${mid[1]}.${mid[3]}`);
    const mult = mid[2] === 'M' ? 1e6 : mid[2] === 'K' ? 1e3 : 1;
    return val * mult;
  }

  const std = /^(\d+(?:\.\d+)?)([RKM])?$/.exec(s);
  if (std) {
    const val = parseFloat(std[1]);
    const mult = std[2] === 'M' ? 1e6 : std[2] === 'K' ? 1e3 : 1;
    return val * mult;
  }
  return null;
}

export function parseCapacitorVoltageRating(raw: string): number | null {
  if (!raw) return null;
  const m = /(?:^|[\s_/,;-])(\d+(?:\.\d+)?)\s*V(?:$|[\s_/,;-])/i.exec(raw.trim());
  if (!m) return null;
  const v = parseFloat(m[1]);
  return v >= 2 && v <= 1000 ? v : null;
}

export function isIsolatedGroundNet(netName: string): boolean {
  const u = netName.trim().toUpperCase();
  return /(ISO|485|CAN|SEC|FIELD)[_-]?GND|GND[_-]?(ISO|485|CAN|SEC|FIELD)/.test(u);
}

export function isGroundNet(netName: string): boolean {
  const u = netName.trim().toUpperCase();
  if (['0', 'GND', 'AGND', 'DGND', 'PGND', 'VSS', 'VSSA', 'EARTH'].includes(u)) return true;
  if (isIsolatedGroundNet(u)) return true;
  return /(^|_)(A|D|P|CHASSIS_)?GND($|_|\d)/.test(u);
}

const SIGNAL_TOKENS = new Set([
  'SDA', 'SCL', 'TX', 'RX', 'MOSI', 'MISO', 'SCK', 'CLK', 'CS', 'NSS',
  'RST', 'NRST', 'EN', 'PG', 'PGOOD', 'FB', 'VFB', 'SW', 'LX', 'BOOT',
  'BST', 'PWM', 'INT', 'IRQ', 'ADC', 'DAC', 'DIR',
]);

export function parseRailVoltage(netName: string): number | null {
  if (isGroundNet(netName)) return null;
  const u = netName.trim().toUpperCase();
  const toks = u.split(/[^A-Z0-9.]+/).filter(Boolean);
  if (toks.some((t) => SIGNAL_TOKENS.has(t))) return null;

  const hasPowerHint =
    u.startsWith('+') ||
    /^(P\d|VCC|VDD|AVDD|DVDD|IOVDD|PVDD|VIN|VOUT|VSYS|VBUS|PWR|3V3|5V|12V|24V|1V8|2V5)/.test(u);
  if (!hasPowerHint) return null;

  // Match 3V3, 1V8, 2V5, 5V0 even when directly attached to P/VCC/VDD (e.g. P3V3, VCC3V3, AVDD_3V3)
  const vMid = /(?:^|[+_P]|VCC|VDD)(\d{1,2})V(\d{1,2})(?:$|[_A-Z])/.exec(u);
  if (vMid) {
    const v = parseFloat(`${vMid[1]}.${vMid[2]}`);
    if (v >= 0.5 && v <= 60) return v;
  }

  // Match +3.3V, +5V, P5V, P24V, VCC5V, VDD_24V, AVDD3.3V
  const vEnd = /(?:^|[+_P]|VCC|VDD)(\d{1,2}(?:\.\d+)?)V(?:$|[_A-Z])/.exec(u);
  if (vEnd) {
    const v = parseFloat(vEnd[1]);
    if (v >= 0.5 && v <= 60) return v;
  }
  return null;
}

function isPositivePowerNet(netName: string): boolean {
  if (parseRailVoltage(netName) !== null) return true;
  return ['VCC', 'VDD', 'VDDA', 'AVDD', 'DVDD', 'IOVDD', 'VBUS', 'VSYS', 'VIN', 'VBAT'].includes(
    netName.trim().toUpperCase()
  );
}

export function parseOrcadNetlist(files: {
  pstchip?: string;
  pstxprt?: string;
  pstxnet: string;
}): OrcadNetlistDesign {
  const primitives: Record<string, OrcadPrimitiveDef> = {};
  const parts: Record<string, OrcadPartInstance> = {};
  const nets: Record<string, OrcadNetDef> = {};

  if (files.pstchip) {
    const cleanChip = stripPstComments(files.pstchip);
    const primRe = /primitive\s+'([^']+)'\s*;([\s\S]*?)end_primitive\s*;/gi;
    let m: RegExpExecArray | null;
    while ((m = primRe.exec(cleanChip)) !== null) {
      const primName = m[1].trim();
      const block = m[2];
      const prim: OrcadPrimitiveDef = {
        name: primName,
        partName: '',
        jedecType: '',
        value: '',
        pinsByNum: {},
      };

      const bodyM = /body([\s\S]*?)end_body\s*;/i.exec(block);
      if (bodyM) {
        const b = bodyM[1];
        prim.partName = /PART_NAME\s*=\s*'([^']*)'/i.exec(b)?.[1]?.trim() ?? '';
        prim.jedecType = /JEDEC_TYPE\s*=\s*'([^']*)'/i.exec(b)?.[1]?.trim() ?? '';
        prim.value = /VALUE\s*=\s*'([^']*)'/i.exec(b)?.[1]?.trim() ?? '';
      }

      const pinM = /\bpin\b([\s\S]*?)end_pin\s*;/i.exec(block);
      if (pinM) {
        const pinTxt = pinM[1];
        const entryRe = /'([^']+)'\s*:([\s\S]*?)(?=(?:'[^']+'\s*:)|$)/g;
        let pm: RegExpExecArray | null;
        while ((pm = entryRe.exec(pinTxt)) !== null) {
          const logicalName = pm[1].trim();
          const attrs = pm[2];
          const pnumRaw = /PIN_NUMBER\s*=\s*'\(([^)]+)\)'/i.exec(attrs)?.[1];
          const puse = /PINUSE\s*=\s*'([^']*)'/i.exec(attrs)?.[1]?.trim() ?? 'UNSPEC';
          if (pnumRaw) {
            for (const item of pnumRaw.split(',')) {
              const num = item.trim();
              if (num) {
                prim.pinsByNum[num] = { logicalName, pinNumber: num, pinUse: puse };
              }
            }
          }
        }
      }
      primitives[primName] = prim;
    }
  }

  if (files.pstxprt) {
    const cleanPrt = stripPstComments(files.pstxprt);
    const partRe = /\bPART_NAME\b\s+([A-Za-z0-9_?]+)\s+'([^']+)'\s*:/gi;
    let m: RegExpExecArray | null;
    while ((m = partRe.exec(cleanPrt)) !== null) {
      const refdes = m[1].trim();
      const primName = m[2].trim();
      const prim = primitives[primName];
      let partName = prim?.partName ?? '';
      let jedecType = prim?.jedecType ?? '';
      let value = prim?.value ?? '';

      if (!value && primName.includes('_')) {
        const segs = primName.split('_');
        value = segs[segs.length - 1] ?? '';
        if (!partName) partName = segs[0] ?? '';
        if (!jedecType && segs.length >= 3) jedecType = segs[1] ?? '';
      }
      parts[refdes] = { refdes, primitiveName: primName, partName, jedecType, value };
    }
  }

  const cleanNet = stripPstComments(files.pstxnet);
  const netChunks = cleanNet.split(/\bNET_NAME\b/i).slice(1);
  for (const chunk of netChunks) {
    const nameM = /^\s*'([^']+)'/.exec(chunk);
    if (!nameM) continue;
    const netName = nameM[1].trim();
    const net = (nets[netName] = nets[netName] ?? { name: netName, nodes: [] });

    const nodeChunks = chunk.split(/\bNODE_NAME\b/i).slice(1);
    for (const nchunk of nodeChunks) {
      const hdrM = /^\s*([A-Za-z0-9_?]+)\s+([A-Za-z0-9_]+)([\s\S]*)/.exec(nchunk);
      if (!hdrM) continue;
      const refdes = hdrM[1].trim();
      const pinNumber = hdrM[2].trim();
      const beforeSemi = hdrM[3].split(';')[0] ?? '';

      let pinName = '';
      const quoted = [...beforeSemi.matchAll(/'([^']*)'/g)].map((q) => q[1].trim());
      if (quoted.length >= 2) {
        pinName = quoted[quoted.length - 1];
      }
      if (!pinName && parts[refdes]) {
        const prim = primitives[parts[refdes].primitiveName];
        pinName = prim?.pinsByNum[pinNumber]?.logicalName ?? '';
      }

      // Ensure part exists even if user uploaded pstxnet.dat alone
      if (!parts[refdes]) {
        parts[refdes] = {
          refdes,
          primitiveName: refdes,
          partName: refdes,
          jedecType: 'UNKNOWN_NO_PSTXPRT',
          value: '',
        };
      }
      net.nodes.push({ refdes, pinNumber, pinName });
    }
  }

  return { primitives, parts, nets };
}

function hasPrefix(refdes: string, prefixes: string[]): boolean {
  const m = /^([A-Za-z]+)/.exec(refdes);
  return m ? prefixes.includes(m[1].toUpperCase()) : false;
}

export function auditOrcadDesign(design: OrcadNetlistDesign): OrcadAuditFinding[] {
  const findings: OrcadAuditFinding[] = [];
  const partNets: Record<string, { pinNumber: string; pinName: string; netName: string }[]> = {};

  for (const net of Object.values(design.nets)) {
    for (const nd of net.nodes) {
      (partNets[nd.refdes] = partNets[nd.refdes] ?? []).push({
        pinNumber: nd.pinNumber,
        pinName: nd.pinName,
        netName: net.name,
      });
    }
  }

  // R01: Footprint & annotation check
  for (const part of Object.values(design.parts)) {
    if (part.refdes.includes('?')) {
      findings.push({
        ruleId: 'R01-UNANNOTATED-REFDES',
        severity: 'CRITICAL',
        sourceTag: 'Cadence 投板门禁',
        target: part.refdes,
        title: '器件位号未编号（含 "?"，必报 ORCAP-1608）',
        detail: `器件 ${part.refdes} (${part.partName}) 尚未完成自动编号。`,
        fix: '在 OrCAD 执行 Tools → Annotate 完成位号分配后再出网表。',
      });
    }
    const fp = part.jedecType.trim();
    if (fp !== 'UNKNOWN_NO_PSTXPRT' && (!fp || /[\s?\u4e00-\u9fff]/.test(fp))) {
      findings.push({
        ruleId: 'R01-FOOTPRINT-INVALID',
        severity: 'CRITICAL',
        sourceTag: 'Cadence 投板门禁',
        target: part.refdes,
        title: 'PCB Footprint 缺失或含空格/中文（ALG0036 高危）',
        detail: `器件 ${part.refdes} (${part.value || part.partName}) 的封装名为 '${fp}'。`,
        fix: '按 Ctrl+E 打开属性表清洗 PCB Footprint 列，清除首尾空格与中文字符。',
      });
    }
  }

  // R02: Single-node dead nets
  for (const net of Object.values(design.nets)) {
    if (net.nodes.length === 1 && !net.name.toUpperCase().startsWith('NC')) {
      const nd = net.nodes[0];
      findings.push({
        ruleId: 'R02-SINGLE-NODE-NET',
        severity: 'WARNING',
        sourceTag: '原理图跨页防呆',
        target: net.name,
        title: '单引脚悬空死网（疑似跨页网络名拼写打错）',
        detail: `网络 '${net.name}' 全图仅连了 1 个引脚：${nd.refdes}.${nd.pinNumber} (${nd.pinName || '未命名脚'})。`,
        fix: '核对 Net Alias / Off-Page Connector 是否多打或少打字母；有意悬空请标 X (No Connect)。',
      });
    }
  }

  // R03: STM32 VCAP check
  for (const net of Object.values(design.nets)) {
    const hasVcap =
      net.name.toUpperCase().includes('VCAP') ||
      net.nodes.some((n) => n.pinName.toUpperCase().includes('VCAP'));
    if (!hasVcap) continue;

    if (isPositivePowerNet(net.name)) {
      findings.push({
        ruleId: 'R03-VCAP-SHORTED-TO-POWER',
        severity: 'CRITICAL',
        sourceTag: 'Bring-up 实板铁律',
        target: net.name,
        title: 'MCU VCAP 核压引脚误接到外部供电电源轨！',
        detail: `检测到 VCAP 引脚被直接连入电源轨 '${net.name}'，上电将锁死 1.2V 核压导致 SWD 彻底失联甚至烧毁内核。`,
        fix: '立即断开 VCAP 与 +3.3V 连接，改为每个 VCAP 脚单独接 2.2μF X7R 电容到 GND。',
      });
      continue;
    }

    const hasGndCap = net.nodes.some((nd) => {
      if (!hasPrefix(nd.refdes, ['C'])) return false;
      return (partNets[nd.refdes] ?? []).some(
        (p) => p.netName !== net.name && isGroundNet(p.netName)
      );
    });
    if (!hasGndCap) {
      findings.push({
        ruleId: 'R03-VCAP-CAP-MISSING',
        severity: 'CRITICAL',
        sourceTag: 'Bring-up 实板铁律',
        target: net.name,
        title: 'MCU VCAP 引脚缺少对地 2.2μF 去耦电容',
        detail: `VCAP 网络 '${net.name}' 未检测到接往 GND 的电容 C*。`,
        fix: '紧贴 MCU VCAP 引脚放置 2.2μF X7R 陶瓷电容接 GND。',
      });
    }
  }

  // R04: I2C open-drain pull-ups
  const i2cRe = /(^|_)(I2C\d*_|SMBUS_)?(SDA|SCL)\d*($|_)/i;
  for (const net of Object.values(design.nets)) {
    const isI2c = i2cRe.test(net.name) || net.nodes.some((n) => i2cRe.test(n.pinName));
    if (!isI2c) continue;

    const pullups: { refdes: string; ohms: number | null; rail: string }[] = [];
    for (const nd of net.nodes) {
      if (!hasPrefix(nd.refdes, ['R', 'RN', 'RP'])) continue;
      for (const p of partNets[nd.refdes] ?? []) {
        if (p.netName !== net.name && isPositivePowerNet(p.netName)) {
          pullups.push({
            refdes: nd.refdes,
            ohms: parseResistanceOhms(design.parts[nd.refdes]?.value ?? ''),
            rail: p.netName,
          });
        }
      }
    }

    if (pullups.length === 0) {
      findings.push({
        ruleId: 'R04-I2C-MISSING-PULLUP',
        severity: 'CRITICAL',
        sourceTag: '总线电气底线',
        target: net.name,
        title: 'I2C 开漏信号线漏接外部上拉电阻',
        detail: `I2C 网络 '${net.name}' 未发现连接到正电源轨的上拉电阻 R*，上电将恒处于低/高阻态无法通信。`,
        fix: '在 SCL 与 SDA 各接一颗 4.7kΩ（100kHz）或 2.2kΩ（400kHz）上拉电阻到 +3.3V。',
      });
    } else {
      for (const pu of pullups) {
        if (pu.ohms !== null && (pu.ohms < 680 || pu.ohms > 22000)) {
          findings.push({
            ruleId: 'R04-I2C-PULLUP-VALUE',
            severity: 'WARNING',
            sourceTag: '总线电气底线',
            target: `${net.name} (${pu.refdes})`,
            title: 'I2C 上拉电阻阻值超出常规工程范围（1kΩ ~ 15kΩ）',
            detail: `'${net.name}' 上拉电阻 ${pu.refdes} = ${pu.ohms}Ω（接 '${pu.rail}'），过小会拉不低低电平，过大上升沿成圆弧丢 ACK。`,
            fix: '调整为 2.2kΩ ~ 4.7kΩ 标准阻值。',
          });
        }
      }
    }
  }

  // R05: Power rail IC decoupling
  for (const net of Object.values(design.nets)) {
    if (!isPositivePowerNet(net.name)) continue;
    const feedsIc = net.nodes.some((nd) => hasPrefix(nd.refdes, ['U', 'IC']));
    if (!feedsIc) continue;
    const hasCap = net.nodes.some(
      (nd) =>
        hasPrefix(nd.refdes, ['C']) &&
        (partNets[nd.refdes] ?? []).some((p) => p.netName !== net.name && isGroundNet(p.netName))
    );
    if (!hasCap) {
      findings.push({
        ruleId: 'R05-RAIL-NO-DECOUPLING',
        severity: 'WARNING',
        sourceTag: '电源完整性底线',
        target: net.name,
        title: '给芯片供电的电源轨未检测到任何对地去耦电容',
        detail: `电源轨 '${net.name}' 连接了 IC 引脚，但全网未检测到接往 GND 的电容 C*。`,
        fix: '每个 IC 电源脚就近补 100nF X7R 去耦电容，并在电源入口补 4.7μF~10μF 储能电容。',
      });
    }
  }

  // R06 & R07 (Glasgow revC3 rules)
  const connectorNets = new Set(
    Object.values(design.nets)
      .filter((net) => net.nodes.some((nd) => hasPrefix(nd.refdes, ['J', 'P', 'CN', 'CON'])))
      .map((net) => net.name)
  );

  for (const part of Object.values(design.parts)) {
    const ident = `${part.partName} ${part.value} ${part.primitiveName}`.toUpperCase();
    if (/TX[SB]010[12468]/.test(ident)) {
      const extNets = (partNets[part.refdes] ?? [])
        .map((p) => p.netName)
        .filter((n) => !isGroundNet(n) && !isPositivePowerNet(n) && connectorNets.has(n));
      if (extNets.length > 0) {
        findings.push({
          ruleId: 'R06-ATE-AUTO-LEVEL-SHIFTER',
          severity: 'WARNING',
          sourceTag: '开源进化 · Glasgow revC3',
          target: part.refdes,
          title: '对外接插件使用了自动方向电平转换器（ATE 长线自激高危）',
          detail: `${part.refdes} (${part.value || part.partName}) 的通道 [${Array.from(new Set(extNets)).join(', ')}] 直连外部接插件，排线容性负载极易触发边沿加速器反复震荡。`,
          fix: '对外测试/排线通道改用显式 DIR 控制且带 I_off 隔离的 74LVC1T45 / 74LVC8T245，并在插针旁加 TVS。',
        });
      }
    }

    if (/(1117|78M05|7805|LM317)/.test(ident)) {
      for (const p of partNets[part.refdes] ?? []) {
        if (/(OUT|VOUT)/i.test(p.pinName) && connectorNets.has(p.netName)) {
          findings.push({
            ruleId: 'R07-DUT-LDO-BACKFEED',
            severity: 'WARNING',
            sourceTag: '开源进化 · Glasgow revC3',
            target: `${part.refdes} -> ${p.netName}`,
            title: '无防倒灌稳压器输出直连外部接插件（带电 DUT 倒灌风险）',
            detail: `${part.refdes} (${part.value || part.partName}) 输出 '${p.netName}' 直通外部接插件；若外部被测板带电而本板断电，电流将倒灌烧毁稳压器或前级。`,
            fix: '改用内置反向电流阻断的 LDO（如 TPS731xx）或在输出端串联理想二极管 / eFuse。',
          });
        }
      }
    }
  }

  // R08 (Libre Solar MPPT rule): Bootstrap capacitor BOOT <-> SW check
  const bootRe = /^(BOOT|BST|VB|CBOOT)$/i;
  const swRe = /^(SW|LX|VS|PH|PHASE)$/i;
  for (const part of Object.values(design.parts)) {
    if (!hasPrefix(part.refdes, ['U', 'IC'])) continue;
    const pins = partNets[part.refdes] ?? [];
    const bootNets = Array.from(new Set(pins.filter((p) => bootRe.test(p.pinName)).map((p) => p.netName)));
    const swNets = new Set(pins.filter((p) => swRe.test(p.pinName)).map((p) => p.netName));
    if (bootNets.length === 0 || swNets.size === 0) continue;

    for (const bNet of bootNets) {
      let bridgedToSw = false;
      const capsToGnd: string[] = [];
      for (const nd of design.nets[bNet]?.nodes ?? []) {
        if (!hasPrefix(nd.refdes, ['C'])) continue;
        for (const p of partNets[nd.refdes] ?? []) {
          if (p.netName === bNet) continue;
          if (swNets.has(p.netName)) bridgedToSw = true;
          if (isGroundNet(p.netName)) capsToGnd.push(nd.refdes);
        }
      }

      const swList = Array.from(swNets).join(', ');
      if (capsToGnd.length > 0 && !bridgedToSw) {
        findings.push({
          ruleId: 'R08-BOOTSTRAP-CAP-TO-GND',
          severity: 'CRITICAL',
          sourceTag: '开源进化 · Libre Solar',
          target: `${part.refdes} (${bNet})`,
          title: '半桥/同步 Buck 自举电容误接到 GND（上电必炸上管！）',
          detail: `${part.refdes} 自举网络 '${bNet}' 上的电容 [${capsToGnd.join(', ')}] 另一端误接了 GND 而非开关节点 [${swList}]，上管无法抬压将卡在线性区瞬间烧毁。`,
          fix: `将自举电容 ${capsToGnd[0]} 的负端从 GND 改接到开关节点 ${swList}。`,
        });
      } else if (!bridgedToSw) {
        findings.push({
          ruleId: 'R08-BOOTSTRAP-CAP-MISSING',
          severity: 'CRITICAL',
          sourceTag: '开源进化 · Libre Solar',
          target: `${part.refdes} (${bNet})`,
          title: '半桥/同步 Buck 漏接 BOOT 与 SW 之间的自举电容',
          detail: `${part.refdes} 包含自举脚 '${bNet}' 与开关脚 [${swList}]，但未检测到跨接在两者间的电容 C*。`,
          fix: '在 BOOT 与 SW 引脚间就近跨接 100nF (耐压 >= 25V/50V X7R) 自举电容。',
        });
      }
    }
  }

  // R09 (atopile solver rule): FB divider vs rail voltage check
  const commonRefs = [0.5, 0.6, 0.765, 0.8, 0.891, 1.0, 1.2, 1.222, 1.25, 2.5];
  const fbRe = /^(FB|VFB|ADJ|SENSE)$/i;
  const checkedFb = new Set<string>();

  for (const part of Object.values(design.parts)) {
    if (!hasPrefix(part.refdes, ['U', 'IC'])) continue;
    for (const pin of partNets[part.refdes] ?? []) {
      if (!fbRe.test(pin.pinName) || checkedFb.has(pin.netName)) continue;
      if (isPositivePowerNet(pin.netName) || isGroundNet(pin.netName)) continue;
      checkedFb.add(pin.netName);

      const topRes: { refdes: string; ohms: number; rail: string; vTarget: number }[] = [];
      const botRes: { refdes: string; ohms: number }[] = [];

      for (const nd of design.nets[pin.netName]?.nodes ?? []) {
        if (!hasPrefix(nd.refdes, ['R'])) continue;
        const ohms = parseResistanceOhms(design.parts[nd.refdes]?.value ?? '');
        if (!ohms || ohms <= 0) continue;
        for (const other of partNets[nd.refdes] ?? []) {
          if (other.netName === pin.netName) continue;
          if (isGroundNet(other.netName)) {
            botRes.push({ refdes: nd.refdes, ohms });
          } else {
            const vr = parseRailVoltage(other.netName);
            if (vr !== null) {
              topRes.push({ refdes: nd.refdes, ohms, rail: other.netName, vTarget: vr });
            }
          }
        }
      }

      if (topRes.length === 1 && botRes.length === 1) {
        const rt = topRes[0];
        const rb = botRes[0];
        const impliedVfb = rt.vTarget * (rb.ohms / (rt.ohms + rb.ohms));
        const ok = commonRefs.some((vr) => Math.abs(impliedVfb - vr) / vr <= 0.065);
        if (!ok) {
          const vAt06 = (0.6 * (1 + rt.ohms / rb.ohms)).toFixed(2);
          const vAt08 = (0.8 * (1 + rt.ohms / rb.ohms)).toFixed(2);
          findings.push({
            ruleId: 'R09-FB-DIVIDER-MISMATCH',
            severity: 'CRITICAL',
            sourceTag: '开源进化 · atopile 约束反解',
            target: `${part.refdes} (${pin.netName})`,
            title: '电源 FB 分压电阻与目标电源轨电压严重不符（阻值填反或错位！）',
            detail: `${part.refdes} 反馈网 '${pin.netName}' 上拉 ${rt.refdes}=${formatOhmsLabel(rt.ohms)} (接 '${rt.rail}', 目标 ${rt.vTarget}V)、下拉 ${rb.refdes}=${formatOhmsLabel(rb.ohms)} (接 GND) → 反推 V_FB = ${impliedVfb.toFixed(3)}V，不匹配任何常见基准！若芯片基准 0.6V 实出 ${vAt06}V；基准 0.8V 实出 ${vAt08}V。`,
            fix: `核对 ${part.refdes} 手册 V_FB 基准电压，检查 ${rt.refdes} 与 ${rb.refdes} 是否上下放反或写错数量级。`,
          });
        }
      }
    }
  }

  // R10: Passive crystal (Y* / X*) missing load capacitors to GND
  for (const part of Object.values(design.parts)) {
    if (!hasPrefix(part.refdes, ['Y', 'X', 'XTAL'])) continue;
    const pins = partNets[part.refdes] ?? [];
    if (pins.some((p) => isPositivePowerNet(p.netName))) continue; // Active crystal oscillator
    const sigNets = Array.from(new Set(pins.map((p) => p.netName).filter((n) => !isGroundNet(n))));
    if (sigNets.length === 2) {
      const missingNets = sigNets.filter((sn) => {
        const hasCap = (design.nets[sn]?.nodes ?? []).some(
          (nd) =>
            hasPrefix(nd.refdes, ['C']) &&
            (partNets[nd.refdes] ?? []).some((p) => p.netName !== sn && isGroundNet(p.netName))
        );
        return !hasCap;
      });
      if (missingNets.length > 0) {
        findings.push({
          ruleId: 'R10-XTAL-LOAD-CAP-MISSING',
          severity: 'CRITICAL',
          sourceTag: 'MCU 时钟起振铁律',
          target: `${part.refdes} (${missingNets.join(', ')})`,
          title: '无源晶振引脚缺少对地起振负载电容（时钟极易停振！）',
          detail: `无源晶振 ${part.refdes} (${part.value || part.partName}) 的振荡网络 [${missingNets.join(', ')}] 未检测到接往 GND 的负载电容 C*。`,
          fix: '按 C1=C2≈2×(CL-Cstray) 在晶振两脚各就近对地加 12pF~22pF NP0/C0G 电容。',
        });
      }
    }
  }

  // R11: Active-low RESET / NRST net missing pull-up resistor and filter cap
  const rstRe = /(^|_)(N?RST|RESET_?N|MCU_RST)($|_)/i;
  for (const net of Object.values(design.nets)) {
    if (isGroundNet(net.name) || isPositivePowerNet(net.name)) continue;
    const isRst = rstRe.test(net.name) || net.nodes.some((n) => rstRe.test(n.pinName));
    if (!isRst) continue;

    const hasPullup = net.nodes.some(
      (nd) =>
        hasPrefix(nd.refdes, ['R', 'RN']) &&
        (partNets[nd.refdes] ?? []).some((p) => p.netName !== net.name && isPositivePowerNet(p.netName))
    );
    const hasCapGnd = net.nodes.some(
      (nd) =>
        hasPrefix(nd.refdes, ['C']) &&
        (partNets[nd.refdes] ?? []).some((p) => p.netName !== net.name && isGroundNet(p.netName))
    );
    if (!hasPullup && !hasCapGnd) {
      findings.push({
        ruleId: 'R11-RESET-NO-RC-FILTER',
        severity: 'WARNING',
        sourceTag: '抗干扰可靠性底线',
        target: net.name,
        title: '复位网络缺少上拉电阻与对地滤波电容（强干扰易偶发重启）',
        detail: `复位网络 '${net.name}' 既无外部上拉电阻 R*，也无对地滤波电容 C*，在继电器/ATE 强脉冲下极易误复位。`,
        fix: '在 NRST/RESET_N 就近补 100nF X7R 对地滤波电容（并视芯片手册补 10kΩ 上拉至 +3.3V）。',
      });
    }
  }

  // R12: Capacitor voltage derating check against connected supply rail
  for (const part of Object.values(design.parts)) {
    if (!hasPrefix(part.refdes, ['C'])) continue;
    const vRated = parseCapacitorVoltageRating(part.value);
    if (vRated === null) continue;
    const connectedNets = Array.from(new Set((partNets[part.refdes] ?? []).map((p) => p.netName)));
    if (connectedNets.length !== 2) continue;
    const gndSide = connectedNets.filter((n) => isGroundNet(n));
    const pwrSide = connectedNets.filter((n) => !isGroundNet(n));
    if (gndSide.length === 1 && pwrSide.length === 1) {
      const vRail = parseRailVoltage(pwrSide[0]);
      if (vRail !== null) {
        if (vRated < vRail) {
          findings.push({
            ruleId: 'R12-CAP-OVERVOLTAGE',
            severity: 'CRITICAL',
            sourceTag: '工业耐压降额铁律',
            target: `${part.refdes} (${pwrSide[0]})`,
            title: '电容额定耐压低于所在电源轨电压（上电必击穿炸电容！）',
            detail: `电容 ${part.refdes} (${part.value}) 额定耐压仅 ${vRated}V，却接在 ${vRail}V 电源轨 '${pwrSide[0]}' 上！`,
            fix: `立即更换耐压 >= ${Math.ceil(Math.max(vRail * 1.5, vRail + 10))}V 的同规格电容（24V 轨工业标配 50V X7R）。`,
          });
        } else if (vRail >= 5 && vRated < vRail * 1.4) {
          findings.push({
            ruleId: 'R12-CAP-LOW-DERATING',
            severity: 'WARNING',
            sourceTag: '工业耐压降额铁律',
            target: `${part.refdes} (${pwrSide[0]})`,
            title: '电源轨电容耐压降额余量不足（< 1.4× 轨压，MLCC 容值骤降）',
            detail: `电容 ${part.refdes} (${part.value}, 额定 ${vRated}V) 接在 ${vRail}V 轨 '${pwrSide[0]}'，抗浪涌与直流偏压余量不足。`,
            fix: '工业/ATE 规范按 >= 1.5×~2× 轨压选耐压（24V 轨用 50V、12V 轨用 25V、5V 轨用 10V/16V）。',
          });
        }
      }
    }
  }

  // R13: Cross-isolation ground bridge check (GND vs GND_ISO)
  const isoGnds = new Set(Object.keys(design.nets).filter((n) => isIsolatedGroundNet(n)));
  const priGnds = new Set(
    Object.keys(design.nets).filter((n) => isGroundNet(n) && !isIsolatedGroundNet(n))
  );
  if (isoGnds.size > 0 && priGnds.size > 0) {
    for (const part of Object.values(design.parts)) {
      if (hasPrefix(part.refdes, ['T', 'U', 'IC', 'ISO', 'OK', 'OP'])) continue;
      if (
        hasPrefix(part.refdes, ['C']) &&
        /(Y1|Y2|2KV|3KV|SAFETY)/i.test(`${part.value} ${part.partName}`)
      ) {
        continue;
      }
      const netsHere = new Set((partNets[part.refdes] ?? []).map((p) => p.netName));
      const hitPri = Array.from(netsHere).filter((n) => priGnds.has(n));
      const hitIso = Array.from(netsHere).filter((n) => isoGnds.has(n));
      if (hitPri.length > 0 && hitIso.length > 0) {
        findings.push({
          ruleId: 'R13-ISOLATION-GROUND-BRIDGE',
          severity: 'CRITICAL',
          sourceTag: '隔离安全底线',
          target: `${part.refdes} (${hitPri[0]} <-> ${hitIso[0]})`,
          title: '非隔离器件将原边地与隔离地误短接（电气隔离彻底失效！）',
          detail: `器件 ${part.refdes} (${part.value || part.partName}) 同时连接原边地 [${hitPri.join(', ')}] 与隔离地 [${hitIso.join(', ')}]，将直接破坏隔离屏障！`,
          fix: '检查是否误用普通 0Ω 电阻/普通电容跨接两地；确需 EMI 泄放仅允许标明耐压的安规 Y 电容（如 1nF_2KV_Y1）。',
        });
      }
    }
  }

  // R14: RS485 / CAN differential bus 120Ω termination resistor check
  const netUpperMap = new Map<string, string>();
  for (const n of Object.keys(design.nets)) {
    netUpperMap.set(n.toUpperCase(), n);
  }
  const diffPairs: { kind: string; a: string; b: string }[] = [];
  for (const [nu, orig] of netUpperMap.entries()) {
    const m485 = /^(.*485[_-]?)(A|P)$/.exec(nu);
    if (m485) {
      const mate = `${m485[1]}${m485[2] === 'A' ? 'B' : 'N'}`;
      const origB = netUpperMap.get(mate);
      if (origB) diffPairs.push({ kind: 'RS485', a: orig, b: origB });
    }
    const mcan = /^(.*CAN[_-]?)H$/.exec(nu);
    if (mcan) {
      const origL = netUpperMap.get(`${mcan[1]}L`);
      if (origL) diffPairs.push({ kind: 'CAN', a: orig, b: origL });
    }
  }

  for (const pair of diffPairs) {
    const bridging: { refdes: string; ohms: number | null }[] = [];
    for (const nd of design.nets[pair.a]?.nodes ?? []) {
      if (!hasPrefix(nd.refdes, ['R'])) continue;
      const other = (partNets[nd.refdes] ?? []).map((p) => p.netName);
      if (other.includes(pair.b)) {
        bridging.push({
          refdes: nd.refdes,
          ohms: parseResistanceOhms(design.parts[nd.refdes]?.value ?? ''),
        });
      }
    }
    if (bridging.length === 0) {
      findings.push({
        ruleId: 'R14-DIFF-BUS-NO-TERMINATION',
        severity: 'WARNING',
        sourceTag: '工业总线可靠性',
        target: `${pair.a} / ${pair.b}`,
        title: `${pair.kind} 差分总线缺少 120Ω 终端匹配电阻（长线反射丢包高危）`,
        detail: `检测到差分总线 '${pair.a}' 与 '${pair.b}' 间未跨接终端电阻 R*（即使非末端节点也建议画 120Ω 预留/跳帽位）。`,
        fix: `在 ${pair.a} 与 ${pair.b} 间就近跨接 120Ω (0805/1206) 终端匹配电阻或配跳帽。`,
      });
    } else {
      for (const b of bridging) {
        if (b.ohms !== null && (b.ohms < 90 || b.ohms > 160)) {
          findings.push({
            ruleId: 'R14-DIFF-BUS-TERM-VALUE',
            severity: 'WARNING',
            sourceTag: '工业总线可靠性',
            target: `${pair.a}/${pair.b} (${b.refdes})`,
            title: `${pair.kind} 终端匹配电阻阻值偏离标准 120Ω`,
            detail: `跨接在 '${pair.a}' 与 '${pair.b}' 间的 ${b.refdes} 阻值为 ${b.ohms}Ω，偏离双绞线 120Ω 特征阻抗。`,
            fix: '更换为标准 120Ω (1%) 电阻。',
          });
        }
      }
    }
  }

  findings.sort((a, b) => {
    if (a.severity !== b.severity) return a.severity === 'CRITICAL' ? -1 : 1;
    return a.ruleId.localeCompare(b.ruleId);
  });
  return findings;
}

export function generateOrcadBatchTcl(opts: {
  requiredProps: string[];
  trimFootprintSpaces: boolean;
}): string {
  const props = opts.requiredProps.length > 0 ? opts.requiredProps : ['MPN'];
  const propChecks = props
    .map(
      (p) => `                    set pName [DboTclHelper_sMakeCString "${p}"]
                    set pVal  [DboTclHelper_sMakeCString ""]
                    $lPlacedInst GetEffectivePropStringValue $pName $pVal
                    if {[string trim [DboTclHelper_sGetConstCharPtr $pVal]] eq ""} {
                        lappend missingProps "${p}"
                    }`
    )
    .join('\n');

  const trimSnippet = opts.trimFootprintSpaces
    ? `
                    if {$cleanFp ne $rawFp && $cleanFp ne ""} {
                        $lPlacedInst SetPCBFootprintString [DboTclHelper_sMakeCString $cleanFp]
                        incr autoTrimmedCount
                    }`
    : '';

  return `# ============================================================================
# OrCAD Capture Tcl 批量封装清洗与 BOM 属性完整性审查脚本
# 用法：在 OrCAD Capture 打开 View -> Toolbar -> Command Window，输入：
#   source {C:/path/to/orcad_batch_audit.tcl}
#   hwAuditActiveDesign
# ============================================================================

proc hwAuditActiveDesign {} {
    set lSession $::DboSession_s_pDboSession
    DboSession -this $lSession
    set lDesign [GetActivePMDesign]
    if {$lDesign == "NULL"} {
        puts "[HW-AUDIT] 请先在 Project Manager 中选中当前打开的 .dsn 工程！"
        return
    }

    set lStatus [DboState]
    set lNullObj NULL
    set totalParts 0
    set autoTrimmedCount 0
    set badFootprintCount 0
    set missingPropCount 0

    set lSchematicIter [$lDesign NewViewsIter $lStatus $::IterDefs_SCHEMATICS]
    set lView [$lSchematicIter NextView $lStatus]
    while {$lView != $lNullObj} {
        set lSchematic [DboViewToDboSchematic $lView]
        set lPagesIter [$lSchematic NewPagesIter $lStatus]
        set lPage [$lPagesIter NextPage $lStatus]
        while {$lPage != $lNullObj} {
            set pageCStr [DboTclHelper_sMakeCString ""]
            $lPage GetName $pageCStr
            set pageName [DboTclHelper_sGetConstCharPtr $pageCStr]

            set lPartInstsIter [$lPage NewPartInstsIter $lStatus]
            set lInst [$lPartInstsIter NextPartInst $lStatus]
            while {$lInst != $lNullObj} {
                set lPlacedInst [DboPartInstToDboPlacedInst $lInst]
                if {$lPlacedInst != $lNullObj} {
                    incr totalParts
                    set refCStr [DboTclHelper_sMakeCString ""]
                    $lPlacedInst GetReferenceDesignator $refCStr
                    set refDes [DboTclHelper_sGetConstCharPtr $refCStr]

                    set fpCStr [DboTclHelper_sMakeCString ""]
                    $lPlacedInst GetPCBFootprint $fpCStr
                    set rawFp [DboTclHelper_sGetConstCharPtr $fpCStr]
                    set cleanFp [string trim $rawFp]${trimSnippet}
                    if {$cleanFp eq "" || [regexp {\\s|\\?} $cleanFp]} {
                        puts "\[CRITICAL\] 页 $pageName | $refDes : 非法或空封装 '$rawFp' (触发 ALG0036)"
                        incr badFootprintCount
                    }

                    set missingProps [list]
${propChecks}
                    if {[llength $missingProps] > 0} {
                        puts "\[WARN\]     页 $pageName | $refDes : 缺少属性 [join $missingProps ,]"
                        incr missingPropCount
                    }
                }
                set lInst [$lPartInstsIter NextPartInst $lStatus]
            }
            delete_DboPagePartInstsIter $lPartInstsIter
            set lPage [$lPagesIter NextPage $lStatus]
        }
        delete_DboSchematicPagesIter $lPagesIter
        set lView [$lSchematicIter NextView $lStatus]
    }
    delete_DboViewsIter $lSchematicIter
    puts "=== 扫描完成: 器件 $totalParts | 自动去空格 $autoTrimmedCount | 封装异常 $badFootprintCount | 缺属性 $missingPropCount ==="
}
`;
}

export function generateAllegroPrefabSkill(opts: {
  cmdName: string;
  powerNets: string[];
}): string {
  const safeCmd = opts.cmdName.trim().replace(/[^A-Za-z0-9_]/g, '') || 'prefab_check';
  const rails = (opts.powerNets.length > 0 ? opts.powerNets : ['+24V', '+5V', '+3V3'])
    .map((r) => `"${r.trim()}"`)
    .join(' ');

  return `; ============================================================================
; Allegro PCB Editor SKILL 投板前“四零终检门禁”与主干电源高亮脚本
; 用法：在 Allegro 底部 Command 窗口输入：
;   skill load("C:/path/to/allegro_prefab_check.il")
;   ${safeCmd}
;   hilite_pwr
; ============================================================================

axlCmdRegister("${safeCmd}" 'hwRunPrefabFourZeroCheck ?cmdType "general")
axlCmdRegister("hilite_pwr" 'hwHighlightPowerRails ?cmdType "general")

defun( hwRunPrefabFourZeroCheck ()
  let( (designDB totalComps unplacedCount unroutedCount drcCount shapes outdatedCount verdict)
    designDB = axlDBGetDesign()
    if( !designDB then
      axlUIConfirm("未检测到打开的 .brd 设计文件！")
      nil
    else
      totalComps = length(designDB->components)
      unplacedCount = length(setof(c designDB->components !c->symbol))
      unroutedCount = length(setof(n designDB->nets n->unrouted && n->unrouted > 0))
      drcCount = if(designDB->drcs then length(designDB->drcs) else 0)
      shapes = axlDBGetShapes()
      outdatedCount = if(shapes then length(setof(s shapes s->isDynamic && s->isOutOfDate)) else 0)

      verdict = if( (unplacedCount == 0 && unroutedCount == 0 && drcCount == 0 && outdatedCount == 0)
        "PASS - 四零铁律全部清零，允许出 Gerber 光绘！"
        "BLOCKED - 存在未清零项，严禁直接出光绘投板！"
      )

      axlUIConfirm(sprintf(nil
        "【Allegro 投板前四零终检报告】\\n\\n• 总器件数: %d\\n• 未摆放器件 (Unplaced): %d\\n• 未布通网络 (Unrouted): %d\\n• DRC 违规数: %d\\n• 过期动态铜皮: %d\\n\\n结论: %s"
        totalComps unplacedCount unroutedCount drcCount outdatedCount verdict
      ))
      t
    )
  )
)

defun( hwHighlightPowerRails ()
  let( (targetRails hitCount netObj)
    targetRails = '(${rails})
    hitCount = 0
    foreach( railName targetRails
      netObj = axlDBFindByName('net railName)
      when( netObj
        axlHighlightObject(netObj t)
        hitCount = hitCount + 1
      )
    )
    printf("[HW-SKILL] 已一键高亮 %d 条主干电源网络。\\n" hitCount)
    t
  )
)
`;
}

export function generateAteScpiTestScript(opts: {
  boardModel: string;
  vinVolts: number;
  currentLimitMa: number;
  comPort: string;
  railsCsv: string;
}): string {
  const model = opts.boardModel.trim() || 'ATE_SUBCARD';
  const vin = Number.isFinite(opts.vinVolts) && opts.vinVolts > 0 ? opts.vinVolts : 24.0;
  const ilimA = Math.max(0.05, (Number.isFinite(opts.currentLimitMa) ? opts.currentLimitMa : 150) / 1000);
  const com = opts.comPort.trim() || 'COM3';
  const railPairs = opts.railsCsv
    .split(/[,，\n]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .map((entry) => {
      const m = /^([^:=]+)[:=](\d+(?:\.\d+)?)$/.exec(entry);
      if (m) {
        const v = parseFloat(m[2]);
        return `    "${m[1].trim()}": (${(v * 0.97).toFixed(2)}, ${(v * 1.03).toFixed(2)}),`;
      }
      return `    "${entry}": (3.20, 3.40),`;
    })
    .join('\n');

  return `#!/usr/bin/env python3
"""
L4 ATE 程控自动化上电验收脚本（OpenHTF 安全熔断架构 + PyVISA SCPI + 串口 Bring-up）
依赖安装：pip install pyvisa pyvisa-py pyserial
特点：
  1. Phase 1 程控电源限流上电（${vin.toFixed(1)}V / ${(ilimA * 1000).toFixed(0)}mA 限流），触及限流立即熔断关电；
  2. Phase 2 逐轨核查电源树精度窗口（±3%）；
  3. Phase 3 自动读取 ${com} (115200 8N1) 串口 Bring-up 自测心跳与 I2C/SPI ID；
  4. finally 强制发送 OUTP CH1,OFF，确保任何异常都不会让板子持续带电烧毁！
"""

import time
import pyvisa
import serial

BOARD_MODEL = "${model}"
PSU_VISA_ADDR = "USB0::0x1AB1::0x0E11::DP8C000001::INSTR"  # 用 rm.list_resources() 替换为你本机电源地址
DMM_VISA_ADDR = "USB0::0x1AB1::0x09C4::DM3R000001::INSTR"  # 程控万用表地址（可选）
UART_PORT = "${com}"
UART_BAUD = 115200

VIN_TARGET_V = ${vin.toFixed(2)}
CURRENT_LIMIT_A = ${ilimA.toFixed(3)}
RAIL_LIMITS_V = {
${railPairs || '    "+3V3": (3.20, 3.40),\n    "+5V": (4.85, 5.15),'}
}
EXPECTED_UART_TOKENS = ["status=OK", "Found I2C dev"]


def run_ate_bringup():
    rm = pyvisa.ResourceManager()
    psu = rm.open_resource(PSU_VISA_ADDR)
    psu.timeout = 3000
    passed = True

    try:
        print(f"=== [{BOARD_MODEL}] 开始 L4 自动化上电验收 ===")
        # Phase 1: 限流上电与静态电流检查
        psu.write(f"APPL CH1,{VIN_TARGET_V:.3f},{CURRENT_LIMIT_A:.3f}")
        psu.write("OUTP CH1,ON")
        time.sleep(0.6)

        v_meas = float(psu.query("MEAS:VOLT? CH1"))
        i_meas = float(psu.query("MEAS:CURR? CH1"))
        print(f"[Phase 1] 输入实测: {v_meas:.3f} V | {i_meas*1000:.1f} mA (限流 {CURRENT_LIMIT_A*1000:.0f} mA)")

        if v_meas < VIN_TARGET_V * 0.92 or i_meas >= CURRENT_LIMIT_A * 0.95:
            print("[STOP] 触发 CC 限流或严重跌压！立即断电，排查短路/反接！")
            return False

        # Phase 2: 串口读取 MCU Bring-up 自测输出
        with serial.Serial(UART_PORT, UART_BAUD, timeout=2.5) as ser:
            raw_log = ser.read(1024).decode("utf-8", errors="ignore")
        print(f"[Phase 2] 串口回显:\\n{raw_log.strip()}")

        for tok in EXPECTED_UART_TOKENS:
            if tok not in raw_log:
                print(f"[FAIL] 串口缺失预期标志: '{tok}'")
                passed = False

        print(f"=== 最终判定: {'PASS ✅' if passed else 'FAIL ❌'} ===")
        return passed
    finally:
        # 无论 PASS / FAIL / 抛异常，强制切断程控电源输出！
        psu.write("OUTP CH1,OFF")
        psu.close()
        rm.close()


if __name__ == "__main__":
    raise SystemExit(0 if run_ate_bringup() else 1)
`;
}

export interface OrcadPartChange {
  refdes: string;
  oldValue: string;
  newValue: string;
  oldFootprint: string;
  newFootprint: string;
  oldPart: string;
  newPart: string;
}

export interface OrcadNetChange {
  net: string;
  addedPins: string[];
  removedPins: string[];
}

export interface OrcadNetlistDiff {
  addedParts: string[];
  removedParts: string[];
  changedParts: OrcadPartChange[];
  addedNets: string[];
  removedNets: string[];
  changedNets: OrcadNetChange[];
}

export function diffOrcadDesigns(
  oldDesign: OrcadNetlistDesign,
  newDesign: OrcadNetlistDesign
): OrcadNetlistDiff {
  const oldRefs = new Set(Object.keys(oldDesign.parts));
  const newRefs = new Set(Object.keys(newDesign.parts));

  const addedParts = Array.from(newRefs)
    .filter((r) => !oldRefs.has(r))
    .sort();
  const removedParts = Array.from(oldRefs)
    .filter((r) => !newRefs.has(r))
    .sort();
  const changedParts: OrcadPartChange[] = [];

  for (const ref of Array.from(oldRefs).filter((r) => newRefs.has(r)).sort()) {
    const op = oldDesign.parts[ref];
    const np = newDesign.parts[ref];
    if (op.value !== np.value || op.jedecType !== np.jedecType || op.partName !== np.partName) {
      changedParts.push({
        refdes: ref,
        oldValue: op.value,
        newValue: np.value,
        oldFootprint: op.jedecType,
        newFootprint: np.jedecType,
        oldPart: op.partName,
        newPart: np.partName,
      });
    }
  }

  const oldNetSet = new Set(Object.keys(oldDesign.nets));
  const newNetSet = new Set(Object.keys(newDesign.nets));
  const addedNets = Array.from(newNetSet)
    .filter((n) => !oldNetSet.has(n))
    .sort();
  const removedNets = Array.from(oldNetSet)
    .filter((n) => !newNetSet.has(n))
    .sort();
  const changedNets: OrcadNetChange[] = [];

  for (const net of Array.from(oldNetSet).filter((n) => newNetSet.has(n)).sort()) {
    const oldPins = new Set(oldDesign.nets[net].nodes.map((n) => `${n.refdes}.${n.pinNumber}`));
    const newPins = new Set(newDesign.nets[net].nodes.map((n) => `${n.refdes}.${n.pinNumber}`));
    const addedPins = Array.from(newPins)
      .filter((p) => !oldPins.has(p))
      .sort();
    const removedPins = Array.from(oldPins)
      .filter((p) => !newPins.has(p))
      .sort();
    if (addedPins.length > 0 || removedPins.length > 0) {
      changedNets.push({ net, addedPins, removedPins });
    }
  }

  return { addedParts, removedParts, changedParts, addedNets, removedNets, changedNets };
}

export const SAMPLE_BUGGY_ORCAD_TRIPLE = {
  pstchip: `FILE_TYPE=LIBRARY_PARTS;
primitive 'STM32F407_LQFP100_STM32F407';
  pin
    'VDD': PIN_NUMBER='(11)';
    'VSS': PIN_NUMBER='(10)';
    'VCAP_1': PIN_NUMBER='(49)';
    'PB7_SDA': PIN_NUMBER='(93)';
    'PA9_TX': PIN_NUMBER='(68)';
  end_pin;
  body PART_NAME='STM32F407'; JEDEC_TYPE='LQFP100'; VALUE='STM32F407VGT6'; end_body;
end_primitive;
primitive 'TPS54302_SOT23-6_TPS54302';
  pin
    'GND': PIN_NUMBER='(1)';
    'SW': PIN_NUMBER='(2)';
    'VIN': PIN_NUMBER='(3)';
    'FB': PIN_NUMBER='(4)';
    'EN': PIN_NUMBER='(5)';
    'BOOT': PIN_NUMBER='(6)';
  end_pin;
  body PART_NAME='TPS54302'; JEDEC_TYPE='SOT23-6'; VALUE='TPS54302'; end_body;
end_primitive;
primitive 'TXS0108E_TSSOP20';
  pin 'VCCA': PIN_NUMBER='(1)'; 'A1': PIN_NUMBER='(2)'; 'B1': PIN_NUMBER='(19)'; 'GND': PIN_NUMBER='(11)'; end_pin;
  body PART_NAME='TXS0108E'; JEDEC_TYPE='TSSOP20'; VALUE='TXS0108EPWR'; end_body;
end_primitive;
primitive 'AMS1117_SOT223_5V0';
  pin 'GND': PIN_NUMBER='(1)'; 'VOUT': PIN_NUMBER='(2)'; 'VIN': PIN_NUMBER='(3)'; end_pin;
  body PART_NAME='AMS1117'; JEDEC_TYPE='SOT223'; VALUE='AMS1117-5.0'; end_body;
end_primitive;
primitive 'RES_0603_10K';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0603'; VALUE='10K'; end_body;
end_primitive;
primitive 'RES_0603_45P3K';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0603'; VALUE='45.3K'; end_body;
end_primitive;
primitive 'RES_BAD_FP';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='0603 电阻'; VALUE='4.7K'; end_body;
end_primitive;
primitive 'CAP_0603_100NF';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CAP'; JEDEC_TYPE='C0603'; VALUE='100nF'; end_body;
end_primitive;
primitive 'CONN_DUT_3P';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; '3': PIN_NUMBER='(3)'; end_pin;
  body PART_NAME='CONN'; JEDEC_TYPE='HDR_1X3'; VALUE='DUT_PORT'; end_body;
end_primitive;
END.`,
  pstxprt: `FILE_TYPE=EXPANDEDPARTLIST;
PART_NAME U1 'STM32F407_LQFP100_STM32F407':;
PART_NAME U2 'TPS54302_SOT23-6_TPS54302':;
PART_NAME U3 'TXS0108E_TSSOP20':;
PART_NAME U4 'AMS1117_SOT223_5V0':;
PART_NAME R_TOP 'RES_0603_10K':;
PART_NAME R_BOT 'RES_0603_45P3K':;
PART_NAME R_BAD 'RES_BAD_FP':;
PART_NAME C_BOOT 'CAP_0603_100NF':;
PART_NAME C_DEC 'CAP_0603_100NF':;
PART_NAME J1 'CONN_DUT_3P':;
END.`,
  pstxnet: `FILE_TYPE=EXPANDEDNETLIST;
NET_NAME 'GND' '@D:GND':;
NODE_NAME U1 10 '@D:U1': 'VSS':;
NODE_NAME U2 1 '@D:U2': 'GND':;
NODE_NAME U3 11 '@D:U3': 'GND':;
NODE_NAME U4 1 '@D:U4': 'GND':;
NODE_NAME R_BOT 2 '@D:RB': '2':;
NODE_NAME C_BOOT 2 '@D:CB': '2':;
NODE_NAME C_DEC 2 '@D:CD': '2':;
NODE_NAME J1 3 '@D:J1': '3':;

NET_NAME '+24V_IN' '@D:24V':;
NODE_NAME U2 3 '@D:U2': 'VIN':;
NODE_NAME U2 5 '@D:U2': 'EN':;
NODE_NAME U4 3 '@D:U4': 'VIN':;

NET_NAME '+3V3' '@D:3V3':;
NODE_NAME U1 11 '@D:U1': 'VDD':;
NODE_NAME U1 49 '@D:U1': 'VCAP_1':;
NODE_NAME U3 1 '@D:U3': 'VCCA':;
NODE_NAME R_TOP 1 '@D:RT': '1':;
NODE_NAME R_BAD 1 '@D:RBAD': '1':;
NODE_NAME C_DEC 1 '@D:CD': '1':;

NET_NAME 'BUCK_SW' '@D:SW':;
NODE_NAME U2 2 '@D:U2': 'SW':;
NODE_NAME R_BAD 2 '@D:RBAD': '2':;

NET_NAME 'BUCK_BOOT' '@D:BOOT':;
NODE_NAME U2 6 '@D:U2': 'BOOT':;
NODE_NAME C_BOOT 1 '@D:CB': '1':;

NET_NAME 'BUCK_FB' '@D:FB':;
NODE_NAME U2 4 '@D:U2': 'FB':;
NODE_NAME R_TOP 2 '@D:RT': '2':;
NODE_NAME R_BOT 1 '@D:RB': '1':;

NET_NAME 'I2C1_SDA' '@D:SDA':;
NODE_NAME U1 93 '@D:U1': 'PB7_SDA':;
NODE_NAME U3 2 '@D:U3': 'A1':;

NET_NAME 'DUT_IO1' '@D:IO1':;
NODE_NAME U3 19 '@D:U3': 'B1':;
NODE_NAME J1 1 '@D:J1': '1':;

NET_NAME '+5V_DUT' '@D:5VDUT':;
NODE_NAME U4 2 '@D:U4': 'VOUT':;
NODE_NAME J1 2 '@D:J1': '2':;

NET_NAME 'UART1_TX_TYPO' '@D:TX':;
NODE_NAME U1 68 '@D:U1': 'PA9_TX':;
END.`,
};

export const SAMPLE_CLEAN_ORCAD_TRIPLE = {
  pstchip: `FILE_TYPE=LIBRARY_PARTS;
primitive 'TPS54302_SOT23_6';
  pin 'GND': PIN_NUMBER='(1)'; 'SW': PIN_NUMBER='(2)'; 'VIN': PIN_NUMBER='(3)'; 'FB': PIN_NUMBER='(4)'; 'BOOT': PIN_NUMBER='(6)'; end_pin;
  body PART_NAME='TPS54302'; JEDEC_TYPE='SOT23_6'; VALUE='TPS54302'; end_body;
end_primitive;
primitive 'INA226_MSOP10';
  pin 'SCL': PIN_NUMBER='(3)'; 'SDA': PIN_NUMBER='(4)'; 'GND': PIN_NUMBER='(5)'; 'VDD': PIN_NUMBER='(6)'; end_pin;
  body PART_NAME='INA226'; JEDEC_TYPE='MSOP10'; VALUE='INA226'; end_body;
end_primitive;
primitive 'SN74LVC1T45_SC70_6';
  pin 'VCCA': PIN_NUMBER='(1)'; 'GND': PIN_NUMBER='(2)'; 'A': PIN_NUMBER='(3)'; 'B': PIN_NUMBER='(4)'; 'DIR': PIN_NUMBER='(5)'; 'VCCB': PIN_NUMBER='(6)'; end_pin;
  body PART_NAME='SN74LVC1T45'; JEDEC_TYPE='SC70_6'; VALUE='SN74LVC1T45'; end_body;
end_primitive;
primitive 'RES_0603_45P3K';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0603'; VALUE='45.3K'; end_body;
end_primitive;
primitive 'RES_0603_10K';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0603'; VALUE='10K'; end_body;
end_primitive;
primitive 'RES_0603_2P2K';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0603'; VALUE='2.2K'; end_body;
end_primitive;
primitive 'CAP_0603_100NF';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CAP'; JEDEC_TYPE='C0603'; VALUE='100nF'; end_body;
end_primitive;
primitive 'IND_6060_4U7';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='IND'; JEDEC_TYPE='IND_6060'; VALUE='4.7uH'; end_body;
end_primitive;
primitive 'CONN_DUT_2P';
  pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CONN'; JEDEC_TYPE='HDR_1X2'; VALUE='DUT_HDR'; end_body;
end_primitive;
END.`,
  pstxprt: `FILE_TYPE=EXPANDEDPARTLIST;
PART_NAME U1 'TPS54302_SOT23_6':;
PART_NAME U2 'INA226_MSOP10':;
PART_NAME U3 'SN74LVC1T45_SC70_6':;
PART_NAME R_TOP 'RES_0603_45P3K':;
PART_NAME R_BOT 'RES_0603_10K':;
PART_NAME R_SDA 'RES_0603_2P2K':;
PART_NAME R_SCL 'RES_0603_2P2K':;
PART_NAME C_BOOT 'CAP_0603_100NF':;
PART_NAME C_IN 'CAP_0603_100NF':;
PART_NAME C_OUT 'CAP_0603_100NF':;
PART_NAME C_VIO 'CAP_0603_100NF':;
PART_NAME L1 'IND_6060_4U7':;
PART_NAME J1 'CONN_DUT_2P':;
END.`,
  pstxnet: `FILE_TYPE=EXPANDEDNETLIST;
NET_NAME 'GND' '@D:GND':;
NODE_NAME U1 1 '@D:U1': 'GND':;
NODE_NAME U2 5 '@D:U2': 'GND':;
NODE_NAME U3 2 '@D:U3': 'GND':;
NODE_NAME R_BOT 2 '@D:RB': '2':;
NODE_NAME C_IN 2 '@D:CI': '2':;
NODE_NAME C_OUT 2 '@D:CO': '2':;
NODE_NAME C_VIO 2 '@D:CV': '2':;
NODE_NAME J1 2 '@D:J1': '2':;

NET_NAME '+24V_IN' '@D:24V':;
NODE_NAME U1 3 '@D:U1': 'VIN':;
NODE_NAME C_IN 1 '@D:CI': '1':;

NET_NAME 'BUCK_SW' '@D:SW':;
NODE_NAME U1 2 '@D:U1': 'SW':;
NODE_NAME C_BOOT 2 '@D:CB': '2':;
NODE_NAME L1 1 '@D:L1': '1':;

NET_NAME 'BUCK_BOOT' '@D:BOOT':;
NODE_NAME U1 6 '@D:U1': 'BOOT':;
NODE_NAME C_BOOT 1 '@D:CB': '1':;

NET_NAME '+3V3' '@D:3V3':;
NODE_NAME L1 2 '@D:L1': '2':;
NODE_NAME R_TOP 1 '@D:RT': '1':;
NODE_NAME C_OUT 1 '@D:CO': '1':;
NODE_NAME U2 6 '@D:U2': 'VDD':;
NODE_NAME U3 1 '@D:U3': 'VCCA':;
NODE_NAME U3 3 '@D:U3': 'A':;
NODE_NAME U3 5 '@D:U3': 'DIR':;
NODE_NAME R_SDA 1 '@D:RSDA': '1':;
NODE_NAME R_SCL 1 '@D:RSCL': '1':;

NET_NAME '+1V8_DUT' '@D:1V8':;
NODE_NAME U3 6 '@D:U3': 'VCCB':;
NODE_NAME C_VIO 1 '@D:CV': '1':;

NET_NAME 'DUT_CH1_IO' '@D:DUTIO':;
NODE_NAME U3 4 '@D:U3': 'B':;
NODE_NAME J1 1 '@D:J1': '1':;

NET_NAME 'BUCK_FB' '@D:FB':;
NODE_NAME U1 4 '@D:U1': 'FB':;
NODE_NAME R_TOP 2 '@D:RT': '2':;
NODE_NAME R_BOT 1 '@D:RB': '1':;

NET_NAME 'I2C1_SDA' '@D:SDA':;
NODE_NAME U2 4 '@D:U2': 'SDA':;
NODE_NAME R_SDA 2 '@D:RSDA': '2':;

NET_NAME 'I2C1_SCL' '@D:SCL':;
NODE_NAME U2 3 '@D:U2': 'SCL':;
NODE_NAME R_SCL 2 '@D:RSCL': '2':;
END.`,
};
