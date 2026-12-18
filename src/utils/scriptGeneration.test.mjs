import { describe, expect, it } from 'vitest';
import { spawnSync } from 'node:child_process';
import { generateAteScpiTestScript, generateOrcadBatchTcl } from './orcadAuditor';

const fields = {
  boardModel: '板卡 "A" \\ Rev 2',
  vinVolts: 3.305,
  currentLimitMa: 10,
  comPort: 'COM3',
  railsCsv: '+3V3=3.3, +1V8=1.8',
};

describe('ATE script validation', () => {
  it('preserves low current limits and millivolt precision', () => {
    const script = generateAteScpiTestScript(fields);
    expect(script).toContain('VIN_TARGET_V = 3.305');
    expect(script).toContain('CURRENT_LIMIT_A = 0.010');
    expect(script).toContain(JSON.stringify(fields.boardModel));
    expect(script).not.toMatch(/\bimport (?:pyvisa|serial)\b|open_resource|PASS/);
  });

  it('rejects out-of-range, imprecise, empty or incomplete input rather than guessing', () => {
    for (const [field, values] of Object.entries({
      vinVolts: [0, -1, NaN, Infinity, '', '5V', '1e1', '0.0001', 5.1234, 30.001],
      currentLimitMa: [0, -1, NaN, Infinity, '', '3.1', 0.9, '100mA', 3001],
      boardModel: [' ', 'two\nlines'],
      comPort: ['', 'COM0', 'unbound'],
      railsCsv: ['', 'net', 'a=3,', 'a=3,A=5', 'a=0', 'a=1.1234', '=5', 'a=something'],
    })) {
      for (const value of values) {
        expect(() => generateAteScpiTestScript({ ...fields, [field]: value })).toThrow(RangeError);
      }
    }
  });
});

// Exercise the downloaded artifacts offline with standard-library interpreters when installed.
// Isolated mode and -S exclude third-party drivers. No device addresses or real adapters.
const python = process.platform === 'win32' ? 'python' : 'python3';
function run(source, ...args) {
  return spawnSync(python, ['-I', '-S', '-X', 'utf8', '-', ...args], {
    input: source, encoding: 'utf8', timeout: 4000,
  });
}
const hasPython = run('import sys; assert sys.version_info >= (3, 7)').status === 0;
const hasTcl = hasPython && run('import tkinter; tkinter.Tcl()').status === 0;

describe('offline script execution', () => {
  it.skipIf(!hasPython)('executes every simulation, stops on faults and distinguishes missing evidence', () => {
    const source = generateAteScpiTestScript(fields);
    for (const [name, status, marker] of [
      ['nominal', 0, '[范围内] +1V8'],
      ['overcurrent', 1, '接近限流'],
      ['unverified', 2, '未核对'],
      ['timeout', 1, '模拟通信超时'],
      ['missing-rail', 2, '[未测] +3V3'],
      ['low-rail', 1, '[异常] +3V3'],
      ['no-uart', 2, '未读到串口信息'],
    ]) {
      const result = run(source, ...(name === 'nominal' ? [] : ['--case', name]));
      expect(result.stderr).toBe('');
      expect(result.status).toBe(status);
      expect(result.stdout).toContain('[离线模拟]');
      expect(result.stdout).toContain('APPL CH1,3.305,0.010');
      expect(result.stdout).toContain(marker);
      expect(result.stdout.includes('OUTP CH1,ON')).toBe(name !== 'unverified');
      expect(result.stdout.match(/OUTP CH1,OFF/g)).toHaveLength(2);
      expect(result.stdout).toContain('未完成整板验收');
    }
  });

  it.skipIf(!hasTcl)('executes hwAuditActiveDesign on mock DBO design and keeps Tcl log labels literal', () => {
    const source = generateOrcadBatchTcl({
      requiredProps: ['Part[0]', 'Voltage'], trimFootprintSpaces: false,
    });
    const result = run(`
import tkinter
t = tkinter.Tcl()
out = []
t.createcommand("capture_puts", lambda line: out.append(line))
t.eval(r'''
proc puts {args} { capture_puts [lindex $args end] }
set ::DboSession_s_pDboSession sess0
set ::IterDefs_SCHEMATICS 1
proc DboSession {args} {}
proc DboState {} { return st0 }
set ::mockDesign NULL
proc GetActivePMDesign {} { return $::mockDesign }

set ::cstr_id 0
proc DboTclHelper_sMakeCString {val} {
    incr ::cstr_id
    set k "cs_$::cstr_id"
    set ::cstr($k) $val
    return $k
}
proc DboTclHelper_sGetConstCharPtr {k} { return $::cstr($k) }
proc DboViewToDboSchematic {v} { return $v }
proc DboPartInstToDboPlacedInst {p} { return $p }
proc delete_DboPagePartInstsIter {x} {}
proc delete_DboSchematicPagesIter {x} {}
proc delete_DboViewsIter {x} {}

set ::views {V1}
set ::pages {P1}
set ::parts {INST_BAD INST_OK}
proc V1 {cmd args} { if {$cmd eq "NewPagesIter"} { return PITER } }
proc P1 {cmd arg} { if {$cmd eq "GetName"} { set ::cstr($arg) "PAGE_PWR" } elseif {$cmd eq "NewPartInstsIter"} { return IITER } }
proc D1 {cmd args} { if {$cmd eq "NewViewsIter"} { return VITER } }
proc VITER {cmd st} { if {[llength $::views] == 0} { return NULL }; set v [lindex $::views 0]; set ::views [lrange $::views 1 end]; return $v }
proc PITER {cmd st} { if {[llength $::pages] == 0} { return NULL }; set v [lindex $::pages 0]; set ::pages [lrange $::pages 1 end]; return $v }
proc IITER {cmd st} { if {[llength $::parts] == 0} { return NULL }; set v [lindex $::parts 0]; set ::parts [lrange $::parts 1 end]; return $v }

proc INST_BAD {cmd args} {
    if {$cmd eq "GetReferenceDesignator"} { set ::cstr([lindex $args 0]) "R1" }
    if {$cmd eq "GetPCBFootprint"} { set ::cstr([lindex $args 0]) "0603 bad" }
    if {$cmd eq "GetEffectivePropStringValue"} {
        set name $::cstr([lindex $args 0])
        set ::cstr([lindex $args 1]) [expr {$name eq "Voltage" ? "" : ""}]
    }
}
proc INST_OK {cmd args} {
    if {$cmd eq "GetReferenceDesignator"} { set ::cstr([lindex $args 0]) "R2" }
    if {$cmd eq "GetPCBFootprint"} { set ::cstr([lindex $args 0]) "R0603" }
    if {$cmd eq "GetEffectivePropStringValue"} { set ::cstr([lindex $args 1]) "OK" }
}
''')
t.eval(${JSON.stringify(source)})
# 1. NULL design path prints literal [HW-AUDIT]
t.eval('hwAuditActiveDesign')
# 2. Active design with 2 parts (1 bad footprint + missing props, 1 clean) continues traversal to end
t.eval('set ::mockDesign D1; hwAuditActiveDesign')
print("\\n".join(out))
`);
    expect(result.stderr).toBe('');
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('[HW-AUDIT]');
    expect(result.stdout).toContain("[CRITICAL] 页 PAGE_PWR | R1 : 非法或空封装 '0603 bad'");
    expect(result.stdout).toContain('[WARN]     页 PAGE_PWR | R1 : 缺少属性 Part[0],Voltage');
    expect(result.stdout).toContain('器件 2 | 自动去空格 0 | 封装异常 1 | 缺属性 1');
  });
});
