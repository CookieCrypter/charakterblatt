/**
 * Statischer Katalog (data/characters.json im Deployment): Gegenstandsdetails und
 * Untertitel/Porträt je Charakter. Wird nie in die Room-Metadata geschrieben.
 */
import { parseImport, sanitizeCatalogItem, sanitizeId, sanitizePortrait, sanitizeText, type CatalogItem, type Character, type Group, type Item } from './validate';
import { CONFIG } from './config';

/** template = vollständiger Charakter aus der Datendatei, dient als Vorlage für alte Raumdaten */
export interface CatalogChar { subtitle: string; portrait: string; template?: Character | null }

export interface Catalog {
  byId: Map<string, CatalogItem>;
  /** Kleingeschriebener Name → Gegenstand (Fallback) */
  byName: Map<string, CatalogItem>;
  chars: Map<string, CatalogChar>;
  group: Group | null;
  retired: Set<string>;
  groupRetired: Set<string>;
  aliases: Map<string, string>;
}

export const HERO_IDS = ['aren', 'cosmo', 'elara', 'scoria', 'roger'] as const;

/** Recognize the built-in heroes even when older room records used another ID or portrait filename. */
export function heroIdentity(c: Pick<Character, 'id' | 'name' | 'portrait'>): (typeof HERO_IDS)[number] | undefined {
  const stem = c.portrait.replace(/(?:-full|-loop)?\.(?:jpe?g|png|webp|gif)$/i, '').toLowerCase();
  const known = HERO_IDS.find((id) => c.id.toLowerCase() === id || stem === id);
  if (known) return known;
  const name = c.name.toLowerCase();
  if (/\bvex\b/.test(name)) return 'elara';
  if (/\b5c0r14\b/.test(name)) return 'scoria';
  const words = name.split(/[^a-z]+/);
  return HERO_IDS.find((id) => words.includes(id));
}

export const nameKey = (s: string) => s.toLocaleLowerCase('de');

export function emptyCatalog(): Catalog {
  return { byId: new Map(), byName: new Map(), chars: new Map(), group: null, retired: new Set(), groupRetired: new Set(), aliases: new Map() };
}

/** Baut den Katalog aus der Datei (Version 1 oder 2). Alles wird bereinigt; unbrauchbare Teile fehlen einfach. */
export function buildCatalog(raw: unknown): Catalog {
  const cat = emptyCatalog();
  if (!raw || typeof raw !== 'object') return cat;
  const r = raw as Record<string, unknown>;
  const add = (list: unknown) => {
    if (!Array.isArray(list)) return;
    for (const i of list) {
      const ci = sanitizeCatalogItem(i);
      if (!ci) continue;
      if (!cat.byId.has(ci.id)) cat.byId.set(ci.id, ci);
      if (!cat.byName.has(nameKey(ci.name))) cat.byName.set(nameKey(ci.name), ci);
    }
  };
  const templates = new Map<string, Character>();
  try {
    const parsed = parseImport(raw);
    for (const c of parsed.characters) templates.set(c.id, c);
    cat.group = parsed.group;
  } catch { /* ohne Vorlagen weiter */ }
  if (Array.isArray(r.characters)) {
    for (const c of r.characters) {
      if (!c || typeof c !== 'object') continue;
      const cr = c as Record<string, unknown>;
      const id = sanitizeId(cr.id);
      if (id) cat.chars.set(id, { subtitle: sanitizeText(cr.subtitle, CONFIG.limits.subtitleLength), portrait: sanitizePortrait(cr.portrait), template: templates.get(id) ?? null });
      add(cr.items);
    }
  }
  if (r.group && typeof r.group === 'object') add((r.group as Record<string, unknown>).items);
  if (r.inventoryReconciliation && typeof r.inventoryReconciliation === 'object') {
    const changes = r.inventoryReconciliation as Record<string, unknown>;
    if (Array.isArray(changes.removeKeys)) {
      for (const rawKey of changes.removeKeys) {
        const key = nameKey(sanitizeText(rawKey, CONFIG.limits.itemNameLength));
        if (key) cat.retired.add(key);
      }
    }
    if (Array.isArray(changes.removeGroupKeys)) {
      for (const rawKey of changes.removeGroupKeys) {
        const key = nameKey(sanitizeText(rawKey, CONFIG.limits.itemNameLength));
        if (key) cat.groupRetired.add(key);
      }
    }
    if (changes.aliases && typeof changes.aliases === 'object') {
      for (const [rawKey, rawId] of Object.entries(changes.aliases)) {
        const key = nameKey(sanitizeText(rawKey, CONFIG.limits.itemNameLength));
        const id = sanitizeId(rawId);
        if (key && id && cat.byId.has(id)) cat.aliases.set(key, id);
      }
    }
  }
  return cat;
}

/** Sucht erst nach ID, dann nach Namen (ohne Beachtung der Groß-/Kleinschreibung). null = eigener Gegenstand. */
export function lookupItem(cat: Catalog, key: string): CatalogItem | null {
  return cat.byId.get(key) ?? cat.byName.get(nameKey(key)) ?? null;
}

export function itemLabel(cat: Catalog, key: string): string {
  return lookupItem(cat, key)?.name ?? key;
}

/** Ergänzt belegte Kampagnenfunde und behält die im Raum gespeicherten Mengen. */
export function reconcileInventory(cat: Catalog, current: Item[], template: Item[], limit: number, group = false): Item[] {
  const result = new Map<string, Item>();
  const removed = (key: string) => cat.retired.has(nameKey(key)) || (group && cat.groupRetired.has(nameKey(key)));
  const canonical = (key: string) => cat.aliases.get(nameKey(key)) ?? lookupItem(cat, key)?.id ?? key;
  for (const item of current) {
    const key = canonical(item.key);
    if (removed(item.key) || removed(key)) continue;
    const old = result.get(nameKey(key));
    if (!old || old.qty < item.qty) result.set(nameKey(key), { key, qty: item.qty });
  }
  for (const item of template) {
    const key = canonical(item.key);
    if (result.size >= limit) break;
    if (removed(key) || result.has(nameKey(key))) continue;
    result.set(nameKey(key), { key, qty: item.qty });
  }
  return [...result.values()];
}

/** Lädt den Katalog; bei jedem Fehler gibt es einen leeren Katalog (App zeigt dann nur Namen). */
export async function loadCatalog(url: string): Promise<Catalog> {
  try {
    const r = await fetch(url, { cache: 'no-store' });
    if (!r.ok) return emptyCatalog();
    return buildCatalog(await r.json());
  } catch {
    return emptyCatalog();
  }
}
