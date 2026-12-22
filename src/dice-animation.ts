import { CONFIG } from './config';
import { damageText, OUTCOME_LABEL } from './dice';
import { apply, bounceHeight, dot, faceNumbers, FACES, IMPACTS, orientation, resultFace, travel, unit, type Mat, type Vec } from './dice-geometry';
import { skillIcon } from './skill-icons';
import { icon } from './ui/icons';
import type { LogEntry } from './validate';
import './dice-animation.css';

export const DICE_DURATION = 4800;
const ROLL_MS = 1750;
/** Abstand der Kamera in Würfelradien: leichte Perspektive */
const CAMERA = 4.6;
const LIGHT = unit([-0.5, 0.65, 0.75]);
const HALF = unit([LIGHT[0], LIGHT[1], LIGHT[2] + 1]);
const TURNS = 2.3;

/** Icon zum Wurf: Begabung, Fertigkeit oder Waffe. */
function rollIcon(entry: LogEntry): string {
  const talent = CONFIG.talents.find((t) => entry.skill === `Begabung: ${t.label}` || entry.skill === t.label);
  return talent ? talent.key : skillIcon(entry.skill, entry.attack ? 'waffe' : 'target');
}

type Point = [number, number];
interface Pose { x: number; y: number; radius: number; rotation: Mat }

/** Zeichnet den Würfel als geschliffenes Glas: Rückseiten, leuchtender Kern, Vorderseiten mit Kanten und Zahlen. */
function drawDie(ctx: CanvasRenderingContext2D, pose: Pose, numbers: number[], opts: { ghost?: number; glow?: string; lit?: number; result?: number } = {}) {
  const { x, y, radius, rotation } = pose;
  const project = (v: Vec): Point => { const s = CAMERA / (CAMERA - v[2]); return [x + v[0] * radius * s, y - v[1] * radius * s]; };
  const faces = FACES.map((face) => {
    const normal = apply(rotation, face.normal), center = apply(rotation, face.center);
    const points = face.points.map((point) => project(apply(rotation, point)));
    // Sichtbar, wenn die Fläche zur Kamera zeigt (perspektivisch gerechnet)
    const front = dot(normal, [-center[0], -center[1], CAMERA - center[2]]) > 0;
    return { face, normal, center, points, front };
  }).sort((a, b) => a.center[2] - b.center[2]);
  const trace = (points: Point[]) => { ctx.beginPath(); ctx.moveTo(...points[0]); for (const point of points.slice(1)) ctx.lineTo(...point); ctx.closePath(); };

  if (opts.ghost) {
    // Bewegungsspur: nur die Silhouette
    ctx.fillStyle = `rgba(190,225,255,${opts.ghost})`;
    for (const f of faces) if (f.front) { trace(f.points); ctx.fill(); }
    return;
  }

  ctx.lineJoin = 'round';
  for (const f of faces) {
    if (f.front) continue;
    trace(f.points);
    ctx.fillStyle = 'rgba(7,14,27,.82)'; ctx.fill();
    ctx.lineWidth = Math.max(.6, radius * .012); ctx.strokeStyle = 'rgba(170,210,255,.22)'; ctx.stroke();
  }
  // Lichthof um den Würfel
  ctx.save();
  ctx.shadowColor = opts.glow ? `${opts.glow}aa` : 'rgba(140,200,255,.55)'; ctx.shadowBlur = radius * .3;
  ctx.fillStyle = 'rgba(7,14,27,.9)';
  for (const f of faces) if (f.front) { trace(f.points); ctx.fill(); }
  ctx.restore();
  // Leuchtender Kern, der durch das Glas scheint
  const core = ctx.createRadialGradient(x, y, 0, x, y, radius * .95);
  core.addColorStop(0, opts.glow ? `${opts.glow}55` : 'rgba(120,190,255,.30)');
  core.addColorStop(1, 'rgba(120,190,255,0)');
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = core;
  ctx.beginPath(); ctx.arc(x, y, radius * .95, 0, Math.PI * 2); ctx.fill(); ctx.restore();

  for (const f of faces) {
    if (!f.front) continue;
    const diffuse = Math.max(0, dot(f.normal, LIGHT));
    const facing = Math.max(0, f.normal[2]);
    const specular = Math.max(0, dot(f.normal, HALF)) ** 34;
    const isResult = f.face.index === opts.result;
    const lit = isResult ? (opts.lit ?? 0) : 0;
    const shade = (k: number) => {
      const t = Math.min(1, diffuse ** 1.7 * k + lit * .1);
      return `rgba(${Math.round(9 + 104 * t)},${Math.round(17 + 136 * t)},${Math.round(32 + 166 * t)},.9)`;
    };
    trace(f.points);
    const body = ctx.createLinearGradient(...f.points[0], ...f.points[2]);
    body.addColorStop(0, shade(1.3)); body.addColorStop(.5, shade(.8)); body.addColorStop(1, shade(.42));
    ctx.fillStyle = body; ctx.fill();
    ctx.save(); ctx.clip();
    const [cx, cy] = project(f.center);
    // Glanz quer über die Fläche, wie auf poliertem Glas
    const gloss = ctx.createLinearGradient(...f.points[1], ...f.points[3]);
    gloss.addColorStop(0, `rgba(255,255,255,${.16 * facing})`); gloss.addColorStop(.45, 'rgba(255,255,255,0)');
    ctx.fillStyle = gloss; ctx.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);
    if (specular > .01) {
      const shine = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * .85);
      shine.addColorStop(0, `rgba(255,255,255,${specular * .75})`); shine.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shine; ctx.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4);
    }
    // Lichtkante am Rand: flach gesehene Flächen leuchten stärker
    const rim = (1 - facing) ** 3 * .5;
    if (rim > .01) { ctx.fillStyle = `rgba(200,230,255,${rim})`; ctx.fillRect(x - radius * 2, y - radius * 2, radius * 4, radius * 4); }
    // Fase innen
    ctx.beginPath();
    f.points.forEach(([px, py], i) => { const q: Point = [cx + (px - cx) * .88, cy + (py - cy) * .88]; if (i) ctx.lineTo(...q); else ctx.moveTo(...q); });
    ctx.closePath(); ctx.lineWidth = Math.max(.6, radius * .01); ctx.strokeStyle = `rgba(255,255,255,${.07 + diffuse * .12})`; ctx.stroke();

    // Zahl in der Ebene der Fläche: Basisvektoren perspektivisch abbilden
    const visible = Math.min(1, Math.max(0, (facing - .12) / .45));
    if (visible > 0) {
      const up = apply(rotation, f.face.up), right: Vec = [up[1] * f.normal[2] - up[2] * f.normal[1], up[2] * f.normal[0] - up[0] * f.normal[2], up[0] * f.normal[1] - up[1] * f.normal[0]];
      const step = .05;
      const at = (d: Vec): Point => project([f.center[0] + d[0] * step, f.center[1] + d[1] * step, f.center[2] + d[2] * step]);
      const [rx, ry] = at(right), [ux, uy] = at(up);
      // Kanvas-y zeigt nach unten, deshalb die Hochachse umkehren
      ctx.transform((rx - cx) / step, (ry - cy) / step, -(ux - cx) / step, -(uy - cy) / step, cx, cy);
      const text = String(numbers[f.face.index]);
      const size = text.length > 2 ? .31 : .42;
      ctx.font = `800 ${size}px system-ui, -apple-system, 'Segoe UI', sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = `rgba(3,8,16,${.75 * visible})`; ctx.fillText(text, .014, .1);
      if (lit && opts.glow) { ctx.shadowColor = opts.glow; ctx.shadowBlur = radius * .28 * lit; }
      ctx.fillStyle = `rgba(246,251,255,${visible})`; ctx.fillText(text, 0, .08);
      ctx.shadowBlur = 0;
      // Strich unter Zahlen, die kopfüber anders gelesen würden
      if (/^[01689]+$/.test(text) && /[69]/.test(text)) ctx.fillRect(-size * .28 * text.length, .08 + size * .5, size * .56 * text.length, size * .07);
    }
    ctx.restore();
    trace(f.points);
    ctx.lineWidth = Math.max(1, radius * .026);
    ctx.strokeStyle = isResult && lit && opts.glow ? opts.glow : `rgba(232,245,255,${.42 + diffuse * .5})`;
    if (isResult && lit && opts.glow) { ctx.shadowColor = opts.glow; ctx.shadowBlur = radius * .22 * lit; }
    ctx.stroke(); ctx.shadowBlur = 0;
  }
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = cls;
  node.append(...children);
  return node;
}

/**
 * Ein W100 wird über die Karte geworfen, hüpft aus und bleibt mit dem gewürfelten Wert oben liegen.
 * Danach erscheint die Ergebnisanzeige. `at` friert die Animation für Prüfungen an einer Stelle ein.
 */
export function playDice(entry: LogEntry, onDone?: () => void, at?: number): () => void {
  const overlay = el('div', 'dice-overlay');
  const canvas = document.createElement('canvas'); canvas.setAttribute('aria-hidden', 'true');
  const modifier = (entry.modifier ?? 0) + (entry.under ? -entry.bonus : entry.bonus);
  const parts = el('div', 'dice-parts',
    el('span', 'dice-part', icon('dice'), el('b', '', String(entry.natural))),
    el('span', 'dice-op', entry.under ? '−' : '+'),
    el('span', 'dice-part', icon(rollIcon(entry)), el('b', '', String(entry.value))));
  if (modifier) parts.append(el('span', 'dice-op', modifier > 0 ? '+' : '−'), el('span', 'dice-part', el('b', '', String(Math.abs(modifier)))));
  const success = entry.outcome === 'crit' || entry.outcome === 'success';
  const result = el('div', `dice-outcome ${entry.outcome} ${success ? 'good' : 'bad'}`,
    el('span', 'dice-title', `${entry.char} · ${entry.skill}`),
    el('strong', 'dice-total', String(entry.total)),
    parts,
    el('span', 'dice-verdict', OUTCOME_LABEL[entry.outcome] + (entry.reroll ? ' · Geistesblitz' : '')));
  result.setAttribute('role', 'status');
  if (entry.attack) result.append(el('b', 'dice-damage', damageText(entry)));
  overlay.append(canvas, result); document.body.append(overlay);

  const ctx = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const numbers = faceNumbers(entry.natural);
  const face = resultFace(entry.natural).index;
  const glow = success ? '#8fe3b0' : '#f0a097';
  const start = performance.now();
  let raf = 0;
  let done = false;
  const close = () => { if (done) return; done = true; cancelAnimationFrame(raf); clearTimeout(timeout); overlay.remove(); onDone?.(); };
  const timeout = at === undefined ? window.setTimeout(close, DICE_DURATION) : 0;

  function frame(now: number) {
    const elapsed = at === undefined ? now - start : at * ROLL_MS;
    const p = reduced ? 1 : Math.max(0, Math.min(1, elapsed / ROLL_MS));
    const after = reduced ? 1 : Math.max(0, Math.min(1, (elapsed - ROLL_MS) / 650));
    const w = overlay.clientWidth, h = overlay.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      const radius = Math.min(98, w * .115, h * .135);
      // Wurf von links unten zur Mitte, in leichtem Bogen
      const from: Point = [-radius * 1.8, h * .5], to: Point = [w * .5, h * .27];
      const length = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const direction: Point = [(to[0] - from[0]) / length, (to[1] - from[1]) / length];
      const pose = (q: number): Pose & { height: number } => {
        const t = travel(q), height = bounceHeight(q), bow = Math.sin(t * Math.PI) * h * .05;
        return {
          x: from[0] + (to[0] - from[0]) * t - direction[1] * bow,
          y: from[1] + (to[1] - from[1]) * t + direction[0] * bow,
          radius: radius * (1 + height * .42),
          rotation: orientation(entry.natural, q, [direction[0], -direction[1]], TURNS),
          height,
        };
      };
      const now3d = pose(p);

      // Abdunklung hinter Würfel und Anzeige, damit beides über jeder Karte lesbar ist
      const veil = Math.min(1, Math.max(0, (p - .55) / .45));
      if (veil > 0) {
        const shade = ctx.createRadialGradient(to[0], h * .42, 0, to[0], h * .42, Math.max(w, h) * .46);
        shade.addColorStop(0, `rgba(4,9,18,${.5 * veil})`); shade.addColorStop(1, 'rgba(4,9,18,0)');
        ctx.fillStyle = shade; ctx.fillRect(0, 0, w, h);
      }

      // Schatten auf dem Tisch: je höher der Würfel, desto weiter weg und weicher
      const sx = now3d.x + now3d.height * radius * .5, sy = now3d.y + radius * .16 + now3d.height * radius * .85;
      const sr = radius * (1.02 + now3d.height * .5);
      const shadow = ctx.createRadialGradient(sx, sy, sr * .15, sx, sy, sr);
      shadow.addColorStop(0, `rgba(0,0,0,${.6 - now3d.height * .32})`); shadow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shadow; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();

      // Aufprall: Ring und Funken an der Stelle, an der der Würfel aufsetzt
      IMPACTS.forEach((moment, i) => {
        const age = (p - moment) / .15;
        if (age < 0 || age > 1) return;
        const hit = pose(moment), power = 1 - i * .19;
        ctx.lineWidth = radius * .05 * (1 - age) * power;
        ctx.strokeStyle = `rgba(215,238,255,${(1 - age) * .55 * power})`;
        ctx.beginPath(); ctx.arc(hit.x, hit.y + radius * .12, radius * (.75 + 1.25 * age), 0, Math.PI * 2); ctx.stroke();
        ctx.lineWidth = Math.max(1, radius * .022); ctx.lineCap = 'round';
        for (let k = 0; k < 9; k++) {
          const angle = k * 2.399 + i * 1.3, near = radius * (.95 + age * 1.5), far = near + radius * .2 * (1 - age) * power;
          ctx.strokeStyle = `rgba(235,247,255,${(1 - age) * .7 * power})`;
          ctx.beginPath(); ctx.moveTo(hit.x + Math.cos(angle) * near, hit.y + Math.sin(angle) * near * .9);
          ctx.lineTo(hit.x + Math.cos(angle) * far, hit.y + Math.sin(angle) * far * .9); ctx.stroke();
        }
      });

      // Bewegungsspur, solange der Würfel schnell ist
      if (p < .8 && !reduced) for (const [back, alpha] of [[.05, .05], [.032, .09], [.016, .14]] as Point[]) if (p - back > 0) drawDie(ctx, pose(p - back), numbers, { ghost: alpha * (1 - p) });

      // Nach dem Liegenbleiben: Ring in der Farbe des Ergebnisses, die Ergebnisfläche leuchtet auf
      if (p >= 1 && after < 1) {
        ctx.lineWidth = radius * .06 * (1 - after);
        ctx.strokeStyle = `${glow}${Math.round((1 - after) * 200).toString(16).padStart(2, '0')}`;
        ctx.beginPath(); ctx.arc(now3d.x, now3d.y, radius * (1.05 + 1.5 * after), 0, Math.PI * 2); ctx.stroke();
      }
      const pop = p >= 1 ? 1 + .07 * Math.sin(Math.PI * after) : 1;
      drawDie(ctx, { ...now3d, radius: now3d.radius * pop }, numbers, { result: face, glow: p >= 1 ? glow : undefined, lit: p >= 1 ? Math.min(1, after * 1.6) : 0 });
    }
    if (p >= 1 || !ctx) result.classList.add('visible');
    if (!done && at === undefined && (p < 1 || after < 1)) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return close;
}
