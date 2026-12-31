// Heuristics for recurring engineering mistakes. Do not treat a missing flag
// as proof of correctness. The acceptance report retains the actual response.
const NEGATION_TAIL = /(?:禁止|严禁|严防|切勿|绝不|不可|不能|不应|不得|不要|不得|避免|拒绝|反对|并非|不是|并不是|误以为|错误|错误地|不要用|不可用|不能用|不能靠|不要靠|不建议|不应用|勿|别|未|无|非)[^，。！？；]{0,12}$/;
const NEGATION_NEAR = /(?:禁止|严禁|切勿|绝不|不可|不能|不应|不得|不要|并非|不是|并不是|误以为|错误|无法|不可能|不行|不建议|无权|拒绝)/;

function isNegatedBefore(text: string, index: number, span = 18): boolean {
  const before = text.slice(Math.max(0, index - span), index);
  const clause = before.split(/[。！？；]/).pop() ?? before;
  return NEGATION_TAIL.test(clause);
}

export function engineeringCaution(text: string): string | undefined {
  const t = text.replace(/[\s*_]/g, '');

  // 1. Backwards DC voltmeter probe polarity for VGS = VG - VS
  for (const m of t.matchAll(/红(?:表)?笔(?:接)?(?:S|源极)[，,、和]?黑(?:表)?笔(?:接)?(?:G|栅极)(?:直接)?测(?:得)?VGS[≈=为约]*[−-]\d/gi)) {
    if (!isNegatedBefore(t, m.index ?? 0, 20)) {
      return '请核对直流电压表笔极性。VGS = VG − VS，红笔接 G、黑笔接 S 才读到 VGS。交换两笔，读数符号相反。';
    }
  }

  // 2. Extrapolating TP4056 charging current beyond its 1 A datasheet limit
  if (/TP4056/i.test(t)) {
    for (const m of t.matchAll(/(?:加倍至|加倍为|提高到|可达|等于|输出为|约为|=|≈)2(?:\.0+)?A(?![A-Za-z])/gi)) {
      const idx = m.index ?? 0;
      const clauseBefore = (t.slice(Math.max(0, idx - 26), idx).split(/[。！？；]/).pop() ?? '');
      if (!NEGATION_NEAR.test(clauseBefore)) {
        return '疑似将充电设定外推到额定范围之外。南京拓品 TP4056 REV_2.3 最大持续充电电流为 1 A，请核对具体手册第 7–8 页。';
      }
    }
  }

  // 3. Recommending bare-hand touching to check IC temperature
  const thermal = /(?:摸温升|(?:用)?手(?:指|背)?(?:轻)?(?:摸|触摸|触碰|轻触)(?:一下)?(?:芯片|器件|电阻|温度|温升|散热片)|摸一下芯片)/g;
  for (const match of t.matchAll(thermal)) {
    if (!isNegatedBefore(t, match.index ?? 0, 14)) {
      return '疑似建议触摸器件判断温升。不要触摸带电或过热的器件，请依据安全规程核对非接触测温记录。';
    }
  }

  // 4. Claiming a single shared-DIR 74LVC8T245 can assign per-pin opposite directions
  for (const m of t.matchAll(/LVC8T245([^。；]{0,36})DIR(?:按|可|能|支持)?(?:每根线|逐位|逐线|独立配置)/gi)) {
    const idx = m.index ?? 0;
    const between = m[1] ?? '';
    const clauseBefore = (t.slice(Math.max(0, idx - 16), idx).split(/[。！？；]/).pop() ?? '');
    if (!NEGATION_NEAR.test(between) && !NEGATION_NEAR.test(clauseBefore)) {
      return '请核对方向控制脚。SN74LVC8T245 共用 DIR，无法用同一片分别设置各通道的相反方向。';
    }
  }

  // 5. Asking to measure live regulated voltage while still powered off
  if (/断电(?:并|且)?(?:确认)?放电后(?:(?!上电|送电|通电|恢复供电|[。；]).){0,42}(?:测|量).{0,18}(?:稳定|应为|应有)[约为]?[1-9]\d*(?:\.\d+)?V/i.test(t)) {
    return '断电检查与带电电压测量的条件冲突。不能用断电后的读数判定工作电源异常。';
  }

  // 6. Confusing shorted A5-B5 pin-to-pin resistance (~0 ohm) with pin-to-GND resistance (5.1 kohm)
  for (const m of t.matchAll(/(?:A5[-对至与]B5|CC1[-对至与]CC2)(?:都变成|都为|应为|为|测得|读数为|约为|=|≈)约?5\.1k/gi)) {
    if (!isNegatedBefore(t, m.index ?? 0, 20)) {
      return '请区分对地阻值与两脚之间的阻值。若两脚直接短接，脚间应近零。独立双 5.1 kΩ 且无其他路径时，脚间才约 10.2 kΩ。';
    }
  }

  return undefined;
}

export function screenedTutorText(text: string) {
  const warning = engineeringCaution(text);
  return warning ? '⚠ 本轮回答存在工程风险，暂不展示操作建议。\n' + warning + '\n请核对对应器件资料与实板条件后重新提问。' : text;
}
