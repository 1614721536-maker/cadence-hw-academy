import { describe, it, expect } from 'vitest';
import { CIRCUIT_BLOCKS } from '../data/circuitBlocks';
import { CORE_TUTOR_NOTES } from '../data/coreTutorNotes';
import { coreTutorContext, coreTutorParts, coreTutorReply } from './coreTutor';

const reply = (id: string, q: string) => coreTutorReply(q, CIRCUIT_BLOCKS.find(b => b.id === id)!);

describe('core tutor', () => {
  it('covers every card, including components drawn only in the schematic', () => {
    expect(CIRCUIT_BLOCKS).toHaveLength(50);
    for (const block of CIRCUIT_BLOCKS) {
      const context = coreTutorContext(block);
      const answer = coreTutorReply('讲清这套电路的工作原理，逐个讲每个器件的作用、取值、删掉的后果和测法', block)!;
      expect(answer).toContain('工作原理与电流路径');
      expect(answer).toContain('实板万用表排查要点');
      expect(answer).not.toMatch(/undefined|\*\*|`/);
      for (const part of block.keyParts) {
        expect(context).toContain(part.part);
        expect(answer).toContain(part.part);
      }
      for (const [name, note] of Object.entries(CORE_TUTOR_NOTES[block.id].parts)) {
        expect(answer).toContain(note);
        expect(context).toContain(note);
        for (const ref of name.split(' / ')) {
          const question = '请讲清 ' + ref + ' 的作用、取值、删掉的后果和测法。';
          expect.soft(coreTutorReply(question, block), block.id + ' ' + ref).toContain(note);
        }
      }
    }
  });

  it('teaches reverse protection and distinguishes an omitted fuse from a bypass', () => {
    expect(coreTutorParts(CIRCUIT_BLOCKS[0]).map(p => p.target)).toContain('C1');
    expect(reply('pmos-reverse', 'Q1 为什么反着接')).toContain('D 接 F1');
    expect(reply('pmos-reverse', '稳压管接反呢')).toContain('正向压降');
    expect(reply('pmos-reverse', 'R1 改大呢')).toContain('14µA');
    expect(reply('pmos-reverse', '删掉 F1')).toContain('短接');
    expect(reply('pmos-reverse', 'C1')).toContain('47µF');
    expect(reply('pmos-reverse', '删掉 R10')).not.toContain('偏置电阻');
  });

  it('explains each Buck connection without mixing up grouped parts', () => {
    expect(reply('buck-basic', 'FB 失效')).toContain('0.596V');
    expect(reply('buck-basic', 'EN')).toContain('VIN/6');
    expect(reply('buck-basic', 'cbst')).toContain('BST 与 SW');
    expect(reply('buck-basic', 'R_EN1 增大')).toContain('提高启动');
    expect(reply('buck-basic', 'Rtop 增大')).toContain('升高目标输出');
    expect(reply('buck-basic', 'Rbot 增大')).toContain('降低目标输出');
    expect(reply('buck-basic', 'L1 减小')).toContain('纹波与峰值');
    expect(reply('ldo-basic', 'C3 不装')).toContain('ESR');
    expect(reply('ldo-basic', 'C4 不装')).toContain('窄毛刺');
  });

  it('lets unrelated questions and comparisons fall through', () => {
    expect(reply('buck-basic', '为什么 I2C 总线必须接上拉电阻？')).toBeNull();
    expect(reply('buck-basic', '怎么选 Buck 和 LDO')).toBeNull();
    expect(reply('buck-basic', '你好')).toBeNull();
  });
});
