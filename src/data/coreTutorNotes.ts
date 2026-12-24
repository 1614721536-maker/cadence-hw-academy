import type { CircuitBlockId } from '../types';
import { CORE_PART_DEEP_DIVES, formatPartDeepDive } from './corePartDeepDive';

interface CircuitNotes {
  parts: Record<string, string>;
  steps?: string[];
  check?: string;
  sources: string[];
}

// Derived directly from CORE_PART_DEEP_DIVES so schematics, part cards, offline tutor,
// and remote AI system context all read from the exact same single source of truth.
export const CORE_TUTOR_NOTES: Record<CircuitBlockId, CircuitNotes> = Object.fromEntries(
  (Object.keys(CORE_PART_DEEP_DIVES) as CircuitBlockId[]).map((id) => {
    const entry = CORE_PART_DEEP_DIVES[id];
    const parts: Record<string, string> = {};
    for (const [ref, detail] of Object.entries(entry.parts)) {
      parts[ref] = formatPartDeepDive(detail);
    }
    return [
      id,
      {
        parts,
        steps: entry.steps,
        check: entry.check,
        sources: entry.sources,
      },
    ];
  })
) as Record<CircuitBlockId, CircuitNotes>;
