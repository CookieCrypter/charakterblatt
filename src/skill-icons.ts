/**
 * Ein Icon je Fertigkeit. `skillIcon` ist die einzige Stelle, die einem Namen ein Icon zuordnet,
 * damit Würfelansicht, Kampf und Bearbeiten überall dasselbe zeigen.
 */
import type { Shape } from './item-icons';

const p = (d: string): Shape => ['path', { d }];
const c = (cx: number, cy: number, r: number, fill = false): Shape =>
  ['circle', { cx: String(cx), cy: String(cy), r: String(r), ...(fill ? { fill: 'currentColor' } : {}) }];
const r = (x: number, y: number, width: number, height: number, rx = 1): Shape =>
  ['rect', { x: String(x), y: String(y), width: String(width), height: String(height), rx: String(rx) }];

export const SKILL_SHAPES: Record<string, Shape[]> = {
  athletik: [c(15, 4.5, 2), p('M13.5 9l-4.5 1.5L7.5 14M13.5 9l.5 5-3.5 3-2 4M14 14l3 2.5 1 4.5M13.5 9l3.5 2 3-1.5')],
  falle: [p('M3 16h18M5 16l2-5 2 5 2-5 2 5 2-5 2 5M12 16v4M8 20h8')],
  kapuze: [p('M12 2c-5 3-8 8-8 13l3 6h10l3-6c0-5-3-10-8-13zM8 14c0-3 2-5 4-5s4 2 4 5c-1 2-2.5 3-4 3s-3-1-4-3z'), c(10.5, 13.5, 0.6, true), c(13.5, 13.5, 0.6, true)],
  funke: [p('M12 2v5M12 17v5M2 12h5M17 12h5M5.5 5.5l3 3M15.5 15.5l3 3M18.5 5.5l-3 3M8.5 15.5l-3 3')],
  schloss: [r(4, 2, 16, 20, 3), c(12, 9, 2.5), p('M11 11.5L10 17h4l-1-5.5')],
  klingen: [p('M4 3l10 10M20 3L10 13M13.5 12.5l3 3M10.5 12.5l-3 3M15 17l4 4M9 17l-4 4M18 14l-4 4M6 14l4 4')],
  steuer: [c(12, 12, 9), c(12, 12, 2.5), p('M12 3v6.5M3.6 15l6-2M20.4 15l-6-2')],
  dna: [p('M7 2c0 6 10 6 10 12s-10 4-10 8M17 2c0 6-10 6-10 12s10 4 10 8M8.5 5.5h7M8.5 18.5h7M9.5 12h5')],
  berg: [p('M2 20l7-12 4 6 3-4 6 10zM7 12l2 1.5 2-1.5')],
  terminal: [r(2, 4, 20, 16, 2), p('M6 9l3 3-3 3M12 15h5')],
  zahnrad: [c(12, 12, 6.5), c(12, 12, 2.5), p('M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22M4.9 4.9l2.5 2.5M16.6 16.6l2.5 2.5M19.1 4.9l-2.5 2.5M7.4 16.6l-2.5 2.5')],
  hierarchie: [c(12, 4.5, 2.5), c(5, 18.5, 2.5), c(19, 18.5, 2.5), p('M12 7v4M5 16v-5h14v5')],
  tempel: [p('M3 9l9-6 9 6zM5.5 9v9M10 9v9M14 9v9M18.5 9v9M4 18h16M3 21h18')],
  zelt: [p('M2 20L12 4l10 16zM12 12l-4 8h8zM12 4l1.5-2M12 4l-1.5-2')],
  ruhm: [p('M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5L12 17.4l-5.9 3.1 1.2-6.5-4.8-4.6 6.6-.9z')],
  herz: [p('M12 20.5s-8-5-8-11.5a4.5 4.5 0 0 1 8-2.5 4.5 4.5 0 0 1 8 2.5c0 6.5-8 11.5-8 11.5z')],
  waage: [p('M12 3v18M7 21h10M4 7h16M5 7l-3 7a3.2 3.2 0 0 0 6 0zM19 7l-3 7a3.2 3.2 0 0 0 6 0z')],
  flagge: [p('M5 21V3M5 4h13l-3 4 3 4H5')],
  faeden: [p('M4 4h16M7 4v6M12 4v9M17 4v6'), c(7, 12, 2), c(12, 15, 2), c(17, 12, 2)],
  lupe: [c(10, 10, 6.5), p('M14.8 14.8L21 21M6.8 13.5a3.5 3.5 0 0 1 6.4 0'), c(10, 8.2, 1.8)],
  dialog: [p('M3 4h11v8H8l-3 3v-3H3zM14 9h7v8h-2v3l-3-3h-4v-2')],
  megafon: [p('M3 10v4h3l8 5V5l-8 5zM17 9.5a4 4 0 0 1 0 5M19.5 7a8 8 0 0 1 0 10')],
};

/** Reihenfolge zählt: der erste Treffer gewinnt. Namen ohne Treffer bekommen das Icon ihrer Begabung. */
const RULES: [pattern: RegExp, icon: string][] = [
  [/^athletik/, 'athletik'], [/^fallen/, 'falle'], [/^fernkampf/, 'bogen'], [/^heimlich/, 'kapuze'],
  [/^improvis/, 'funke'], [/^infiltr/, 'schloss'], [/^nahkampf/, 'klingen'], [/^servitor/, 'bot'],
  [/^(steuern|navig)/, 'steuer'], [/^waffenkunst/, 'schwert'],
  [/^bio/, 'dna'], [/^chemie/, 'trank'], [/^geolog/, 'berg'], [/^informatik/, 'terminal'], [/^ingenieur/, 'zahnrad'],
  [/^logistik/, 'kiste'], [/^macht/, 'hierarchie'], [/^medizin/, 'medkit'], [/^politik/, 'tempel'], [/^schwarzmarkt/, 'muenze'],
  [/^waffenkunde/, 'pistole'], [/^wahrnehm/, 'auge'], [/^(ü|ue)berleben/, 'zelt'],
  [/^auth?orit/, 'krone'], [/^ber(ü|ue)hmt/, 'ruhm'], [/^charm/, 'herz'], [/^einsch(ü|ue)chter/, 'totenkopf'],
  [/^feilsch/, 'waage'], [/^(leadership|f(ü|ue)hrung)/, 'flagge'], [/^manipul/, 'faeden'], [/^menschenkennt/, 'lupe'],
  [/^verhand/, 'dialog'], [/^(ü|ue)berzeug/, 'megafon'],
];

export function skillIcon(name: string, fallback: string): string {
  const key = name.trim().toLowerCase();
  return RULES.find(([pattern]) => pattern.test(key))?.[1] ?? fallback;
}
