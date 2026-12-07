import type { CircuitBlock } from '../types';
import { POWER_AND_DRIVE_CIRCUITS } from './circuitsPowerDrive';
import { ANALOG_AND_MCU_CIRCUITS } from './circuitsAnalogMcu';
import { BUS_AND_INTERFACE_CIRCUITS } from './circuitsBus';

export const CIRCUIT_BLOCKS: CircuitBlock[] = [
  ...POWER_AND_DRIVE_CIRCUITS,
  ...ANALOG_AND_MCU_CIRCUITS,
  ...BUS_AND_INTERFACE_CIRCUITS,
];
