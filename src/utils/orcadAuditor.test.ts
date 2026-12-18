import { describe, it, expect } from 'vitest';
import { LEVEL_ZERO_BOM, LEVEL_ZERO_NETLIST_SAMPLE } from '../data/levelZeroBom';
import {
  SAMPLE_BUGGY_ORCAD_TRIPLE,
  SAMPLE_CLEAN_ORCAD_TRIPLE,
  auditOrcadDesign,
  diffOrcadDesigns,
  generateAllegroPrefabSkill,
  generateAteScpiTestScript,
  generateOrcadBatchTcl,
  getOrcadAuditScope,
  getOrcadRuleStatuses,
  parseCapacitorVoltageRating,
  parseOrcadNetlist,
  parseRailVoltage,
  parseResistanceOhms,
  solveE96FeedbackDivider,
} from './orcadAuditor';

describe('orcadAuditor browser-local hardware automation engine', () => {
  it('parses engineering resistance strings and supply rail voltages accurately', () => {
    expect(parseResistanceOhms('4K7')).toBe(4700);
    expect(parseResistanceOhms('45.3K')).toBe(45300);
    expect(parseResistanceOhms('100R')).toBe(100);
    expect(parseResistanceOhms('DNP')).toBeNull();

    expect(parseRailVoltage('+3V3_MCU')).toBe(3.3);
    expect(parseRailVoltage('VCC_5V')).toBe(5);
    expect(parseRailVoltage('+24V_IN')).toBe(24);
    expect(parseRailVoltage('P3V3')).toBe(3.3);
    expect(parseRailVoltage('P24V')).toBe(24);
    expect(parseRailVoltage('VCC3V3')).toBe(3.3);
    expect(parseRailVoltage('AVDD_3V3')).toBe(3.3);
    expect(parseRailVoltage('DVDD_1V8')).toBe(1.8);
    expect(parseRailVoltage('I2C1_3V3_SDA')).toBeNull();
    expect(parseRailVoltage('GND')).toBeNull();
  });

  it('catches all 8 planted electrical & ATE bugs in SAMPLE_BUGGY_ORCAD_TRIPLE', () => {
    const design = parseOrcadNetlist(SAMPLE_BUGGY_ORCAD_TRIPLE);
    const findings = auditOrcadDesign(design);
    const ruleIds = new Set(findings.map((f) => f.ruleId));

    expect(ruleIds.has('R01-FOOTPRINT-INVALID')).toBe(true);
    expect(ruleIds.has('R02-SINGLE-NODE-NET')).toBe(true);
    expect(ruleIds.has('R03-VCAP-SHORTED-TO-POWER')).toBe(true);
    expect(ruleIds.has('R04-I2C-MISSING-PULLUP')).toBe(true);
    expect(ruleIds.has('R06-ATE-AUTO-LEVEL-SHIFTER')).toBe(true);
    expect(ruleIds.has('R07-DUT-LDO-BACKFEED')).toBe(true);
    expect(ruleIds.has('R08-BOOTSTRAP-CAP-TO-GND')).toBe(true);
    expect(ruleIds.has('R09-FB-DIVIDER-MISMATCH')).toBe(true);
  });

  it('passes SAMPLE_CLEAN_ORCAD_TRIPLE with zero false positives', () => {
    const design = parseOrcadNetlist(SAMPLE_CLEAN_ORCAD_TRIPLE);
    const findings = auditOrcadDesign(design);
    expect(findings).toHaveLength(0);
  });

  it('solves optimal E96 feedback divider resistor pairs within 0.5% accuracy', () => {
    const pairs = solveE96FeedbackDivider(3.3, 0.596, 30, 400, 3);
    expect(pairs.length).toBeGreaterThanOrEqual(1);
    expect(Math.abs(pairs[0].errorPct)).toBeLessThan(0.5);
  });

  it('generates valid OrCAD DBO Tcl and Allegro SKILL automation scripts', () => {
    const tcl = generateOrcadBatchTcl({
      requiredProps: ['MPN', 'Voltage'],
      trimFootprintSpaces: true,
    });
    expect(tcl).toContain('DboSession_s_pDboSession');
    expect(tcl).toContain('SetPCBFootprintString');

    const skill = generateAllegroPrefabSkill({
      cmdName: 'prefab_check',
      powerNets: ['+24V', '+3V3'],
    });
    expect(skill).toContain('axlCmdRegister("prefab_check"');
    expect(skill).toContain('axlDBGetDesign()');

    const scpi = generateAteScpiTestScript({
      boardModel: 'ATE_24V_CARD',
      vinVolts: 24,
      currentLimitMa: 150,
      comPort: 'COM4',
      railsCsv: '+3V3=3.3, +5V=5.0',
    });
    expect(scpi).toContain('OUTP CH1,OFF');
    expect(scpi).toContain('COM4');
  });

  it('catches passive crystal missing load capacitors (R10) and floating NRST (R11)', () => {
    const design = parseOrcadNetlist({
      pstchip: `FILE_TYPE=LIBRARY_PARTS;
primitive 'MCU'; pin 'OSC_IN': PIN_NUMBER='(5)'; 'OSC_OUT': PIN_NUMBER='(6)'; 'NRST': PIN_NUMBER='(7)'; end_pin;
  body PART_NAME='STM32'; JEDEC_TYPE='LQFP48'; VALUE='STM32F103'; end_body; end_primitive;
primitive 'XTAL'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='XTAL'; JEDEC_TYPE='HC49S'; VALUE='8MHz'; end_body; end_primitive;
primitive 'TP'; pin '1': PIN_NUMBER='(1)'; end_pin;
  body PART_NAME='TP'; JEDEC_TYPE='TP1'; VALUE='TP'; end_body; end_primitive;
END.`,
      pstxprt: `FILE_TYPE=EXPANDEDPARTLIST;
PART_NAME U1 'MCU':; PART_NAME Y1 'XTAL':; PART_NAME TP1 'TP':; END.`,
      pstxnet: `FILE_TYPE=EXPANDEDNETLIST;
NET_NAME 'HSE_IN' '@D:1':; NODE_NAME U1 5 '@D:U1': 'OSC_IN':; NODE_NAME Y1 1 '@D:Y1': '1':;
NET_NAME 'HSE_OUT' '@D:2':; NODE_NAME U1 6 '@D:U1': 'OSC_OUT':; NODE_NAME Y1 2 '@D:Y1': '2':;
NET_NAME 'MCU_NRST' '@D:3':; NODE_NAME U1 7 '@D:U1': 'NRST':; NODE_NAME TP1 1 '@D:TP1': '1':;
END.`,
    });
    const ruleIds = new Set(auditOrcadDesign(design).map((f) => f.ruleId));
    expect(ruleIds.has('R10-XTAL-LOAD-CAP-MISSING')).toBe(true);
    expect(ruleIds.has('R11-RESET-NO-RC-FILTER')).toBe(true);
  });

  it('catches R12 cap derating, R13 isolation ground bridge, R14 diff bus & diffs revisions', () => {
    expect(parseCapacitorVoltageRating('10uF_25V')).toBe(25);
    expect(parseCapacitorVoltageRating('100nF/16V')).toBe(16);
    expect(parseCapacitorVoltageRating('100nF')).toBeNull();

    const chip = `FILE_TYPE=LIBRARY_PARTS;
primitive 'C16V'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CAP'; JEDEC_TYPE='C0805'; VALUE='10uF_16V'; end_body; end_primitive;
primitive 'C25V'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CAP'; JEDEC_TYPE='C0805'; VALUE='10uF_25V'; end_body; end_primitive;
primitive 'R0'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0603'; VALUE='0R'; end_body; end_primitive;
primitive 'SP3485'; pin 'A': PIN_NUMBER='(6)'; 'B': PIN_NUMBER='(7)'; 'GND': PIN_NUMBER='(5)'; end_pin;
  body PART_NAME='SP3485'; JEDEC_TYPE='SOIC8'; VALUE='SP3485'; end_body; end_primitive;
primitive 'J2'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CONN'; JEDEC_TYPE='HDR2'; VALUE='HDR2'; end_body; end_primitive;
END.`;
    const revA = parseOrcadNetlist({
      pstchip: chip,
      pstxprt: `FILE_TYPE=EXPANDEDPARTLIST;
PART_NAME C1 'C16V':; PART_NAME C2 'C25V':; PART_NAME R_BR 'R0':; PART_NAME U1 'SP3485':; PART_NAME J1 'J2':; END.`,
      pstxnet: `FILE_TYPE=EXPANDEDNETLIST;
NET_NAME 'GND' '@D:1':; NODE_NAME C1 2 '@D:C1': '2':; NODE_NAME C2 2 '@D:C2': '2':; NODE_NAME R_BR 1 '@D:RB': '1':;
NET_NAME 'GND_ISO' '@D:2':; NODE_NAME R_BR 2 '@D:RB': '2':; NODE_NAME U1 5 '@D:U1': 'GND':;
NET_NAME '+24V_IN' '@D:3':; NODE_NAME C1 1 '@D:C1': '1':; NODE_NAME C2 1 '@D:C2': '1':;
NET_NAME 'RS485_A' '@D:4':; NODE_NAME U1 6 '@D:U1': 'A':; NODE_NAME J1 1 '@D:J1': '1':;
NET_NAME 'RS485_B' '@D:5':; NODE_NAME U1 7 '@D:U1': 'B':; NODE_NAME J1 2 '@D:J1': '2':;
END.`,
    });
    const ids = new Set(auditOrcadDesign(revA).map((f) => f.ruleId));
    expect(ids.has('R12-CAP-OVERVOLTAGE')).toBe(true);
    expect(ids.has('R12-CAP-LOW-DERATING')).toBe(true);
    expect(ids.has('R13-ISOLATION-GROUND-BRIDGE')).toBe(true);
    expect(ids.has('R14-DIFF-BUS-NO-TERMINATION')).toBe(true);

    const revB = parseOrcadNetlist({
      pstchip: chip,
      pstxprt: `FILE_TYPE=EXPANDEDPARTLIST;
PART_NAME C1 'C25V':; PART_NAME C2 'C25V':; PART_NAME U1 'SP3485':; PART_NAME J1 'J2':; END.`,
      pstxnet: `FILE_TYPE=EXPANDEDNETLIST;
NET_NAME 'GND' '@D:1':; NODE_NAME C1 2 '@D:C1': '2':; NODE_NAME C2 2 '@D:C2': '2':;
NET_NAME 'GND_ISO' '@D:2':; NODE_NAME U1 5 '@D:U1': 'GND':;
NET_NAME '+24V_IN' '@D:3':; NODE_NAME C1 1 '@D:C1': '1':; NODE_NAME C2 1 '@D:C2': '1':;
NET_NAME 'RS485_A' '@D:4':; NODE_NAME U1 6 '@D:U1': 'A':; NODE_NAME J1 1 '@D:J1': '1':;
NET_NAME 'RS485_B' '@D:5':; NODE_NAME U1 7 '@D:U1': 'B':; NODE_NAME J1 2 '@D:J1': '2':;
END.`,
    });
    const diff = diffOrcadDesigns(revA, revB);
    expect(diff.removedParts).toEqual(['R_BR']);
    expect(diff.changedParts.map((c) => c.refdes)).toEqual(['C1']);
    expect(diff.changedNets.length).toBe(2);
  });

  it('rejects empty or unparseable pstxnet.dat and marks all 14 rules as not_checked', () => {
    for (const badNet of ['', 'FILE_TYPE=EXPANDEDNETLIST;\nEND.', 'NET_NAME \'EMPTY\' \'@D:E\':;\nEND.']) {
      const design = parseOrcadNetlist({
        pstchip: SAMPLE_CLEAN_ORCAD_TRIPLE.pstchip,
        pstxprt: SAMPLE_CLEAN_ORCAD_TRIPLE.pstxprt,
        pstxnet: badNet,
      });
      expect(getOrcadAuditScope(design).ready).toBe(false);
      const findings = auditOrcadDesign(design);
      expect(findings).toHaveLength(1);
      expect(findings[0].ruleId).toBe('R00-NETLIST-INVALID');
      const statuses = getOrcadRuleStatuses(design, findings);
      expect(statuses).toHaveLength(14);
      expect(statuses.every((s) => s.status === 'not_checked')).toBe(true);
    }
  });

  it('contrasts TPS54302 45.3K (pass) vs 31.6K (2.479V mismatch) and flags unknown or OUT-referenced refs', () => {
    const clean = parseOrcadNetlist(SAMPLE_CLEAN_ORCAD_TRIPLE);
    expect(auditOrcadDesign(clean)).toHaveLength(0);

    // 0.596 * (1 + 31.6 / 10) = 2.47936 V vs 3.3 V -> must flag R09-FB-DIVIDER-MISMATCH
    const wrong31p6 = parseOrcadNetlist({
      ...SAMPLE_CLEAN_ORCAD_TRIPLE,
      pstchip: SAMPLE_CLEAN_ORCAD_TRIPLE.pstchip.replace("VALUE='45.3K'", "VALUE='31.6K'"),
    });
    const wrongFindings = auditOrcadDesign(wrong31p6);
    expect(wrongFindings).toHaveLength(1);
    expect(wrongFindings[0].ruleId).toBe('R09-FB-DIVIDER-MISMATCH');
    expect(wrongFindings[0].detail).toContain('2.479 V');

    // LMR36015 (V_FB = 1.0 V): 40.2K / 10K -> 5.02 V on +5V rail -> pass
    const lmrPass = parseOrcadNetlist({
      pstchip: `FILE_TYPE=LIBRARY_PARTS;
primitive 'LMR36015_WSON12'; pin 'GND': PIN_NUMBER='(1)'; 'FB': PIN_NUMBER='(4)'; end_pin;
  body PART_NAME='LMR36015'; JEDEC_TYPE='WSON12'; VALUE='LMR36015'; end_body; end_primitive;
primitive 'RT'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0603'; VALUE='40.2K'; end_body; end_primitive;
primitive 'RB'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='RES'; JEDEC_TYPE='R0603'; VALUE='10K'; end_body; end_primitive;
primitive 'C1'; pin '1': PIN_NUMBER='(1)'; '2': PIN_NUMBER='(2)'; end_pin;
  body PART_NAME='CAP'; JEDEC_TYPE='C0603'; VALUE='10uF_16V'; end_body; end_primitive;
END.`,
      pstxprt: `FILE_TYPE=EXPANDEDPARTLIST;
PART_NAME U1 'LMR36015_WSON12':; PART_NAME R1 'RT':; PART_NAME R2 'RB':; PART_NAME C1 'C1':; END.`,
      pstxnet: `FILE_TYPE=EXPANDEDNETLIST;
NET_NAME 'GND' '@D:G':; NODE_NAME U1 1 '@D:U1': 'GND':; NODE_NAME R2 2 '@D:R2': '2':; NODE_NAME C1 2 '@D:C1': '2':;
NET_NAME '+5V' '@D:5':; NODE_NAME R1 1 '@D:R1': '1':; NODE_NAME C1 1 '@D:C1': '1':;
NET_NAME 'FB_NET' '@D:F':; NODE_NAME U1 4 '@D:U1': 'FB':; NODE_NAME R1 2 '@D:R1': '2':; NODE_NAME R2 1 '@D:R2': '1':;
END.`,
    });
    expect(auditOrcadDesign(lmrPass)).toHaveLength(0);

    // Unknown chip and OUT-referenced LM317 must emit R09-FB-REFERENCE-UNKNOWN (never fake-pass)
    for (const part of ['MYSTERY_BUCK', 'LM317']) {
      const unknown = parseOrcadNetlist({
        ...SAMPLE_CLEAN_ORCAD_TRIPLE,
        pstchip: SAMPLE_CLEAN_ORCAD_TRIPLE.pstchip.replace(/TPS54302/g, part),
        pstxprt: SAMPLE_CLEAN_ORCAD_TRIPLE.pstxprt.replace(/TPS54302/g, part),
      });
      const ids = auditOrcadDesign(unknown).map((f) => f.ruleId);
      expect(ids).toContain('R09-FB-REFERENCE-UNKNOWN');
    }

    // Per-rule status accuracy on SAMPLE_CLEAN_ORCAD_TRIPLE
    const statuses = new Map(getOrcadRuleStatuses(clean).map((s) => [s.code, s.status]));
    expect(statuses.get('R01')).toBe('checked');
    expect(statuses.get('R04')).toBe('checked');
    expect(statuses.get('R09')).toBe('checked');
    expect(statuses.get('R10')).toBe('not_applicable');
    expect(statuses.get('R12')).toBe('not_checked'); // caps in clean sample omit voltage ratings
    expect(statuses.get('R14')).toBe('not_applicable');
  });

  it('uses TI INA226 DGS (MSOP-10) pin numbers 4=SDA, 5=SCL, 6=VS, 7=GND in clean sample', () => {
    const clean = parseOrcadNetlist(SAMPLE_CLEAN_ORCAD_TRIPLE);
    const prim = clean.primitives['INA226_MSOP10'];
    expect(prim.pinsByNum['4']?.logicalName).toBe('SDA');
    expect(prim.pinsByNum['5']?.logicalName).toBe('SCL');
    expect(prim.pinsByNum['6']?.logicalName).toBe('VS');
    expect(prim.pinsByNum['7']?.logicalName).toBe('GND');
    expect(clean.nets['I2C1_SDA'].nodes.some((n) => n.refdes === 'U2' && n.pinNumber === '4')).toBe(true);
    expect(clean.nets['I2C1_SCL'].nodes.some((n) => n.refdes === 'U2' && n.pinNumber === '5')).toBe(true);
    expect(clean.nets['+3V3'].nodes.some((n) => n.refdes === 'U2' && n.pinNumber === '6')).toBe(true);
    expect(clean.nets['GND'].nodes.some((n) => n.refdes === 'U2' && n.pinNumber === '7')).toBe(true);
  });

  it('audits Level 0 18-part reference netlist with zero CRITICAL and the expected R07 backfeed note', () => {
    const design = parseOrcadNetlist(LEVEL_ZERO_NETLIST_SAMPLE);
    expect(Object.keys(design.parts).sort()).toEqual(LEVEL_ZERO_BOM.map((p) => p.ref).sort());
    const findings = auditOrcadDesign(design);
    expect(findings.filter((f) => f.severity === 'CRITICAL')).toHaveLength(0);
    expect(findings.map((f) => f.ruleId)).toEqual(['R07-DUT-LDO-BACKFEED']);
  });
});
