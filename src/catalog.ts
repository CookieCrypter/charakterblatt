/**
 * Statischer Katalog (data/characters.json im Deployment): Gegenstandsdetails und
 * Untertitel/Porträt je Charakter. Wird nie in die Room-Metadata geschrieben.
 */
import { parseImport, sanitizeCatalogItem, sanitizeId, sanitizePortrait, sanitizeText, type CatalogItem, type Character } from './validate';
import { CONFIG } from './config';

/** template = vollständiger Charakter aus der Datendatei, dient als Vorlage für alte Raumdaten */
export interface CatalogChar { subtitle: string; portrait: string; template?: Character | null }

export interface Catalog {
  byId: Map<string, CatalogItem>;
  /** Kleingeschriebener Name → Gegenstand (Fallback) */
  byName: Map<string, CatalogItem>;
  chars: Map<string, CatalogChar>;
}

export const HERO_IDS = ['aren', 'cosmo', 'elara', 'scoria'] as const;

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
  return { byId: new Map(), byName: new Map(), chars: new Map() };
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
  try { for (const c of parseImport(raw).characters) templates.set(c.id, c); } catch { /* ohne Vorlagen weiter */ }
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
  return cat;
}

/** Sucht erst nach ID, dann nach Namen (ohne Beachtung der Groß-/Kleinschreibung). null = eigener Gegenstand. */
export function lookupItem(cat: Catalog, key: string): CatalogItem | null {
  return cat.byId.get(key) ?? cat.byName.get(nameKey(key)) ?? null;
}

export function itemLabel(cat: Catalog, key: string): string {
  return lookupItem(cat, key)?.name ?? key;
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
