/**
 * Icon-Satz für Gegenstände (24er Raster, Linien). Reine Daten ohne DOM,
 * damit auch die Validierung die erlaubten Namen kennt.
 */
export type Shape = [tag: 'path' | 'rect' | 'circle' | 'line', attrs: Record<string, string>];

const p = (d: string): Shape => ['path', { d }];
const c = (cx: number, cy: number, r: number, fill = false): Shape =>
  ['circle', { cx: String(cx), cy: String(cy), r: String(r), ...(fill ? { fill: 'currentColor' } : {}) }];
const r = (x: number, y: number, width: number, height: number, rx = 1): Shape =>
  ['rect', { x: String(x), y: String(y), width: String(width), height: String(height), rx: String(rx) }];
const eyes = (y: number, dx = 2.6): Shape[] => [c(12 - dx, y, 0.7, true), c(12 + dx, y, 0.7, true)];

export const ITEM_SHAPES: Record<string, Shape[]> = {
  // Waffen
  schwert: [p('M12 2l2 3v10h-4V5zM7 15h10M12 15v5M10.5 21h3')],
  dolch: [p('M12 3l2.5 4-2.5 9-2.5-9zM8 16h8M12 16v5')],
  axt: [p('M6 21L15 4M13.5 6.5c2.5-2 5.5-1.5 7 1-1.5 1.5-2 4-1.5 6.5-2.5 0-5-1-7-3.5')],
  hammer: [p('M8.5 21V10M4 4h9v6H4zM13 5.5h4l2 1.5-2 1.5h-4')],
  bogen: [p('M6 3c9 2 12 9 12 9s-3 7-12 9M6 3v18M3 12h17M17 9l3 3-3 3')],
  pistole: [p('M4 7h17v4h-9c0 2-1 3-3 3H8l-1 6H3zM9 11v1.5')],
  gewehr: [p('M2 10h16l4-1v3h-9l-1 2H9l-1 5H4l1-6H2zM14 7h4v2')],
  sturmgewehr: [p('M2 10h14l1-1.5h5V11h-3v2h-6l-1 2H9.5L8 20H5l1.5-5H4l-2 1.5zM8 7.5h5V10M12 13v2')],
  blaster: [p('M3 9h12v4H9l-1 6H4l1-6H3zM17 11h1.5M20.5 11H22M17 7.5l1-1M17 14.5l1 1')],
  granate: [c(12, 14.5, 6), p('M10 8.5V5h4v3.5M14 5h3.5v3')],
  rakete: [p('M12 2c3 3 4 7 4 11H8c0-4 1-8 4-11zM8 13l-3 4h3M16 13l3 4h-3M10 17l2 4 2-4')],
  stab: [c(18, 5, 2.5), p('M5 21L16.2 7')],
  schild: [p('M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5zM12 6v12M7 11h10')],
  flamme: [p('M12 2c1 4 6 6 6 12a6 6 0 0 1-12 0c0-3 2-4 2.5-7 1.5 1 2 2 2 3.5 1.5-2.5.5-6 1.5-8.5z')],
  klaue: [p('M5 20c1-8 3-13 5-16 0 5 0 9-1 13M10 20c1-7 3-11 5-14 0 5 0 8-1 12M15 20c1-5 2-8 4-10 0 4 0 6-1 9')],
  // Rüstung und Kleidung
  umhang: [p('M9 3h6l5 18H4zM9 3c0 2 1.5 3 3 3s3-1 3-3M12 6v15')],
  guertel: [r(2, 9, 20, 6), r(9.5, 7.5, 5, 9)],
  visier: [p('M2 9h20v4a3 3 0 0 1-3 3h-3l-2-3h-4l-2 3H5a3 3 0 0 1-3-3z')],
  rucksack: [p('M6 9a6 6 0 0 1 12 0v11H6zM9 13h6v4H9zM9.5 3.5h5')],
  // Schmuck
  ring: [c(12, 15, 6), p('M9.5 6L12 3l2.5 3L12 9.2z')],
  kette: [p('M5 3c0 8 3 12 7 12s7-4 7-12M12 15l2.5 3-2.5 3-2.5-3z')],
  amulett: [p('M7 2l5 7.5L17 2'), c(12, 15, 5.5), c(12, 15, 2)],
  krone: [p('M3 18L2 7l5 4 5-7 5 7 5-4-1 11zM3 21h18')],
  armreif: [c(12, 12, 8.5), c(12, 12, 5.5), c(12, 5, 1, true)],
  ohrring: [p('M12 3v4M12 13l3 6H9z'), c(12, 10, 3)],
  uhr: [c(12, 12, 6), p('M12 9v3l2 1.5M9 6.5L10 2h4l1 4.5M9 17.5L10 22h4l1-4.5')],
  kristall: [p('M12 2l5 6-5 14L7 8zM7 8h10M12 2v20')],
  // Tiere und Begleiter
  hund: [p('M7 5h10v9a5 5 0 0 1-10 0zM7 5L3 8l1 6 3-2M17 5l4 3-1 6-3-2M10.5 14h3L12 16zM12 16v2'), ...eyes(10)],
  katze: [p('M4 3l4 4h8l4-4v10a8 8 0 0 1-16 0zM12 14.5V16M9 17.5c1 1 2 1 3-.5 1 1.5 2 1.5 3 .5M1.5 13H5M19 13h3.5'), ...eyes(11.5, 3)],
  wolf: [p('M4 2l4 5h8l4-5 1 9-5 9H8L3 11zM8 11l2.5 1M16 11l-2.5 1M10.5 17h3L12 19z')],
  maus: [c(6, 7, 3), c(18, 7, 3), p('M6 10c0 6 3 11 6 11s6-5 6-11'), ...eyes(13), c(12, 20, 0.8, true)],
  eule: [p('M5 4l3 2h8l3-2v9a7 7 0 0 1-14 0zM12 12.5l-1 2h2zM9 21v-1.5M15 21v-1.5'), c(9, 10, 2.2), c(15, 10, 2.2)],
  vogel: [p('M3 12c0-4 3-7 7-7 3 0 5 2 5 5l5 1-5 2c-1 4-4 6-8 6H3l4-4c-2-.5-4-1.5-4-3zM9 19v3M12 18.5V22'), c(10.5, 9.5, 0.7, true)],
  fisch: [p('M2 12c3-5 8-6 13-3l6-4v14l-6-4c-5 3-10 2-13-3zM10 9c1 2 1 4 0 6'), c(6.5, 11.5, 0.7, true)],
  schlange: [p('M4 20h9a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7l3 2-3 2h-3M19 8h3')],
  spinne: [c(12, 13, 3.5), c(12, 8, 2), p('M9 11L4 7V4M15 11l5-4V4M8.5 13H3l-1 3M15.5 13H21l1 3M9.5 15.5L6 19v2M14.5 15.5L18 19v2')],
  kaefer: [p('M12 6c3 0 5 3 5 7s-2 7-5 7-5-3-5-7 2-7 5-7zM12 6v14M9 4l3 2 3-2M7 11H3M7 15H3.5M17 11h4M17 15h3.5')],
  drache: [p('M3 16c2-6 6-9 11-9l3-4 1 4 3 2-3 2c0 5-4 8-9 8l-4 2 1-4z'), c(15.5, 10.5, 0.7, true)],
  pfote: [c(5.5, 10.5, 1.9), c(9.5, 6, 1.9), c(14.5, 6, 1.9), c(18.5, 10.5, 1.9),
    p('M12 11c3 0 5.5 3 5.5 5.5 0 2-1.5 3-3 3-1 0-1.5-.5-2.5-.5s-1.5.5-2.5.5c-1.5 0-3-1-3-3C6.5 14 9 11 12 11z')],
  drohne: [p('M4 6h5M15 6h5M6.5 6v3M17.5 6v3M6.5 9h11l-2 6h-7z'), c(12, 12, 1.5)],
  // Sonstiges
  trank: [p('M9 2h6M10 2v6l-5 9a3 3 0 0 0 2.6 4.5h8.8A3 3 0 0 0 19 17l-5-9V2M7.5 15h9')],
  medkit: [r(3, 7, 18, 13, 2), p('M9 7V4h6v3M12 10.5v6M9 13.5h6')],
  schluessel: [c(7.5, 12, 4), p('M11.5 12H22M18 12v3M21 12v2.5')],
  karte: [p('M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14')],
  buch: [p('M3 4h7a2 2 0 0 1 2 2v14a2 2 0 0 0-2-2H3zM21 4h-7a2 2 0 0 0-2 2v14a2 2 0 0 1 2-2h7z')],
  muenze: [c(12, 12, 8.5), p('M12 7v10M14.5 9.5H11a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3H9.5')],
  werkzeug: [p('M14 7a4 4 0 0 0 5.5 4.5L21 10l-3.5-.5-1-3L18 3.5A4 4 0 0 0 12.5 9L3.5 18a1.8 1.8 0 0 0 2.5 2.5l9-9')],
  batterie: [r(3, 8, 16, 8, 1.5), p('M21 11v2M11.5 9.5L9 12.5h4L10.5 15')],
  funk: [r(8, 9, 8, 12, 1.5), p('M12 9V3M10.5 13h3M10.5 16.5h3')],
  lampe: [p('M7 3h10l-2 6H9zM9 9h6v10a2 2 0 0 1-2 2h-2a2 2 0 0 1-2-2zM12 12v3')],
  kiste: [p('M3 9l9-5 9 5v8l-9 5-9-5zM3 9l9 5 9-5M12 14v8')],
  schatulle: [p('M3 11a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v9H3zM3 12.5h18M10.5 10.5h3V14h-3z')],
  nahrung: [p('M12 7c-2-2-7-1.5-7 4 0 4 3 9 5.5 9 .8 0 1-.5 1.5-.5s.7.5 1.5.5C16 20 19 15 19 11c0-5.5-5-6-7-4zM12 7c0-2 1-3.5 3-4')],
  flasche: [p('M10 2h4v4l2 3v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V9l2-3zM8 13h8')],
  tank: [r(8, 7, 8, 15, 3), p('M10.5 7V4h3v3M12 4V2M13.5 3.5H17')],
  totenkopf: [p('M5 11a7 7 0 0 1 14 0c0 3-1 4.5-2.5 5.5V20h-9v-3.5C6 15.5 5 14 5 11zM10 20v-2M14 20v-2'), c(9.5, 11.5, 1.5), c(14.5, 11.5, 1.5)],
  auge: [p('M2 12c3-5 6.5-7 10-7s7 2 10 7c-3 5-6.5 7-10 7s-7-2-10-7z'), c(12, 12, 3)],
};

/** Auswahl im Inventar. Einige Namen (z. B. `kopf`, `bot`) stammen aus dem Grundsatz in `ui/icons.ts`. */
export const ITEM_ICON_GROUPS: { label: string; icons: [id: string, label: string][] }[] = [
  { label: 'Waffen', icons: [['schwert', 'Schwert'], ['waffe', 'Klinge'], ['dolch', 'Dolch'], ['axt', 'Axt'], ['hammer', 'Hammer'], ['stab', 'Stab'],
    ['bogen', 'Bogen'], ['pistole', 'Pistole'], ['gewehr', 'Gewehr'], ['sturmgewehr', 'Sturmgewehr'], ['blaster', 'Blaster'], ['granate', 'Granate'], ['rakete', 'Rakete'],
    ['flamme', 'Flamme'], ['klaue', 'Klaue'], ['handeln', 'Faust'], ['schild', 'Schild']] },
  { label: 'Rüstung', icons: [['kopf', 'Helm'], ['visier', 'Visier'], ['oberkoerper', 'Rüstung'], ['umhang', 'Umhang'], ['haende', 'Handschuh'],
    ['guertel', 'Gürtel'], ['beine', 'Stiefel'], ['rucksack', 'Rucksack']] },
  { label: 'Schmuck', icons: [['ring', 'Ring'], ['kette', 'Kette'], ['amulett', 'Amulett'], ['armreif', 'Armreif'], ['ohrring', 'Ohrring'],
    ['krone', 'Krone'], ['uhr', 'Uhr'], ['schmuck', 'Edelstein'], ['kristall', 'Kristall']] },
  { label: 'Tiere', icons: [['pfote', 'Pfote'], ['hund', 'Hund'], ['katze', 'Katze'], ['wolf', 'Wolf'], ['maus', 'Maus'], ['eule', 'Eule'],
    ['vogel', 'Vogel'], ['fisch', 'Fisch'], ['schlange', 'Schlange'], ['spinne', 'Spinne'], ['kaefer', 'Käfer'], ['drache', 'Drache'],
    ['bot', 'Roboter'], ['drohne', 'Drohne']] },
  { label: 'Sonstiges', icons: [['bag', 'Tasche'], ['kiste', 'Kiste'], ['schatulle', 'Schatulle'], ['trank', 'Trank'], ['flasche', 'Flasche'],
    ['nahrung', 'Nahrung'], ['medkit', 'Medizin'], ['totenkopf', 'Gift'], ['schluessel', 'Schlüssel'], ['karte', 'Karte'], ['buch', 'Buch'],
    ['muenze', 'Credits'], ['werkzeug', 'Werkzeug'], ['chip', 'Technik'], ['batterie', 'Batterie'], ['funk', 'Funk'], ['lampe', 'Lampe'],
    ['tank', 'Tank'], ['ship', 'Schiff'], ['auge', 'Auge']] },
];

const ITEM_ICON_IDS = new Set(ITEM_ICON_GROUPS.flatMap(g => g.icons.map(([id]) => id)));

/** Gültiger Icon-Name oder `undefined`. */
export function sanitizeItemIcon(raw: unknown): string | undefined {
  return typeof raw === 'string' && ITEM_ICON_IDS.has(raw) ? raw : undefined;
}
