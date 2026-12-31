import { describe, expect, it } from 'vitest';
import { POWER_AND_DRIVE_CIRCUITS } from './circuitsPowerDrive';
import { CORE_PART_DEEP_DIVES } from './corePartDeepDive';
import { coreTutorContext, coreTutorReply } from '../utils/coreTutor';

const block = POWER_AND_DRIVE_CIRCUITS.find(item => item.id === 'ldo-basic')!;
const { U1, C3 } = CORE_PART_DEEP_DIVES['ldo-basic'].parts;

describe('LDO 选型与稳环边界', () => {
  it('讲义和助教均排除额定 300 mA 的器件，并要求复核替代封装的散热', () => {
    for (const text of [block.designSpecs.join(' '), coreTutorContext(block), coreTutorReply('U1 怎么换料？', block)]) {
      expect(text).toMatch(/TPS7A20.{0,20}300\s*mA.{0,16}不能.{0,12}400\s*mA/);
      expect(text).toMatch(/TLV757P.{0,60}(封装|热阻)/);
    }
  });

  it('5 V 转 3.3 V、400 mA 的温升示例包含地脚电流，区分估算与实测', () => {
    const watts = (5 - 3.3) * 0.4 + 5 * 0.005;
    for (const text of [U1.calc, block.formulas[0].example]) {
      expect(text).toContain(watts.toFixed(3) + 'W');
      expect(text).toContain((40 + watts * 70).toFixed(1) + '°C');
      expect(text).toContain('估算');
    }
  });

  it('区分 C3 稳环和 C4 旁路，避免泛用 ESR 数值或凭波形断言根因', () => {
    const context = coreTutorContext(block);
    expect(context).not.toMatch(/0\.3Ω~22Ω|0\.1~1Ω|即 ESR 不匹配|引发数百 kHz 持续振荡/);
    expect(C3.nodes).toContain('22µF 固体钽');
    expect(C3.redesign).toContain('0.1µF');
    expect(C3.redesign).toContain('有效容值');
    expect(C3.verify).toMatch(/阶跃/);
    expect(C3.verify).toMatch(/换回|恢复/);
    expect(block.keyParts.find(p => p.part.includes('C3'))?.value).not.toContain('或陶瓷');
  });
});
