import { assessDesign, assessTradeoff } from './studio';
import { sameBoardRevision } from './boardEvidence';

/** Nominal, unloaded divider. R in kΩ, C in nF, τ in µs. */
export type ProductSpec = {
  key: string;
  board: string;
  r1: number;
  r2: number;
  c1: number;
  vin: number;
  finalV: number;
  tauUs: number;
  ready: boolean;
};

export const DEFAULT_BOARD = 'CTRL-MAIN Rev B';
export const boardName = (raw: string) => raw.trim().replace(/\s+/g, ' ');
export function validBoard(value: string) {
  const name = boardName(value);
  return /^[\p{L}\d][\p{L}\d ._-]{1,39}$/u.test(name) && sameBoardRevision(name, name)
    && !/\srev[. _-]*a(?:[.\d].*)?$/i.test(name);
}

// The comparison is valid only for the baseline circuit that passed the Rev A exercise.
// Numeric normalization keeps 20 and 20.0 equivalent.
export function baselineKey(designA: string[]) {
  const a = assessDesign(designA, 'A');
  return a.passed ? ['A', designA[0], a.rt, a.rb, a.c].join('/') : '';
}

export function productSpec(boardInput: string, design: string[], proof: string[]): ProductSpec {
  const b = assessDesign(design, 'B');
  const board = boardName(boardInput);
  const ready = validBoard(board) && b.passed && b.buffer && assessTradeoff(proof).passed;
  const [r1, r2, c1] = ready ? [b.rt, b.rb, b.c] : [80, 20, 10];
  const vin = 15;
  const key = ready ? [board.toUpperCase(), 'B', r1, r2, c1].join('/') : 'demo/B/80/20/10';
  return {
    board, key, ready, r1, r2, c1, vin,
    finalV: vin * r2 / (r1 + r2),
    tauUs: r1 * r2 / (r1 + r2) * c1,
  };
}
