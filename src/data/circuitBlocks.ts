import type { CircuitBeginnerGuide, CircuitBlock, CircuitBlockId } from '../types';
import { POWER_AND_DRIVE_CIRCUITS } from './circuitsPowerDrive';
import { ANALOG_AND_MCU_CIRCUITS } from './circuitsAnalogMcu';
import { BUS_AND_INTERFACE_CIRCUITS } from './circuitsBus';
import {
  MANDATORY_POWER_CIRCUITS,
  MANDATORY_ANALOG_DRIVE_CIRCUITS,
  MANDATORY_HIGHSPEED_EMC_CIRCUITS,
} from './circuitsMandatory';
import { ESSENTIAL_10_CIRCUITS } from './circuitsEssential10';
import { BEGINNER_GUIDES_PART1 } from './circuitBeginnerGuides1';
import { BEGINNER_GUIDES_PART2 } from './circuitBeginnerGuides2';
import { BEGINNER_GUIDES_PART3 } from './circuitBeginnerGuides3';

const ALL_BEGINNER_GUIDES: Record<CircuitBlockId, CircuitBeginnerGuide> = {
  ...BEGINNER_GUIDES_PART1,
  ...BEGINNER_GUIDES_PART2,
  ...BEGINNER_GUIDES_PART3,
} as Record<CircuitBlockId, CircuitBeginnerGuide>;

// Organized cleanly across 5 engineering categories (50 complete mandatory hardware circuits)
const ALL_RAW: CircuitBlock[] = [
  ...POWER_AND_DRIVE_CIRCUITS,
  ...MANDATORY_POWER_CIRCUITS,
  ...ANALOG_AND_MCU_CIRCUITS,
  ...MANDATORY_ANALOG_DRIVE_CIRCUITS,
  ...BUS_AND_INTERFACE_CIRCUITS,
  ...MANDATORY_HIGHSPEED_EMC_CIRCUITS,
  ...ESSENTIAL_10_CIRCUITS,
].map((block) => ({
  ...block,
  beginnerGuide: ALL_BEGINNER_GUIDES[block.id],
}));

const CATEGORY_ORDER: CircuitBlock['category'][] = [
  '电源与保护',
  '开关与驱动',
  '模拟与运放',
  'MCU核心',
  '总线与接口',
];

export const CIRCUIT_BLOCKS: CircuitBlock[] = CATEGORY_ORDER.flatMap((cat) =>
  ALL_RAW.filter((b) => b.category === cat)
);
