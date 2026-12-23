import { describe, expect, it } from 'vitest';
import { PROJECTS } from '../data/projects';
import { LEVEL_ZERO_BOM } from '../data/levelZeroBom';
import { PART_SCOPE, PROJECT_PARTS } from '../data/projectParts';
import { projectTutorContext, projectTutorParts, projectTutorReply } from './projectTutor';

const ask = (question: string, level = 0) => projectTutorReply(question, PROJECTS[level]);

describe('实战工坊逐件讲解', () => {
  it('线上和离线使用同一份 BOM，保留所有型号、连接和最后一个位号', () => {
    const context = projectTutorContext(PROJECTS[0]);
    const reply = ask('按信号与电源流讲清工作原理，逐个讲每个器件的作用、删掉的后果和实测方法');
    for (const part of LEVEL_ZERO_BOM) {
      for (const answer of [context, reply]) {
        expect(answer).toContain(`【${part.ref} · ${part.value} · ${part.pkg}】${part.wiring}`);
      }
    }
    expect(reply).toContain('5V_IN → R4 → LED2 → Q1 → GND');
    expect(reply).toContain('KEY_SIG → R1 → Q1.G');
  });

  it.each(LEVEL_ZERO_BOM)('单问 $ref 能看到连接、作用、故障与验证', part => {
    const reply = ask(`删掉 ${part.ref.toLowerCase()} 会怎样？`);
    expect(reply).toContain(part.wiring);
    expect(reply).toContain('删掉或改错');
    expect(reply).toContain('如何验证');
    expect(reply?.match(/如何验证/g)).toHaveLength(1);
  });

  it('区分相邻位号和不同供电域', () => {
    expect(ask('R10 能省吗')).not.toContain('【R1 ·');
    expect(ask('R10 能省吗')).toContain('没有 R10');
    expect(ask('Ｃ３ 和 C4 的区别')).toContain('固体钽');
    expect(ask('Ｃ３ 和 C4 的区别')).toContain('高频旁路');
    expect(ask('SS14 干什么')).toContain('D1.K');
    expect(ask('AMS1117 的 Tab 接地？')).toContain('短路');
  });

  it('给出改值后的估算，区分短接和漏装', () => {
    expect(ask('R2 改成 100kΩ，松开按键会怎样？')).toContain('10 ms');
    expect(ask('C5 换为 220nF')).toContain('2.2 ms');
    expect(ask('R4 从 1 kΩ 调到 1.5 kΩ')).toContain('1.8 mA');
    expect(ask('R3 换成 500Ω')).toContain('3 mA');
    expect(ask('R2 改成 0 Ω')).toContain('对地短路');
    expect(ask('R4 换成 100nF')).not.toContain('只改');
  });

  it('保留符合读数的多种故障解释', () => {
    const reply = ask('按下后 LED2 不亮怎么排查');
    for (const term of ['KEY_SIG', 'Q1.G', 'R1 两焊盘', '断电', '放电', '5V_IN', 'R4', '反贴']) expect(reply).toContain(term);
  });

  it.each(PROJECTS.slice(1))('Level $level 只讲对应项目的元件和路径', project => {
    const reply = projectTutorReply('每个器件的工作原理', project);
    for (const chip of project.keyChips) expect(reply).toContain(chip.part);
    for (const block of project.schematicBlocks) expect(reply).toContain(block.connections[0]);
    expect(reply).not.toContain('AMS1117');
  });

  it('可按器件定位模块', () => {
    expect(ask('CP2102N 的 TP3 为什么用分压', 1)).toContain('3.41 V');
    expect(ask('ADuM1201 怎么接？', 1)).toContain('TXD_PRI → VIB');
    expect(ask('TPS54331 的工作原理', 2)).toContain('28 V');
    expect(ask('LTM4656 的反馈怎么计算', 3)).toContain('8.90 kΩ');
    expect(ask('TB_PG 作用', 3)).toContain('不旁路联锁');
  });

  it('独立 FPGA 电源轨与反馈设定、时钟接口保持一致', () => {
    const reply = ask('LTM4657 的工作原理', 3);
    for (const term of ['1V0_CORE', '1V8_AUX', '3V3_IO', '60.4 kΩ', '23.2 kΩ', '10.7 kΩ']) {
      expect(reply).toContain(term);
    }
    expect(ask('U_AUX 的取值和连接', 3)).toContain('独立 VOUT → 1V8_AUX');
    expect(ask('CDCDB800 的工作原理', 3)).toContain('LP-HCSL');
    expect(ask('C_AC 的作用', 3)).toContain('条件选装');
    expect(ask('C_AC 的作用', 3)).toContain('接收端需构建');
  });

  it('入口保险、TVS 和 PHY 的关键连接可以逐件定位', () => {
    expect(ask('F1 的连接', 2)).toContain('24V_FUSED');
    expect(ask('D_TVS 的连接', 2)).toContain('24V_FUSED → GND_PWR');
    expect(ask('D_SM712 的选型', 2)).toContain('−14 / +26 V');
    expect(ask('R_PHYBIAS 的取值', 2)).toContain('12.1 kΩ');
    expect(ask('R_MDIO 的作用', 2)).toContain('1.5 kΩ');
  });

  it('Level 1-3 逐块教学位号完整覆盖且单件查询与下拉选项一致', () => {
    for (const project of PROJECTS.slice(1)) {
      const options = projectTutorParts(project);
      expect(options.length, project.id).toBeGreaterThanOrEqual(15);
      const refs = new Set<string>();
      for (const block of project.schematicBlocks) {
        const blockParts = PROJECT_PARTS[block.id];
        expect(blockParts?.length, block.id).toBeGreaterThanOrEqual(3);
        for (const p of blockParts) {
          expect(refs.has(p.ref), `${project.id} duplicate ref ${p.ref}`).toBe(false);
          refs.add(p.ref);
          const reply = projectTutorReply(`请讲清 ${p.ref} 的作用、取值、删掉的后果和测法。`, project);
          expect(reply, `${project.id} ${p.ref}`).toContain(p.ref);
          expect(reply, `${project.id} ${p.ref}`).toContain(p.nodes);
          expect(reply, `${project.id} ${p.ref}`).toContain(PART_SCOPE);
          expect(reply, `${project.id} ${p.ref}`).not.toMatch(/undefined|NaN|\*\*|`/);
        }
      }
      expect(options.map(o => o.target)).toEqual([...refs]);
    }
  });

  it.each(['关键布线规则和回流路径怎么控制？', '回板后怎么用万用表安全上电排错？', 'I2C 工作原理', 'LDO 和 Buck 哪个好', '怎么导出 BOM？', '最容易画错导致烧板的地方有哪些？'])('原有入口不受影响 %s', q => {
    expect(ask(q)).toBeNull();
  });
});
