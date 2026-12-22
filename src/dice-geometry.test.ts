import { describe, expect, it } from 'vitest';
import { apply, bounceHeight, dot, faceNumbers, FACES, IMPACTS, orientation, resultFace, sub, travel } from './dice-geometry';

const close = (a: number[], b: number[]) => a.forEach((v, i) => expect(v).toBeCloseTo(b[i], 9));

describe('W100-Geometrie', () => {
  it('jede Fläche ist eben und zeigt nach außen', () => {
    for (const f of FACES) {
      for (const p of f.points) expect(dot(f.normal, sub(p, f.center))).toBeCloseTo(0, 9);
      expect(dot(f.normal, f.center)).toBeGreaterThan(0);
      expect(dot(f.up, f.normal)).toBeCloseTo(0, 9);
    }
  });

  it('am Ende liegt für jeden Wurf die Ergebnisfläche zur Kamera, die Zahl aufrecht', () => {
    for (let natural = 1; natural <= 100; natural++) {
      const face = resultFace(natural);
      for (const direction of [[1, 0], [0.9, -0.3], [-0.4, 0.8]] as [number, number][]) {
        const m = orientation(natural, 1, direction, 2.3);
        close(apply(m, face.normal), [0, 0, 1]);
        close(apply(m, face.up), [0, 1, 0]);
      }
      const numbers = faceNumbers(natural);
      expect(numbers[face.index]).toBe(natural);
      expect(new Set(numbers).size).toBe(10);
      for (const n of numbers) { expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(100); }
    }
  });

  it('unterwegs bleibt es eine echte Drehung und der Würfel kommt zur Ruhe', () => {
    for (const p of [0, 0.13, 0.5, 0.87, 0.95]) {
      const m = orientation(37, p, [1, -0.2], 2.3);
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) expect(dot(m[i], m[j])).toBeCloseTo(i === j ? 1 : 0, 9);
    }
    expect(travel(0)).toBe(0);
    expect(travel(1)).toBe(1);
    expect(bounceHeight(0)).toBe(1);
    for (const p of [...IMPACTS, 0.9, 1]) expect(bounceHeight(p)).toBeCloseTo(0, 9);
    for (let p = 0; p <= 1; p += 0.01) expect(bounceHeight(p)).toBeGreaterThanOrEqual(0);
  });
});
