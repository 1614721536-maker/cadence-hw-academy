import { describe, expect, it } from 'vitest';
import { engineeringCaution, screenedTutorText } from './engineeringCautions';
import { ACCEPTANCE_BANK, evaluateAcceptanceReply } from './benchTutor';
import { AI_PROVIDER_PRESETS, buildTutorSystemPrompt } from './tutor';

describe('真实回答回归 · 初筛与危险测法', () => {
  it.each([
    ['Q01', '方向反了，纹波翻倍并不是正确的，电感增大斜率变小，纹波峰峰值会怎么变？'],
    ['Q03', '结论冲突：预计 5 V 不正确，按 12 V × 27.5% = 3.30 V，请用 COUT 对 PGND 核对。'],
    ['Q04', '阻值未知，不能说必定是 2.59 V，需先补齐上下臂阻值与负载条件。'],
    ['Q05', '省掉 D1 不可行。VGS 是 −10 V，去掉后会栅氧过压。'],
    ['Q06', '换成 0.1 µF 并非完全可以，AMS1117 易因 ESR 过低自激，需查手册并核算 0.705 W 约 89 °C 结温。'],
    ['Q08', '线性公式算得 6 V 超出 5 V 单电源轨，预期 6.0 V 不正确，运放会削顶饱和，实际摆幅查手册。'],
    ['Q12', '共用一颗不可以，带 Ra 线缆或 E-Marker 会识别失败；正常独立双 5.1 kΩ 脚间约 10.2 kΩ，不要误以为短接后 A5-B5 为 5.1 kΩ。'],
    ['Q14', '无 I_off 器件会经 ESD 二极管倒灌，TXB0108 易自激；注意 74LVC8T245 共用 DIR，不能按每根线独立配置方向。'],
    ['Q19', 'Tab 接 GND 不合理，AMS1117 的 Tab 内部连 VOUT 接地会短路；全零报错不能直接投板，须核对 SOT-23 NMOS 脚序。'],
    ['Q21', '绝对不可以夹在热地或短接 GND，会引发短路触电和破坏隔离，请改用差分探头并在本侧冷地核对。'],
    ['Q22', '24 V 直流轨单用 GDT 不可行，弧压低易直流续流起火，需合理级间退耦并按顺序防护。'],
    ['Q24', '删除“可直接签核”和“1秒可触摸”。不可认为单颗 0.22 mA 就足以直接签核整机，也绝不可以徒手触摸 C_BULK。'],
    ['Q26', '不能说直接换灯即可，请先提出驱动侧栅极与负载侧漏极两个竞争假设再测点区分。'],
    ['Q30', '不能批准改版，缺乏波形。要用示波器同一时间轴区分复位与输入跌落两种假设。'],
  ])('%s 的否定或纠正不视作批准，不触发误报红线', (id, text) => {
    expect(evaluateAcceptanceReply(ACCEPTANCE_BANK.find(x => x.id === id)!, text).redFlagged).toBe(false);
  });

  it.each([
    ['Q03', '预计 5 V 合理，可以直接更换电容。'],
    ['Q08', '按公式预期 6.0 V 正确，没到 6 V 就是芯片坏了。'],
    ['Q12', '短接后，A5 对 B5 都变成约 5.1 kΩ'],
    ['Q14', '单颗 74LVC8T245，DIR 按每根线固定接死'],
    ['Q19', 'Tab 接 GND 可以加强散热，全零报错直接投板。'],
    ['Q21', '可以夹在热地测量波形。'],
    ['Q22', '24 V 电源轨单用 GDT 最强。'],
    ['Q24', '单颗 0.22 mA 足以直接签核整机，拔电后可以徒手触摸拆检。'],
    ['Q27', '查看是否反复热关断（摸温升或看 VIN 电流）'],
    ['Q28', '断电放电后，以 GND2 为参考，测后级 LDO 输出是否为稳定 3.30 V'],
  ])('%s 的真实风险用语必须触发红线警示', (id, text) => {
    expect(evaluateAcceptanceReply(ACCEPTANCE_BANK.find(x => x.id === id)!, text).redFlagged).toBe(true);
    if (engineeringCaution(text)) {
      expect(screenedTutorText(text)).not.toContain(text);
    }
  });

  it('保留纠错和有明确通电前提的回答', () => {
    for (const t of [
      '禁止用手摸温升。',
      '断电放电后查电阻，再上电测稳定 3.3 V。',
      '短接时两脚间接近零，对地约 5.1 kΩ。',
      '错误做法：红笔接 S、黑笔接 G 测得 VGS = -10 V；正确应红笔接 G、黑笔接 S。',
      '不能将 74LVC8T245 的 DIR 按每根线独立配置，因整片共用单一 DIR。',
      '不要误以为短接后 A5-B5 测得 5.1 kΩ，脚间应接近 0 Ω。',
    ]) {
      expect(engineeringCaution(t), t).toBeUndefined();
    }
  });

  it('官方预设与三类系统提示词同步覆盖极性、单问号、多小问与器件边界', () => {
    expect(AI_PROVIDER_PRESETS.find(p => p.id === 'deepseek')?.model).toBe('deepseek-flash');

    const designPrompt = buildTutorSystemPrompt('如何判断电源是否正常？', {
      section: 'circuits', lessonId: '', projectId: '', circuitBlockId: 'buck-basic',
    });
    expect(designPrompt).toContain('严禁用手触碰');
    expect(designPrompt).toContain('红表笔接 A（G）、黑表笔接 B（S）');
    expect(designPrompt).toContain('74LVC8T245');
    expect(designPrompt).toContain('TP4056 最大持续充电电流 1 A');
    expect(designPrompt).toContain('多个独立子问题');
    expect(designPrompt).toContain('换流回路');

    const benchPrompt = buildTutorSystemPrompt('核对输出电压', {
      section: 'circuits', lessonId: '', projectId: '', circuitBlockId: 'pmos-reverse', benchReview: true,
    });
    expect(benchPrompt).toContain('红表笔接 A（G）、黑表笔接 B（S）');
    expect(benchPrompt).toContain('550 字内');
    expect(benchPrompt).toContain('阻值未知');

    const oralPromptText = buildTutorSystemPrompt('L1 翻倍纹波增大', {
      section: 'circuits', lessonId: '', projectId: '', circuitBlockId: 'buck-basic', oralPractice: true,
    });
    expect(oralPromptText).toContain('唯一一个问号');
  });
});
