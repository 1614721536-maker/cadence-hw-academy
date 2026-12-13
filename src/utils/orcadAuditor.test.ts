import { describe, it, expect } from 'vitest';
import {
  SAMPLE_BUGGY_ORCAD_TRIPLE,
  SAMPLE_CLEAN_ORCAD_TRIPLE,
  auditOrcadDesign,
  generateAllegroPrefabSkill,
  generateAteScpiTestScript,
  generateOrcadBatchTcl,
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
});
