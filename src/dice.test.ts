import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { canReroll, evaluate, rollD100 } from './dice';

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

describe('Kritisch und Patzer', () => {
  it('natürliche 96..100 sind immer Erfolg, auch unter dem Ziel', () => {
    for (let n = 96; n <= 100; n++) {
      const r = evaluate({ natural: n, skill: 1, bonus: 0, target: 160 });
      expect(r.total).toBeLessThan(160);
      expect(r.outcome).toBe('crit');
    }
  });
  it('natürliche 1..5 sind immer Fehlschlag, auch über dem Ziel', () => {
    for (let n = 1; n <= 5; n++) {
      const r = evaluate({ natural: n, skill: 100, bonus: 20, target: 80 });
      expect(r.total).toBeGreaterThanOrEqual(80);
      expect(r.outcome).toBe('fumble');
    }
  });
  it('Grenzen 5/6 und 95/96', () => {
    expect(evaluate({ natural: 5, skill: 100, bonus: 20, target: 80 }).outcome).toBe('fumble');
    expect(evaluate({ natural: 6, skill: 100, bonus: 20, target: 80 }).outcome).toBe('success');
    expect(evaluate({ natural: 6, skill: 1, bonus: 0, target: 80 }).outcome).toBe('fail');
    expect(evaluate({ natural: 95, skill: 1, bonus: 0, target: 160 }).outcome).toBe('fail');
    expect(evaluate({ natural: 96, skill: 1, bonus: 0, target: 160 }).outcome).toBe('crit');
    expect(evaluate({ natural: 95, skill: 100, bonus: 20, target: 160 }).outcome).toBe('success');
  });
  it('Krit/Patzer hängen nur am natürlichen Wurf, nicht am Bonus', () => {
    expect(evaluate({ natural: 4, skill: 100, bonus: 20, target: 80 }).outcome).toBe('fumble');
    expect(evaluate({ natural: 97, skill: 1, bonus: 0, target: 160 }).outcome).toBe('crit');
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

describe('Unterwürfeln', () => {
  const probe = (natural: number, bonus = 0, target = 0) => evaluate({ natural, bonus, skill: 40, target, under: true });
  it('wertet die Grenze einschließlich Fertigkeit und Modifikator aus', () => {
    expect(probe(40)).toEqual({ total: 0, outcome: 'success' });
    expect(probe(41).outcome).toBe('fail');
    expect(probe(50, 5, 5).outcome).toBe('success');
    expect(probe(40, -5).outcome).toBe('fail');
    expect(probe(1, -150).outcome).toBe('crit');
    expect(probe(100, 150, 150).outcome).toBe('fumble');
  });
});
