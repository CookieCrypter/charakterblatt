import { CONFIG } from './config';

export type Outcome = 'crit' | 'success' | 'fail' | 'fumble';

function randomUint32(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0];
}

/**
 * W100 (1..100) mit Rejection Sampling, damit kein Modulo-Bias entsteht.
 * `source` ist nur für Tests austauschbar.
 */
export function rollD100(source: () => number = randomUint32): number {
  const range = 0x1_0000_0000; // 2^32
  const limit = range - (range % 100);
  for (;;) {
    const x = source();
    if (x < limit) return (x % 100) + 1;
  }
}

export interface EvalInput {
  natural: number;
  skill: number;
  bonus: number;
  target: number;
  under?: boolean;
}

export function evaluate({ natural, skill, bonus, target, under }: EvalInput): { total: number; outcome: Outcome } {
  const total = under ? natural - skill - bonus : natural + skill + bonus;
  const rank = under ? 101 - natural : natural;
  let outcome: Outcome;
  if (rank >= CONFIG.crit.min) outcome = 'crit';
  else if (rank <= CONFIG.fumble.max) outcome = 'fumble';
  else outcome = (under ? total <= target : total >= target) ? 'success' : 'fail';
  return { total, outcome };
}

export function isSuccess(outcome: Outcome): boolean {
  return outcome === 'crit' || outcome === 'success';
}

export const OUTCOME_LABEL: Record<Outcome, string> = {
  crit: 'Crit',
  success: 'Erfolg',
  fail: 'Misserfolg',
  fumble: 'Patzer',
};

/**
 * Geistesblitz-Regel: Neu würfeln nur nach einem normalen Misserfolg (kein Patzer),
 * wenn noch ein Geistesblitzpunkt übrig ist und der Wurf nicht selbst schon ein Neuwurf war.
 */
export function canReroll(outcome: Outcome, gbp: number, alreadyReroll: boolean): boolean {
  return outcome === 'fail' && gbp > 0 && !alreadyReroll;
}
