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
  return rollDie(100, source);
}

export function rollDie(sides: 10 | 100, source: () => number = randomUint32): number {
  const range = 0x1_0000_0000; // 2^32
  const limit = range - (range % sides);
  for (;;) {
    const x = source();
    if (x < limit) return (x % sides) + 1;
  }
}

export function rollDamage(weaponClass: number, source: () => number = randomUint32): number {
  if (!Number.isInteger(weaponClass) || weaponClass < 1 || weaponClass > 5) throw new RangeError('Waffenklasse');
  return rollDie(10, source) + weaponClass;
}

export function damageText(e: { attack?: boolean; damage?: number; weaponClass?: number }): string {
  if (!e.attack || e.damage === undefined || !e.weaponClass) return '';
  return e.damage ? `${e.damage} Schaden (W10: ${e.damage - e.weaponClass} + ${e.weaponClass})` : '0 Schaden';
}

export interface EvalInput {
  natural: number;
  skill: number;
  bonus: number;
  target: number;
}

export function evaluate({ natural, skill, bonus, target }: EvalInput): { total: number; outcome: Outcome } {
  const total = natural + skill + bonus;
  if (total >= target) return { total, outcome: natural >= CONFIG.crit.min ? 'crit' : 'success' };
  return { total, outcome: natural <= CONFIG.fumble.max ? 'fumble' : 'fail' };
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
