import type { CircuitBlockId, PartDeepDive } from '../types';
import { CORE_PART_DEEP_DIVE_1, type CoreCircuitDeepDive } from './corePartDeepDive1';
import { CORE_PART_DEEP_DIVE_2 } from './corePartDeepDive2';

export type { CoreCircuitDeepDive };

export const CORE_PART_DEEP_DIVES: Record<CircuitBlockId, CoreCircuitDeepDive> = {
  ...CORE_PART_DEEP_DIVE_1,
  ...CORE_PART_DEEP_DIVE_2,
} as Record<CircuitBlockId, CoreCircuitDeepDive>;

/**
 * Single-source formatter used by both offline tutor (`coreTutorReply`) and remote AI
 * context (`coreTutorContext`), ensuring zero drift from the interactive UI part cards.
 */
export function formatPartDeepDive(detail: PartDeepDive): string {
  const pieces = [
    `连接：${detail.nodes}`,
    `状态与回路：${detail.states}`,
    `选型计算：${detail.calc}`,
    `故障后果：${detail.faults}`,
    `实测验证：${detail.verify}`,
    `改版取舍：${detail.redesign}`,
  ];
  if (detail.source) pieces.push(`资料：${detail.source}`);
  return pieces.join('；');
}
