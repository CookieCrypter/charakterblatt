/**
 * Geometrie des W100: ein zehnflächiger Würfel (pentagonales Trapezoeder) und die Drehungen,
 * mit denen er rollt. Reine Mathematik ohne DOM, damit sie sich testen lässt.
 */
export type Vec = [number, number, number];
/** Drehmatrix, zeilenweise. */
export type Mat = [Vec, Vec, Vec];

export const dot = (a: Vec, b: Vec) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const sub = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (v: Vec): Vec => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
export const apply = (m: Mat, v: Vec): Vec => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];
export const IDENTITY: Mat = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

export function multiply(a: Mat, b: Mat): Mat {
  const col = (i: number): Vec => [b[0][i], b[1][i], b[2][i]];
  const c = [col(0), col(1), col(2)];
  return a.map((row) => [dot(row, c[0]), dot(row, c[1]), dot(row, c[2])]) as Mat;
}

/** Drehung um eine Achse (Rodrigues). */
export function axisAngle(axis: Vec, angle: number): Mat {
  const [x, y, z] = unit(axis), c = Math.cos(angle), s = Math.sin(angle), t = 1 - c;
  return [
    [t * x * x + c, t * x * y - s * z, t * x * z + s * y],
    [t * x * y + s * z, t * y * y + c, t * y * z - s * x],
    [t * x * z - s * y, t * y * z + s * x, t * z * z + c],
  ];
}

export interface Face {
  index: number;
  /** Spitze am Pol, linke Ecke, äußere Ecke, rechte Ecke */
  points: [Vec, Vec, Vec, Vec];
  normal: Vec;
  center: Vec;
  /** Richtung in der Fläche, in der die Zahl "oben" hat (zum Pol) */
  up: Vec;
}

const HEIGHT = 0.92;
const COS36 = Math.cos(Math.PI / 5);
// Mit diesem Versatz liegen die vier Ecken jeder Fläche in einer Ebene.
const OFFSET = HEIGHT * (1 - COS36) / (1 + COS36);
const RING: Vec[] = Array.from({ length: 10 }, (_, i) => [Math.cos(i * Math.PI / 5), Math.sin(i * Math.PI / 5), i % 2 ? OFFSET : -OFFSET]);

export const FACES: Face[] = RING.map((tip, index) => {
  const pole: Vec = [0, 0, index % 2 ? -HEIGHT : HEIGHT];
  const points: [Vec, Vec, Vec, Vec] = [pole, RING[(index + 9) % 10], tip, RING[(index + 1) % 10]];
  const center: Vec = [0, 1, 2].map((k) => points.reduce((sum, p) => sum + p[k], 0) / 4) as Vec;
  let normal = unit(cross(sub(points[1], points[0]), sub(points[2], points[0])));
  if (dot(normal, center) < 0) normal = [-normal[0], -normal[1], -normal[2]];
  return { index, points, normal, center, up: unit(sub(pole, tip)) };
});

/** Drehung, nach der die Fläche zur Kamera (+z) zeigt und ihre Zahl aufrecht (+y) steht. */
export function faceToCamera(face: Face): Mat {
  return [cross(face.up, face.normal), face.up, face.normal];
}

/** Fläche, auf der das Ergebnis steht. */
export const resultFace = (natural: number) => FACES[((natural % 10) + 10) % 10];

/** Zahlen der zehn Flächen: das Ergebnis auf seiner Fläche, sonst andere Werte von 1 bis 100. */
export function faceNumbers(natural: number): number[] {
  const k = resultFace(natural).index;
  return FACES.map((f) => (f.index === k ? natural : ((natural - 1 + ((f.index - k + 10) % 10) * 37) % 100) + 1));
}

/** Höhe über dem Tisch (0 bis 1) beim Einwurf: erst fallen, dann immer flachere Hüpfer. */
export const IMPACTS = [0.22, 0.46, 0.64, 0.77, 0.86];
const PEAKS = [0.6, 0.3, 0.13, 0.05];
export function bounceHeight(p: number): number {
  if (p <= IMPACTS[0]) return 1 - (p / IMPACTS[0]) ** 2;
  for (let i = 0; i < PEAKS.length; i++) {
    const a = IMPACTS[i], b = IMPACTS[i + 1];
    if (p <= b) { const t = (p - a) / (b - a); return PEAKS[i] * 4 * t * (1 - t); }
  }
  return 0;
}

/** Zurückgelegter Anteil des Wegs: schnell hinein, weich auslaufend. */
export const travel = (p: number) => 1 - (1 - Math.min(1, Math.max(0, p))) ** 2.4;

/**
 * Lage des Würfels zum Zeitpunkt p (0 bis 1). `direction` ist die Rollrichtung auf dem Tisch (x rechts, y oben),
 * `turns` die Strecke in Umdrehungen. Bei p = 1 liegt die Ergebnisfläche exakt zur Kamera.
 */
export function orientation(natural: number, p: number, direction: [number, number], turns: number): Mat {
  const q = Math.min(1, Math.max(0, p));
  const dir: Vec = unit([direction[0], direction[1], 0]);
  const rollAxis = cross([0, 0, 1], dir);
  const remaining = 1 - travel(q);
  const roll = axisAngle(rollAxis, -remaining * turns * 2 * Math.PI);
  const tumble = axisAngle(dir, (1 - q) ** 1.6 * 1.7 * Math.PI);
  const spin = axisAngle([0, 0, 1], (1 - q) ** 2 * 1.9 * Math.PI);
  // Kurzes Nachwippen nach dem letzten Aufsetzen
  const s = Math.max(0, (q - IMPACTS[IMPACTS.length - 1]) / (1 - IMPACTS[IMPACTS.length - 1]));
  const wobble = axisAngle([0.8, 0.6, 0], q < 1 ? 0.2 * (1 - s) ** 2 * Math.sin(s * Math.PI * 3) : 0);
  return multiply(wobble, multiply(spin, multiply(tumble, multiply(roll, faceToCamera(resultFace(natural))))));
}
