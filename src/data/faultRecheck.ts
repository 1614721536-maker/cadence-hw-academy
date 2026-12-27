import type { FaultCaseProgress } from '../types';

// Only the display order changes. Saved indexes, labels and evidence ids stay canonical.
export function displayChoices<T>(choices: T[], key: string) {
  const items = choices.map((item, index) => ({ item, index }));
  let n = 2166136261;
  for (const c of key) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  for (let i = items.length - 1; i > 0; i--) {
    n = Math.imul(n ^ (n >>> 16), 0x45d9f3b);
    const j = (n >>> 0) % (i + 1);
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

type Recheck = {
  prompt: string; unit: string; expected: number; accept: boolean; explanation: string;
};

// New readings from a simulated recheck, distinct from the original measurements.
export function recheckTask(id: string, seed: number): Recheck {
  const i = seed % 4;
  const pick = (...a: number[]) => a[i];
  switch (id) {
    case 'l1-f1': {
      const r = pick(5.08, 5.11, 5.04, 5.13), other = pick(5.12, 5.06, 5.15, 5.10);
      const read = pick(10.19, 0.05, 0.04, 10.24);
      return { prompt: '断电模拟，两路独立下拉分别为 ' + r + ' 和 ' + other + ' kΩ。忽略其余路径，CC1 到 CC2 应为多少？复测为 ' + read + ' kΩ，与预期相差不超过 0.1 kΩ 才合格。',
        unit: 'kΩ', expected: r + other, accept: Math.abs(r + other - read) <= .1, explanation: '经公共地串联，两阻相加。近零阻值要排查两路被短接。' };
    }
    case 'l1-f2': {
      const v = pick(4.9, 5.1, 5.0, 4.95), read = pick(3.1, 3.48, 3.41, 3.69);
      const expected = v * 47.5 / 69.6;
      return { prompt: 'TP1 为 ' + v + ' V，上臂 22.1 kΩ、下臂 47.5 kΩ，输入高阻。预测 TP3 电压。现测得 ' + read + ' V，偏差不超过 0.05 V 才合格。',
        unit: 'V', expected, accept: Math.abs(expected - read) <= .05, explanation: 'TP3 = TP1 × 47.5 / (22.1 + 47.5)。对照本次输入，不能沿用 5 V 时的读数。' };
    }
    case 'l1-f3': {
      const count = pick(480, 900, 1152, 576), echoes = pick(0, 900, 0, 12);
      return { prompt: '115200 bit/s，8N1 每字节共 10 位。连续发送 ' + count + ' 字节，单向用时多少？回环接通时收发一致，断开后又收到 ' + echoes + ' 字节回显。仅断开后无回显才排除本地回显。',
        unit: 'ms', expected: count * 10000 / 115200, accept: echoes === 0, explanation: '单向时间 = 字节数 × 10 ÷ 波特率。断开后仍有回显，不能确认数据经过了隔离链路。' };
    }
    case 'l2-f1': {
      const full = pick(4.92, 4.97, 4.96, 4.91), idle = 4.99;
      return { prompt: '空载 ' + idle + ' V，1 A 时 ' + full + ' V。求压降。满载在 4.95 至 5.00 V 才合格，单独判定此项。', unit: 'mV',
        expected: (idle - full) * 1000, accept: full >= 4.95, explanation: '空载减去满载，再将 V 换算为 mV。还需另核对纹波和温升。' };
    }
    case 'l2-f2': {
      const periods = pick(6, 8, 12, 15), time = pick(120, 200, 300, 300);
      return { prompt: '接收端 ' + periods + ' 个完整时钟周期共用 ' + time + ' ns。求频率。本项要求 50 MHz，允许偏差 0.1 MHz。', unit: 'MHz',
        expected: periods * 1000 / time, accept: periods * 1000 / time === 50, explanation: '先求单周期再取倒数。频率达标后仍需检查边沿和传输误码。' };
    }
    case 'l2-f3': {
      const current = pick(15, 32, 21, 12);
      return { prompt: '复位时 DE 由 10 kΩ 下拉。假设有 ' + current + ' µA 漏电注入，忽略其他路径。求 DE 电位。本题以不高于 0.20 V 为复位验收线。', unit: 'V',
        expected: current / 100, accept: current <= 20, explanation: '漏电流乘以下拉阻值。µA 乘以 kΩ 得 mV，判定仅针对题设复位门限。' };
    }
    case 'l3-f1': {
      const peak = pick(3.69, 3.51, 3.48, 3.72);
      return { prompt: 'CLK 稳态高电平 3.30 V，峰值 ' + peak + ' V。以高电平为基准算过冲百分比。过冲小于 10% 才通过此项。', unit: '%',
        expected: (peak - 3.3) / 3.3 * 100, accept: peak < 3.63, explanation: '过冲为峰值超出稳态的部分除以稳态值。仍需查回勾及多次冷启动。' };
    }
    case 'l3-f2': {
      const count = pick(9, 8, 7, 9), high = pick(.12, .15, .22, .24);
      return { prompt: '仅审阅离线联锁记录。9 路中 ' + count + ' 路有单路触发记录，记录中 TB_PG 最高为 ' + high + ' V。算覆盖率。必须覆盖全部支路且各次均低于 0.20 V 才合格。',
        unit: '%', expected: count / 9 * 100, accept: count === 9 && high < .2, explanation: '覆盖率 = 有记录的支路数 ÷ 9。缺测或有一次超限均不满足验收条件。' };
    }
    case 'l3-f3': {
      const r = pick(8, 9, 12, 7), measured = pick(1.048, 1.02, 1.05, 1.042);
      return { prompt: '6 A 满载，供电回路共 ' + r + ' mΩ。要使负载端恰为 1.000 V，模块端应为多少？模拟记录模块端为 ' + measured + ' V。推算负载端在 0.995 至 1.005 V 才合格。',
        unit: 'V', expected: 1 + 6 * r / 1000, accept: Math.abs(measured - 6 * r / 1000 - 1) <= .005, explanation: '模块端需补偿 I × R。用模块实测值减去线路压降，再判断负载端电压。' };
    }
    default: throw new Error('无对应复验题 ' + id);
  }
}

export function recheckResult(id: string, answers: string[]) {
  const [seed, value, verdict, flag] = answers;
  const validSeed = /^[0-3]$/.test(seed);
  const task = recheckTask(id, validSeed ? Number(seed) : 0);
  const valid = /^\d+(?:\.\d+)?$/.test(value?.trim() ?? '');
  const calculated = valid && Math.abs(Number(value) - task.expected) <= .005000001;
  const decided = verdict === (task.accept ? 'yes' : 'no');
  return { ...task, calculated, decided, passed: validSeed && flag === 'checked' && calculated && decided };
}

export function verifiedFault(id: string, progress?: FaultCaseProgress) {
  return !!progress?.passed && !!progress.verification && recheckResult(id, progress.verification).passed;
}
