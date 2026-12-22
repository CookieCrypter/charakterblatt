import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { canReroll, evaluate, rollDamage, rollD100 } from './dice';

describe('Schwierigkeitsstufen', () => {
  for (const d of CONFIG.difficulties) {
    for (const bonus of CONFIG.bonuses) {
      // natürlicher Wurf 50 liegt weder im Krit- noch im Patzerbereich
      const skill = 40;
      const needed = d.target - 50 - skill - bonus; // fehlende Punkte aufs Ziel
      it(`${d.label}, Bonus +${bonus}: knapp darunter / genau / darüber`, () => {
        const nat = 50;
        // Skill so anpassen, dass total = target - 1, target, target + 1
        const under = evaluate({ natural: nat, skill: skill + needed - 1, bonus, target: d.target });
        const at = evaluate({ natural: nat, skill: skill + needed, bonus, target: d.target });
        const over = evaluate({ natural: nat, skill: skill + needed + 1, bonus, target: d.target });
        expect(under.total).toBe(d.target - 1);
        expect(under.outcome).toBe('fail');
        expect(at.total).toBe(d.target);
        expect(at.outcome).toBe('success');
        expect(over.total).toBe(d.target + 1);
        expect(over.outcome).toBe('success');
      });
    }
  }

  it('Zielwerte entsprechen der Vorgabe', () => {
    expect(CONFIG.difficulties.map((d) => d.target)).toEqual([80, 100, 120, 140, 150]);
    expect(CONFIG.bonuses).toEqual([-20, -15, -10, -5, 5, 10, 15, 20]);
  });

  it('Bonus fließt in die Summe ein', () => {
    expect(evaluate({ natural: 40, skill: 50, bonus: 0, target: 100 }).outcome).toBe('fail');
    expect(evaluate({ natural: 40, skill: 50, bonus: 10, target: 100 }).outcome).toBe('success');
    expect(evaluate({ natural: 40, skill: 50, bonus: 20, target: 110 }).total).toBe(110);
  });
});

describe('Arens Athletik gegen Schwierigkeit 100', () => {
  const probe = (natural: number, bonus = 0) => evaluate({ natural, skill: 30, bonus, target: 100 });
  it.each([[69, 99, 'fail'], [70, 100, 'success'], [71, 101, 'success']] as const)(
    'W100 %i ergibt %i', (natural, total, outcome) => expect(probe(natural)).toEqual({ total, outcome }));
  it('wendet den SL-Modifikator genau einmal an', () => {
    expect(probe(65, 5)).toEqual({ total: 100, outcome: 'success' });
    expect(probe(74, -5)).toEqual({ total: 99, outcome: 'fail' });
  });
  it('Krit und Patzer können den Zielvergleich nicht umkehren', () => {
    for (let natural = 1; natural <= 100; natural++) {
      for (const target of [0, 30, 80, 100, 150]) {
        const { total, outcome } = evaluate({ natural, skill: 30, bonus: 0, target });
        expect(total).toBe(natural + 30);
        expect(['crit', 'success'].includes(outcome)).toBe(total >= target);
      }
    }
    expect(probe(96).outcome).toBe('crit');
    expect(probe(95).outcome).toBe('success');
    expect(probe(5).outcome).toBe('fumble');
    expect(probe(6).outcome).toBe('fail');
  });
});

describe('rollD100', () => {
  it('bleibt über viele Würfe in 1..100 und trifft beide Ränder', () => {
    const seen = new Set<number>();
    for (let i = 0; i < 20000; i++) {
      const r = rollD100();
      expect(Number.isInteger(r)).toBe(true);
      expect(r).toBeGreaterThanOrEqual(1);
      expect(r).toBeLessThanOrEqual(100);
      seen.add(r);
    }
    expect(seen.has(1)).toBe(true);
    expect(seen.has(100)).toBe(true);
  });
  it('verwirft Werte im ungleichmäßigen Randbereich (Rejection Sampling)', () => {
    const limit = 0x1_0000_0000 - (0x1_0000_0000 % 100);
    const seq = [0xffffffff, limit, limit - 1];
    const r = rollD100(() => seq.shift()!);
    expect(r).toBe(((limit - 1) % 100) + 1);
    expect(seq.length).toBe(0);
  });
  it('Quelle 0 -> 1, Quelle 99 -> 100', () => {
    expect(rollD100(() => 0)).toBe(1);
    expect(rollD100(() => 99)).toBe(100);
  });
});

describe('Geistesblitz', () => {
  it('nur nach normalem Misserfolg mit mindestens einem Punkt, nie nach einem Neuwurf', () => {
    expect(canReroll('fail', 1, false)).toBe(true);
    expect(canReroll('fail', 3, false)).toBe(true);
  });
  it('kein Neuwurf bei Erfolg, Crit oder Patzer', () => {
    expect(canReroll('success', 2, false)).toBe(false);
    expect(canReroll('crit', 2, false)).toBe(false);
    expect(canReroll('fumble', 2, false)).toBe(false);
  });
  it('kein Neuwurf ohne Punkte', () => {
    expect(canReroll('fail', 0, false)).toBe(false);
    expect(canReroll('fail', -1, false)).toBe(false);
  });
  it('ein Neuwurf kann nicht erneut gewürfelt werden', () => {
    expect(canReroll('fail', 5, true)).toBe(false);
  });
});

it('würfelt für jede Klasse exakt einen W10 und addiert die Klasse', () => {
  for (let k = 1; k <= 5; k++) {
    for (let d = 0; d < 10; d++) {
      let calls = 0;
      expect(rollDamage(k, () => { calls++; return d; })).toBe(d + 1 + k);
      expect(calls).toBe(1);
    }
  }
  expect(() => rollDamage(6)).toThrow();
});
