import type { CircuitBlock } from '../types';
import { POWER_AND_DRIVE_CIRCUITS } from './circuitsPowerDrive';
import { ANALOG_AND_MCU_CIRCUITS } from './circuitsAnalogMcu';
import { BUS_AND_INTERFACE_CIRCUITS } from './circuitsBus';
import {
  MANDATORY_POWER_CIRCUITS,
  MANDATORY_ANALOG_DRIVE_CIRCUITS,
  MANDATORY_HIGHSPEED_EMC_CIRCUITS,
} from './circuitsMandatory';

// Organized cleanly across 5 engineering categories (40 complete mandatory hardware circuits)
const ALL_RAW: CircuitBlock[] = [
  ...POWER_AND_DRIVE_CIRCUITS,
  ...MANDATORY_POWER_CIRCUITS,
  ...ANALOG_AND_MCU_CIRCUITS,
  ...MANDATORY_ANALOG_DRIVE_CIRCUITS,
  ...BUS_AND_INTERFACE_CIRCUITS,
  ...MANDATORY_HIGHSPEED_EMC_CIRCUITS,
];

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
