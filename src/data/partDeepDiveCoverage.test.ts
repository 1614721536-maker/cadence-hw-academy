import { describe, expect, it } from 'vitest';
import { CIRCUIT_BLOCKS } from './circuitBlocks';
import { CORE_PART_DEEP_DIVES } from './corePartDeepDive';
import { COMPOSITE_CIRCUITS } from './compositeCircuits';
import { COMPOSITE_SINGLE_PARTS, splitCompositeRefDes } from './compositePartValues';
import { COMPOSITE_SOURCES, COMPOSITE_TUTOR_NOTES } from './compositeTutorNotes';
import { PROJECTS } from './projects';
import { LEVEL_ZERO_BOM } from './levelZeroBom';
import { PROJECT_PARTS, PROJECT_PART_SOURCES } from './projectParts';
import { coreTutorContext, coreTutorReply } from '../utils/coreTutor';
import { compositeTutorContext, compositeTutorReply, getCompositePartDeepInfo } from '../utils/compositeTutor';
import { projectTutorContext, projectTutorReply } from '../utils/projectTutor';

describe('Task 1: 逐件深度分析实质覆盖与单源一致性（50 核心电路 + 12 整图 + Level 0–3）', () => {
  it('50 套核心电路全部具备 6 维实质工程内容、原厂资料，且 UI/离线/在线 AI 同源', () => {
    expect(CIRCUIT_BLOCKS).toHaveLength(50);
    let totalCoreParts = 0;
    for (const block of CIRCUIT_BLOCKS) {
      const deep = CORE_PART_DEEP_DIVES[block.id];
      expect(deep, block.id).toBeDefined();
      expect(deep.sources.length, `${block.id} sources`).toBeGreaterThanOrEqual(1);
      const entries = Object.entries(deep.parts);
      expect(entries.length, `${block.id} part count`).toBeGreaterThanOrEqual(2);

      const aiContext = coreTutorContext(block);
      const fullReply = coreTutorReply('逐个讲每个器件的工作原理、取值和测法', block)!;
      expect(aiContext).toContain(deep.sources[0]);

      for (const [ref, d] of entries) {
        totalCoreParts++;
        const fields = [d.nodes, d.states, d.calc, d.faults, d.verify, d.redesign];
        for (const f of fields) {
          expect(f.trim().length, `${block.id}.${ref} field too short: ${f}`).toBeGreaterThanOrEqual(14);
          expect(f, `${block.id}.${ref} raw markdown leak`).not.toMatch(/\*\*|`|undefined|NaN/);
        }
        // Substantive check: calc has concrete unit/formula/boundary, faults distinguish failure modes, verify names check
        expect(d.calc, `${block.id}.${ref} calc`).toMatch(/[ΩmµunpVAWHFkMHz%°=<>≤≥≈×÷/]|边界|降额|额定|耐压|容差|手册/);
        expect(d.faults, `${block.id}.${ref} faults`).toMatch(/开路|短路|漏装|反贴|接反|错|烧|失效|击穿|过压|拉低|偏|饱和|断|无法/);
        expect(d.verify, `${block.id}.${ref} verify`).toMatch(/测|核对|示波器|万用表|对比|查|记录|仿真|观察|验证|确认/);

        // Single-source parity across UI object, offline tutor, and remote AI system context
        expect(aiContext, `${block.id}.${ref} in AI context`).toContain(d.nodes);
        expect(aiContext, `${block.id}.${ref} calc in AI context`).toContain(d.calc);
        expect(fullReply, `${block.id}.${ref} in offline reply`).toContain(d.faults);
      }
    }
    expect(totalCoreParts).toBeGreaterThanOrEqual(210);
  });

  it('12 张进阶整图 100% 覆盖全部单颗位号与原厂资料，且 UI 剖析与 AI 助教同源', () => {
    expect(COMPOSITE_CIRCUITS).toHaveLength(12);
    let totalSingleParts = 0;
    for (const comp of COMPOSITE_CIRCUITS) {
      expect(COMPOSITE_SOURCES[comp.id]?.length, `${comp.code} sources`).toBeGreaterThanOrEqual(1);
      const notes = COMPOSITE_TUTOR_NOTES[comp.id].parts;
      const aiContext = compositeTutorContext(comp);
      expect(aiContext).toContain(COMPOSITE_SOURCES[comp.id][0]);

      for (const sp of COMPOSITE_SINGLE_PARTS[comp.id]) {
        const refs =
          sp.refDes === 'R_PU1~4'
            ? ['R_PU1', 'R_PU2', 'R_PU3', 'R_PU4']
            : splitCompositeRefDes(sp.refDes);
        for (const ref of refs) {
          totalSingleParts++;
          const tuple = notes[ref];
          expect(tuple, `${comp.code} missing single-part note for ${ref}`).toBeDefined();
          expect(tuple[0].length, `${comp.code}.${ref} role`).toBeGreaterThanOrEqual(4);
          expect(tuple[1].length, `${comp.code}.${ref} open`).toBeGreaterThanOrEqual(4);
          expect(tuple[2].length, `${comp.code}.${ref} change`).toBeGreaterThanOrEqual(6);

          const uiInfo = getCompositePartDeepInfo(comp, ref);
          expect(uiInfo.length, `${comp.code}.${ref} uiInfo`).toBeGreaterThanOrEqual(1);
          expect(uiInfo[0].role).toBe(tuple[0]);
          const singleReply = compositeTutorReply(`请讲清 ${ref} 的作用`, comp)!;
          expect(singleReply, `${comp.code}.${ref} parity`).toContain(uiInfo[0].role);
          expect(singleReply, `${comp.code}.${ref} parity`).toContain(uiInfo[0].open);
        }
      }
    }
    expect(totalSingleParts).toBeGreaterThanOrEqual(230);
  });

  it('Level 0–3 全部原理图子块均具备 6 维逐件拆解与原厂资料，Level 0 覆盖全部 18 颗 BOM', () => {
    expect(PROJECTS).toHaveLength(4);
    const l0Refs = ['l0-b1', 'l0-b2', 'l0-b3', 'l0-b4'].flatMap((id) =>
      (PROJECT_PARTS[id] ?? []).map((p) => p.ref)
    );
    expect(l0Refs).toEqual(LEVEL_ZERO_BOM.map((b) => b.ref));

    for (const proj of PROJECTS) {
      const ctx = projectTutorContext(proj);
      for (const blk of proj.schematicBlocks) {
        const parts = PROJECT_PARTS[blk.id] ?? [];
        expect(parts.length, `${proj.id}.${blk.id} parts`).toBeGreaterThanOrEqual(3);
        expect(PROJECT_PART_SOURCES[blk.id]?.length, `${proj.id}.${blk.id} sources`).toBeGreaterThanOrEqual(1);
        for (const part of parts) {
          expect(part.nodes.trim().length, `${blk.id}.${part.ref}.nodes`).toBeGreaterThanOrEqual(6);
          for (const f of [part.mechanism, part.choice, part.failure, part.check, part.redesign]) {
            expect(f.trim().length, `${blk.id}.${part.ref}`).toBeGreaterThanOrEqual(12);
            expect(f).not.toMatch(/\*\*|`|undefined|NaN/);
          }
          expect(ctx, `${proj.id}.${part.ref} in context`).toContain(part.redesign);
          if (proj.level > 0) {
            const single = projectTutorReply(`请讲清 ${part.ref} 的作用`, proj)!;
            expect(single, `${proj.id}.${part.ref} reply`).toContain(part.failure);
          }
        }
      }
    }
  });

  it('纠正三大残留误导：MOSFET 欧姆区开关、USB3 按芯片手册定 AC 耦合、无绝对安规/触摸安全保证', () => {
    const coreBlob = JSON.stringify(CORE_PART_DEEP_DIVES);
    const compBlob = JSON.stringify(COMPOSITE_TUTOR_NOTES);
    const projBlob = JSON.stringify(PROJECT_PARTS);
    const allBlob = coreBlob + compBlob + projBlob;

    // 1. MOSFET switch operates in ohmic region, not saturation (bounded within same clause)
    expect(allBlob).toContain('欧姆区');
    expect(allBlob).not.toMatch(/(?:PMOS|NMOS|MOSFET)[^"。,；\n]{0,16}(?:深度饱和|充分饱和|饱和导通)|(?:Q[1-4]|上管)[^"。,；\n]{0,10}饱和导通|保证饱和导通/);

    // 2. USB3 AC coupling follows PHY/MUX/Redriver datasheet, never hardcoded 4x100nF
    const usbNote = JSON.stringify(CORE_PART_DEEP_DIVES['usbc-cc']);
    expect(usbNote).toContain('PHY/MUX/Redriver');
    expect(usbNote).not.toMatch(/100nF×4|共 4 颗 100nF/);

    // 3. No absolute safety/touch guarantees
    expect(allBlob).not.toMatch(/绝不麻手|绝不短路防触电|安全不电人|不电手|不电人|确保通过.*安规耐压/);
  });
});
