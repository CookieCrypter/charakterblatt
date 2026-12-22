/**
 * Validierung, Bereinigung und kompakte Kodierung. Alles, was aus Room-Metadata
 * oder aus importierten Dateien kommt, ist nicht vertrauenswürdig und läuft
 * durch diese Funktionen (beim Lesen UND vor dem Schreiben).
 */
import { CONFIG, difficultyByKey } from './config';
import type { Outcome } from './dice';
import { sanitizeItemIcon } from './item-icons';

export type Cat = (typeof CONFIG.talents)[number]['key'];
export const CATS: Cat[] = CONFIG.talents.map((t) => t.key);

export interface Talent { value: number; gbp: number; gbpMax: number }
export type Talents = Record<Cat, Talent>;
export interface Skill { name: string; value: number; cat: Cat }
/** key = Katalog-ID oder (bei eigenen Gegenständen) der Name */
/** `worn`: angelegt (true) oder abgelegt (false). Ohne Angabe gilt der Slot aus dem Katalog. */
export interface Item { key: string; qty: number; icon?: string; worn?: boolean }
export interface Group { gold: number; items: Item[] }
export interface Character {
  id: string;
  name: string;
  /** Nur aus Import/Katalog, wird nicht in der Metadata gespeichert */
  subtitle: string;
  /** Dateiname im Ordner portraits/ */
  portrait: string;
  player: string;
  /** Player-ID des Besitzers, '' = frei */
  owner: string;
  /** Anzeigename des Besitzers zum Zeitpunkt der Zuweisung */
  ownerName: string;
  lp: number;
  lpMax: number;
  gold: number;
  talents: Talents;
  skills: Skill[];
  items: Item[];
}
/** Statische Gegenstandsdaten (kommen aus dem Katalog, nicht aus der Metadata). */
export interface CatalogItem {
  id: string;
  name: string;
  type: string;
  slot: string;
  effect: string;
  desc: string;
  skill: string;
  modifier: number;
  attack: boolean;
  weaponClass: number;
  dice: number;
  damage: string;
}
export interface Check { difficulty: string; bonus: number }
export interface LogEntry {
  ts: number;
  char: string;
  skill: string;
  natural: number;
  value: number;
  bonus: number;
  total: number;
  target: number;
  outcome: Outcome;
  under?: boolean;
  attack?: boolean;
  weaponClass?: number;
  modifier?: number;
  damage?: number;
  /** Wurf war ein Geistesblitz-Neuwurf */
  reroll?: boolean;
}

const L = CONFIG.limits;
const ID_RE = /^[a-z0-9-]{1,24}$/;
const PORTRAIT_RE = /^[a-z0-9][a-z0-9._-]{0,39}$/;
const OUTCOMES: Outcome[] = ['crit', 'success', 'fail', 'fumble'];
const OUTCOME_CODE: Record<Outcome, string> = { crit: 'c', success: 's', fail: 'f', fumble: 'p' };
const CODE_OUTCOME: Record<string, Outcome> = { c: 'crit', s: 'success', f: 'fail', p: 'fumble' };

export const KEY = {
  char: (id: string) => `${CONFIG.namespace}/char.${id}`,
  charPrefix: `${CONFIG.namespace}/char.`,
  group: `${CONFIG.namespace}/group`,
  weapon: (id: string) => `${CONFIG.namespace}/weapon.${id}`,
  roster: `${CONFIG.namespace}/roster.2.4`,
  check: `${CONFIG.namespace}/check`,
  gmLock: `${CONFIG.namespace}/gmlock`,
  log: `${CONFIG.namespace}/log`,
  playerChar: `${CONFIG.namespace}/charId`,
};

// ---------- Primitive ----------

export function sanitizeText(v: unknown, max: number): string {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

export function sanitizeId(v: unknown): string | null {
  return typeof v === 'string' && ID_RE.test(v) ? v : null;
}

/** Dateiname eines Porträts, '' wenn ungültig. */
export function sanitizePortrait(v: unknown): string {
  return typeof v === 'string' && PORTRAIT_RE.test(v) ? v : '';
}

function toNumber(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function clampInt(v: unknown, min: number, max: number): number | null {
  const n = toNumber(v);
  if (n === null) return null;
  return Math.min(max, Math.max(min, Math.round(n)));
}

export function clampSkillValue(v: unknown): number | null {
  return clampInt(v, CONFIG.skill.min, CONFIG.skill.max);
}

export function clampGold(v: unknown): number {
  return clampInt(v, 0, L.goldMax) ?? 0;
}

export function clampQty(v: unknown): number {
  return clampInt(v, L.qtyMin, L.qtyMax) ?? L.qtyMin;
}

export function sanitizeCat(v: unknown): Cat {
  return CATS.includes(v as Cat) ? (v as Cat) : 'handeln';
}

/** Erzeugt eine gültige ID aus einem Namen plus Zufallsanteil. */
export function makeId(name: string, taken: Set<string>): string {
  const base =
    name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 16) || 'char';
  for (let i = 0; i < 50; i++) {
    const suffix = Math.floor(Math.random() * 36 ** 4).toString(36).padStart(4, '0');
    const id = `${base}-${suffix}`.slice(0, L.idMaxLength);
    if (!taken.has(id) && ID_RE.test(id)) return id;
  }
  return `char-${Date.now().toString(36)}`.slice(0, L.idMaxLength);
}

// ---------- Charakter ----------

export function defaultTalents(): Talents {
  return Object.fromEntries(CATS.map((c) => [c, { ...CONFIG.talentDefault }])) as Talents;
}

/** Fehlende oder kaputte Werte bekommen Standardwerte; gbp liegt immer in 0..gbpMax. */
export function sanitizeTalents(raw: unknown): Talents {
  const out = defaultTalents();
  if (!raw || typeof raw !== 'object') return out;
  for (const cat of CATS) {
    const t = (raw as Record<string, unknown>)[cat];
    if (!t || typeof t !== 'object') continue;
    const r = t as Record<string, unknown>;
    const gbpMax = clampInt(r.gbpMax, 0, CONFIG.gbpMaxMax) ?? CONFIG.talentDefault.gbpMax;
    out[cat] = {
      value: clampSkillValue(r.value) ?? CONFIG.talentDefault.value,
      gbpMax,
      gbp: clampInt(r.gbp, 0, gbpMax) ?? gbpMax,
    };
  }
  return out;
}

export function sanitizeSkills(raw: unknown): Skill[] {
  if (!Array.isArray(raw)) return [];
  const out: Skill[] = [];
  const seen = new Set<string>();
  for (const s of raw) {
    if (out.length >= L.maxSkills) break;
    if (!s || typeof s !== 'object') continue;
    const r = s as Record<string, unknown>;
    const name = sanitizeText(r.name, L.skillNameLength);
    const value = clampSkillValue(r.value);
    if (!name || value === null) continue;
    const k = name.toLocaleLowerCase('de');
    if (seen.has(k)) continue;
    seen.add(k);
    out.push({ name, value, cat: sanitizeCat(r.cat) });
  }
  return out;
}

/**
 * Akzeptiert `{key, qty}` (intern/Metadata) und `{id, name, qty}` (Import).
 * key = Katalog-ID, sonst Name. Fehlende Menge = 1.
 */
export function sanitizeItems(raw: unknown, max: number = L.maxItems): Item[] {
  if (!Array.isArray(raw)) return [];
  const out: Item[] = [];
  for (const i of raw) {
    if (out.length >= max) break;
    if (!i || typeof i !== 'object') continue;
    const r = i as Record<string, unknown>;
    const key = typeof r.key === 'string' ? sanitizeText(r.key, L.itemNameLength) : (sanitizeId(r.id) ?? sanitizeText(r.name, L.itemNameLength));
    if (!key) continue;
    const icon = sanitizeItemIcon(r.icon);
    out.push({ key, qty: r.qty === undefined ? 1 : clampQty(r.qty), ...(icon ? { icon } : {}), ...(typeof r.worn === 'boolean' ? { worn: r.worn } : {}) });
  }
  return out;
}

/** Vollform (Import-Schema + owner/ownerName). Gibt null zurück, wenn nicht rettbar. */
export function sanitizeCharacter(raw: unknown): Character | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = sanitizeId(r.id);
  const name = sanitizeText(r.name, L.nameLength);
  if (!id || !name) return null;
  const lpMax = clampInt(r.lpMax, CONFIG.lpMax.min, CONFIG.lpMax.max) ?? CONFIG.lpDefault;
  return {
    id,
    name,
    subtitle: sanitizeText(r.subtitle, L.subtitleLength),
    portrait: sanitizePortrait(r.portrait),
    player: sanitizeText(r.player, L.playerLength),
    owner: sanitizeText(r.owner, 64),
    ownerName: sanitizeText(r.ownerName, L.playerLength),
    lp: clampInt(r.lp, 0, lpMax) ?? lpMax,
    lpMax,
    gold: clampGold(r.gold),
    talents: sanitizeTalents(r.talents),
    skills: sanitizeSkills(r.skills),
    items: sanitizeItems(r.items, L.maxItems),
  };
}

export function sanitizeGroup(raw: unknown): Group {
  const r = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  return { gold: clampGold(r.gold), items: sanitizeItems(r.items, L.maxGroupItems) };
}

export function sanitizeCatalogItem(raw: unknown): CatalogItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const id = sanitizeId(r.id);
  const name = sanitizeText(r.name, L.itemNameLength);
  if (!id || !name) return null;
  return {
    id,
    name,
    type: sanitizeText(r.type, L.typeLength),
    slot: sanitizeText(r.slot, L.slotLength),
    effect: sanitizeText(r.effect, L.effectLength),
    desc: sanitizeText(r.desc, L.descLength),
    skill: sanitizeText(r.skill, L.skillNameLength),
    modifier: clampInt(r.modifier, -100, 100) ?? 0,
    weaponClass: clampInt(r.weaponClass, 1, 5) ?? 1,
    attack: typeof r.attack === 'boolean' ? r.attack : r.type === 'Waffe' || !!r.damage,
    dice: clampInt(r.dice, 0, L.diceMax) ?? 0,
    damage: sanitizeText(r.damage, L.damageLength),
  };
}

export interface ImportResult {
  characters: Character[];
  group: Group | null;
  /** Alle Gegenstände der Datei mit Details (für die Zuordnung ID → Name beim Import) */
  items: CatalogItem[];
  skipped: number;
}

/** Prüft eine importierte Datei (Schema version 1 oder 2). Wirft bei falschem Format. */
export function parseImport(raw: unknown): ImportResult {
  if (!raw || typeof raw !== 'object') throw new Error('Keine gültige Datei.');
  const r = raw as Record<string, unknown>;
  if ((r.version !== 1 && r.version !== 2) || !Array.isArray(r.characters)) throw new Error('Unbekanntes Format (version 1 oder 2 erwartet).');
  const characters: Character[] = [];
  const items = new Map<string, CatalogItem>();
  const collect = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const i of list) {
      const ci = sanitizeCatalogItem(i);
      if (ci && !items.has(ci.id)) items.set(ci.id, ci);
    }
  };
  const seen = new Set<string>();
  let skipped = 0;
  for (const c of r.characters) {
    // Import-Schema kennt weder owner noch ownerName
    const base = c && typeof c === 'object' ? { ...(c as Record<string, unknown>), owner: '', ownerName: '' } : c;
    const ch = sanitizeCharacter(base);
    if (!ch || seen.has(ch.id)) { skipped++; continue; }
    seen.add(ch.id);
    characters.push(ch);
    collect((c as Record<string, unknown>).items);
  }
  let group: Group | null = null;
  if (r.group && typeof r.group === 'object') {
    group = sanitizeGroup(r.group);
    collect((r.group as Record<string, unknown>).items);
  }
  return { characters, group, items: [...items.values()], skipped };
}

// ---------- Kompakte Kodierung ----------

export type CompactChar = {
  n: string; p: string; o: string; on: string; pt: string;
  l: [number, number];
  g: number;
  t: [number, number, number][];
  s: [string, number, number][];
  i: CompactItem[];
};

export function encodeChar(c: Character): CompactChar {
  return {
    n: c.name,
    p: c.player,
    o: c.owner,
    on: c.ownerName,
    pt: c.portrait,
    l: [c.lp, c.lpMax],
    g: c.gold,
    t: CATS.map((k) => [c.talents[k].value, c.talents[k].gbp, c.talents[k].gbpMax]),
    s: c.skills.map((s) => [s.name, s.value, CATS.indexOf(s.cat)]),
    i: c.items.map(encodeItem),
  };
}

export function decodeChar(id: string, raw: unknown): Character | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const lp = arr(r.l);
  const talents: Record<string, unknown> = {};
  arr(r.t).forEach((t, idx) => {
    if (Array.isArray(t) && CATS[idx]) talents[CATS[idx]] = { value: t[0], gbp: t[1], gbpMax: t[2] };
  });
  return sanitizeCharacter({
    id,
    name: r.n,
    player: r.p,
    owner: r.o,
    ownerName: r.on,
    portrait: r.pt,
    lp: lp[0],
    lpMax: lp[1],
    gold: r.g,
    talents,
    skills: arr(r.s).map((t) => (Array.isArray(t) ? { name: t[0], value: t[1], cat: CATS[t[2] as number] } : null)),
    items: arr(r.i).map(decodeItem),
  });
}

/**
 * Gegenstand in der Metadata: `[Schlüssel, Menge]`, mit gewähltem Icon `[Schlüssel, Menge, Icon]`,
 * mit Trageangabe `[Schlüssel, Menge, Icon oder '', 1 = angelegt | 0 = abgelegt]`.
 */
export type CompactItem = [string, number] | [string, number, string] | [string, number, string, 0 | 1];
const encodeItem = (i: Item): CompactItem =>
  i.worn !== undefined ? [i.key, i.qty, i.icon ?? '', i.worn ? 1 : 0] : i.icon ? [i.key, i.qty, i.icon] : [i.key, i.qty];
const decodeItem = (t: unknown) => (Array.isArray(t)
  ? { key: t[0], qty: t[1], icon: t[2], worn: t[3] === 1 ? true : t[3] === 0 ? false : undefined } : null);

export type CompactGroup = { gold: number; items: CompactItem[] };

export function encodeGroup(g: Group): CompactGroup {
  return { gold: g.gold, items: g.items.map(encodeItem) };
}

export function decodeGroup(raw: unknown): Group {
  if (!raw || typeof raw !== 'object') return { gold: 0, items: [] };
  const r = raw as Record<string, unknown>;
  return sanitizeGroup({
    gold: r.gold,
    items: Array.isArray(r.items) ? r.items.map(decodeItem) : [],
  });
}

export type CompactCheck = { d: string; b: number };

export function sanitizeCheck(v: { difficulty?: unknown; bonus?: unknown }): Check {
  // In 2.4 the alternate mode stored the target relative to the right end of the slider.
  const key = typeof v.difficulty === 'string' ? v.difficulty : '';
  const legacy = /^under-(0|[1-9]\d{0,2})$/.exec(key);
  const normalized = legacy ? 'target-' + (150 - Number(legacy[1])) : key;
  const diff = difficultyByKey(normalized) ? normalized : CONFIG.defaultDifficulty;
  const bonus = clampInt(v.bonus, -150, 150) ?? 0;
  return { difficulty: diff, bonus };
}

export function defaultCheck(): Check {
  return { difficulty: CONFIG.defaultDifficulty, bonus: 0 };
}

export function encodeCheck(c: Check): CompactCheck {
  const s = sanitizeCheck(c);
  return { d: s.difficulty, b: s.bonus };
}

export function decodeCheck(raw: unknown): Check {
  if (!raw || typeof raw !== 'object') return defaultCheck();
  const r = raw as Record<string, unknown>;
  return sanitizeCheck({ difficulty: r.d, bonus: r.b });
}

// Keep the first ten positions compatible with earlier room logs.
export type CompactLogEntry = [number, string, string, number, number, number, number, number, string, (0|1)?, (0|1)?, number?, number?, number?];

export function sanitizeLogEntry(e: LogEntry): LogEntry | null {
  const ts = clampInt(e.ts, 0, 8.64e15);
  const natural = typeof e.natural === 'number' && Number.isInteger(e.natural) && e.natural >= 1 && e.natural <= 100 ? e.natural : null;
  const value = clampInt(e.value, 0, 1000);
  const bonus = clampInt(e.bonus, -150, 1000);
  const total = clampInt(e.total, -250, 5000);
  const target = clampInt(e.target, 0, 5000);
  const char = sanitizeText(e.char, L.nameLength);
  const skill = sanitizeText(e.skill, L.labelLength);
  if ([ts, natural, value, bonus, total, target].some((x) => x === null) || !char || !skill) return null;
  if (!OUTCOMES.includes(e.outcome)) return null;
  const out: LogEntry = { ts: ts!, char, skill, natural: natural!, value: value!, bonus: bonus!, total: total!, target: target!, outcome: e.outcome };
  if (e.attack === true) out.attack = true;
  if (typeof e.modifier === 'number' && e.modifier) out.modifier = clampInt(e.modifier, -100, 100) ?? 0;
  if (out.attack && typeof e.weaponClass === 'number' && Number.isInteger(e.weaponClass) && e.weaponClass >= 1 && e.weaponClass <= 5) {
    out.weaponClass = e.weaponClass;
    if (typeof e.damage === 'number' && Number.isInteger(e.damage) &&
        (e.damage === 0 || (e.damage > e.weaponClass && e.damage <= e.weaponClass + 10))) out.damage = e.damage;
  }
  if (e.under === true) out.under = true;
  if (e.reroll === true) out.reroll = true;
  return out;
}

export function encodeLogEntry(e: LogEntry): CompactLogEntry {
  const base: CompactLogEntry = [e.ts, e.char, e.skill, e.natural, e.value, e.bonus, e.total, e.target, (e.under ? '<' : '') + OUTCOME_CODE[e.outcome]];
  if (e.reroll || e.attack || e.modifier) base[9] = e.reroll ? 1 : 0;
  if (e.attack || e.modifier) {
    base[10] = e.attack ? 1 : 0;
    base[11] = e.modifier ?? 0;
    if (e.damage !== undefined) base[12] = e.damage;
    if (e.weaponClass !== undefined) base[13] = e.weaponClass;
  }
  return base;
}

export function decodeLogEntry(raw: unknown): LogEntry | null {
  if (!Array.isArray(raw) || raw.length < 9) return null;
  const code = String(raw[8]);
  const under = code.startsWith('<');
  const outcome = CODE_OUTCOME[under ? code.slice(1) : code];
  if (!outcome) return null;
  return sanitizeLogEntry({
    ts: raw[0], char: raw[1], skill: raw[2], natural: raw[3], value: raw[4],
    attack: raw[10] === 1, modifier: raw[11], damage: raw[12], weaponClass: raw[13],
    bonus: raw[5], total: raw[6], target: raw[7], outcome, under, reroll: raw[9] === 1,
  } as LogEntry);
}

export function encodeLog(entries: LogEntry[]): CompactLogEntry[] {
  return entries.slice(-CONFIG.logLength).map(encodeLogEntry);
}

/** Älteste zuerst, höchstens logLength Einträge. */
export function decodeLog(raw: unknown): LogEntry[] {
  if (!Array.isArray(raw)) return [];
  const out: LogEntry[] = [];
  for (const r of raw) {
    const e = decodeLogEntry(r);
    if (e) out.push(e);
  }
  return out.slice(-CONFIG.logLength);
}

// ---------- Metadata-Größe ----------

export type MetaUpdate = Record<string, unknown>; // undefined = Key löschen

export function byteSize(value: unknown): number {
  return new TextEncoder().encode(JSON.stringify(value) ?? '').length;
}

/** Ergebnis der Metadata nach dem Update (undefined löscht den Key). */
export function applyUpdate(current: Record<string, unknown>, update: MetaUpdate): Record<string, unknown> {
  const next = { ...current };
  for (const [k, v] of Object.entries(update)) {
    if (v === undefined) delete next[k];
    else next[k] = v;
  }
  return next;
}

export interface SizeCheck { ok: boolean; size: number; limit: number; ratio: number }

export function checkSize(current: Record<string, unknown>, update: MetaUpdate): SizeCheck {
  const size = byteSize(applyUpdate(current, update));
  const limit = CONFIG.metadataLimitBytes;
  return { ok: size <= limit, size, limit, ratio: size / limit };
}

export function isNearLimit(size: number): boolean {
  return size / CONFIG.metadataLimitBytes >= CONFIG.warnThreshold;
}

// ---------- Alte Raumdaten (Version 1) ----------

/** Erkennt einen Charakter, der noch im alten Format im Raum liegt: ohne Begabungen oder mit Skills ohne Begabungs-Angabe. */
export function isLegacyRecord(raw: unknown): boolean {
  if (!raw || typeof raw !== 'object') return false;
  const r = raw as Record<string, unknown>;
  const skills = Array.isArray(r.s) ? r.s : [];
  return !Array.isArray(r.t) || skills.some((t) => Array.isArray(t) && t.length < 3);
}

/**
 * Ergänzt einen alten Charakter aus der Vorlage der Datendatei: Begabung je Skill, Begabungen, LP, Porträt.
 * Im Raum geänderte Skillwerte, Credits, Besitzer und vorhandene Gegenstände bleiben erhalten.
 */
export function upgradeFromTemplate(c: Character, tpl: Character): Character {
  const key = (s: string) => s.toLocaleLowerCase('de');
  const cats = new Map<string, Cat>(tpl.skills.map((s) => [key(s.name), s.cat]));
  const have = new Set(c.skills.map((s) => key(s.name)));
  const skills = c.skills.map((s) => ({ ...s, cat: cats.get(key(s.name)) ?? s.cat })).concat(tpl.skills.filter((s) => !have.has(key(s.name))));
  const next = sanitizeCharacter({ ...c, portrait: c.portrait || tpl.portrait, subtitle: c.subtitle || tpl.subtitle, lp: tpl.lp, lpMax: tpl.lpMax, talents: tpl.talents, skills, items: c.items.length ? c.items : tpl.items });
  return next ? { ...next, owner: c.owner, ownerName: c.ownerName } : c;
}
