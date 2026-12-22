import { CONFIG } from './config';
import { damageText, OUTCOME_LABEL } from './dice';
import { skillIcon } from './skill-icons';
import { icon } from './ui/icons';
import type { LogEntry } from './validate';
import './dice-animation.css';

export const DICE_DURATION = 4600;
const ROLL_MS = 1500;

/** Icon zum Wurf: Begabung, Fertigkeit oder Waffe. */
function rollIcon(entry: LogEntry): string {
  const talent = CONFIG.talents.find((t) => entry.skill === `Begabung: ${t.label}` || entry.skill === t.label);
  return talent ? talent.key : skillIcon(entry.skill, entry.attack ? 'waffe' : 'target');
}

/** Zehneck mit Kanten zur Mitte: die Vorderansicht eines W100. */
function drawDie(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number, angle: number, text: string) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.save();
  ctx.scale(1, .26);
  const shadow = ctx.createRadialGradient(0, radius * 4.1, 0, 0, radius * 4.1, radius * 1.2);
  shadow.addColorStop(0, 'rgba(0,0,0,.6)'); shadow.addColorStop(1, 'transparent');
  ctx.fillStyle = shadow; ctx.fillRect(-radius * 1.3, radius * 2.8, radius * 2.6, radius * 2.6);
  ctx.restore();
  ctx.rotate(angle);
  const corner = (i: number, r = radius): [number, number] => [Math.sin(i * Math.PI / 5) * r, -Math.cos(i * Math.PI / 5) * r];
  const body = ctx.createLinearGradient(-radius, -radius, radius, radius);
  body.addColorStop(0, '#5d7288'); body.addColorStop(.5, '#22303f'); body.addColorStop(1, '#0d1622');
  ctx.beginPath();
  for (let i = 0; i < 10; i++) ctx.lineTo(...corner(i));
  ctx.closePath();
  ctx.fillStyle = body; ctx.fill();
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(1.5, radius * .035); ctx.strokeStyle = '#e8f5ff'; ctx.stroke();
  // Mittlere Fläche und Kanten zu den Ecken
  ctx.lineWidth = Math.max(1, radius * .018); ctx.strokeStyle = '#def1ff66';
  ctx.beginPath();
  for (let i = 0; i < 10; i += 2) ctx.lineTo(...corner(i, radius * .62));
  ctx.closePath();
  ctx.fillStyle = '#0b1522cc'; ctx.fill(); ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 10; i += 2) { ctx.moveTo(...corner(i, radius * .62)); ctx.lineTo(...corner(i)); }
  ctx.stroke();
  ctx.rotate(-angle);
  ctx.font = `800 ${radius * (text.length > 2 ? .5 : .62)}px system-ui, sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f6fbff';
  ctx.fillText(text, 0, radius * .03);
  ctx.restore();
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, ...children: (Node | string)[]): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  node.className = cls;
  node.append(...children);
  return node;
}

/** Ein W100 rollt aus und zeigt genau den gewürfelten Wert. Danach erscheint die Ergebnisanzeige. */
export function playDice(entry: LogEntry, onDone?: () => void): () => void {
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
  const start = performance.now();
  let raf = 0;
  let done = false;
  const close = () => { if (done) return; done = true; cancelAnimationFrame(raf); clearTimeout(timeout); overlay.remove(); onDone?.(); };
  const timeout = window.setTimeout(close, DICE_DURATION);
  function frame(now: number) {
    const p = reduced ? 1 : Math.max(0, Math.min(1, (now - start) / ROLL_MS));
    const w = overlay.clientWidth, h = overlay.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) { canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    if (ctx) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, w, h);
      const radius = Math.min(88, w * .13, h * .15);
      const travel = 1 - (1 - p) ** 3;
      // Kürzer und flacher werdende Hüpfer
      const impacts = [0, .4, .68, .86, 1];
      let lift = 0;
      for (let i = 1; i < impacts.length; i++) {
        const span = impacts[i] - impacts[i - 1], t = (p - impacts[i - 1]) / span;
        if (t >= 0 && t <= 1) lift = 9 * span * span * t * (1 - t);
      }
      const x = -radius + (w * .5 + radius) * travel;
      const y = h * .3 - lift * radius * 2.4;
      // Solange der Würfel rollt, wechseln die Zahlen. Am Ende steht immer der gewürfelte Wert.
      const settled = p >= .86;
      const flicker = 1 + Math.floor(Math.abs(Math.sin(Math.floor((now - start) / 70) * 12.9898) * 43758.5453) % 100);
      drawDie(ctx, x, y, radius, (1 - travel) * Math.PI * 5, String(settled ? entry.natural : flicker));
    }
    if (p >= 1 || !ctx) result.classList.add('visible');
    if (!done && p < 1) raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);
  return close;
}
