import { describe, expect, it } from 'vitest';
import { buildCatalog, emptyCatalog, heroIdentity, isAbility, isWorn, itemLabel, lookupItem, setWorn } from './catalog';

const file = {
  version: 2,
  characters: [
    {
      id: 'a', name: 'A', subtitle: 'Sub A', portrait: 'a.jpg',
      items: [{ id: 'helm', name: 'Bastard-Helm', type: 'Rüstung', slot: 'kopf', qty: 1, effect: 'e', desc: 'd', dice: 0, damage: '' }],
    },
    { id: 'b', name: 'B', items: [{ id: 'klinge', name: 'Klinge', type: 'Waffe', slot: 'haende', dice: 45, damage: '2W10' }, { id: 'KAPUTT', name: 'x' }, 7] },
  ],
  group: { gold: 1, items: [{ id: 'seil', name: 'Langes Seil', type: 'Werkzeug', slot: 'inventar' }] },
};

describe('Katalog', () => {
  const cat = buildCatalog(file);

  it('findet Gegenstände über die ID (auch aus der Gruppe)', () => {
    expect(lookupItem(cat, 'helm')?.name).toBe('Bastard-Helm');
    expect(lookupItem(cat, 'seil')?.type).toBe('Werkzeug');
    expect(lookupItem(cat, 'klinge')).toMatchObject({ dice: 45, damage: '2W10' });
  });
  it('findet über den Namen, ohne Beachtung der Groß-/Kleinschreibung', () => {
    expect(lookupItem(cat, 'bastard-HELM')?.id).toBe('helm');
    expect(lookupItem(cat, 'langes seil')?.id).toBe('seil');
  });
  it('eigene Gegenstände sind unbekannt und werden mit dem Namen angezeigt', () => {
    expect(lookupItem(cat, 'Meine Murmel')).toBeNull();
    expect(itemLabel(cat, 'Meine Murmel')).toBe('Meine Murmel');
    expect(itemLabel(cat, 'helm')).toBe('Bastard-Helm');
  });
  it('ignoriert kaputte Einträge und merkt sich Untertitel/Porträt je Charakter', () => {
    expect(cat.byId.size).toBe(3);
    expect(cat.chars.get('a')).toMatchObject({ subtitle: 'Sub A', portrait: 'a.jpg' });
  });
  it('leerer oder kaputter Katalog: nur Namen', () => {
    for (const bad of [null, 'x', 42, {}, { characters: 'nope' }]) {
      const c = buildCatalog(bad);
      expect(lookupItem(c, 'helm')).toBeNull();
      expect(itemLabel(c, 'helm')).toBe('helm');
    }
    expect(emptyCatalog().byId.size).toBe(0);
  });
});


describe('Zuordnung älterer Porträts', () => {
  it('erkennt die Namen und alten Dateinamen', () => {
    expect(heroIdentity({ id: 'alt-scoria', name: 'M.E.A.I. 5c0r14', portrait: '' })).toBe('scoria');
    expect(heroIdentity({ id: 'alt-elara', name: 'Vex', portrait: '' })).toBe('elara');
    expect(heroIdentity({ id: 'alt', name: 'Unbekannt', portrait: 'aren-full.jpg' })).toBe('aren');
  });
});

describe('Anlegen und Ablegen', () => {
  const cat = buildCatalog({ version: 2, characters: [{ id: 'x', name: 'X', items: [
    { id: 'kutte', name: 'Kutte', type: 'Rüstung', slot: 'oberkoerper' },
    { id: 'tunika', name: 'Tunika', type: 'Kleidung', slot: 'inventar' },
    { id: 'helm2', name: 'Helm', type: 'Rüstung', slot: 'kopf' },
    { id: 'flinte', name: 'Flinte', type: 'Waffe', slot: 'quickdraw', dice: 40 },
    { id: 'messer2', name: 'Messer', type: 'Waffe', slot: 'quickdraw', dice: 40 },
    { id: 'klauen', name: 'Klauen', type: 'Fähigkeit', slot: 'quickdraw', dice: 40 },
    { id: 'kiste2', name: 'Kiste', type: 'Behälter', slot: 'inventar' },
  ] }] });
  const worn = (items: { key: string; qty: number; worn?: boolean }[]) => items.filter(i => isWorn(i, lookupItem(cat, i.key))).map(i => i.key);
  const fresh = () => ['kutte', 'tunika', 'helm2', 'flinte', 'messer2', 'klauen', 'kiste2'].map(key => ({ key, qty: 1 }));

  it('ohne Angabe gilt der Slot aus dem Katalog', () => {
    expect(worn(fresh())).toEqual(['kutte', 'helm2', 'flinte', 'messer2']);
    expect(isAbility(lookupItem(cat, 'klauen'))).toBe(true);
  });
  it('neue Kleidung am Oberkörper legt die bisherige ab, Helm und Waffen bleiben', () => {
    const items = fresh();
    setWorn(cat, items, 'tunika', true);
    expect(worn(items)).toEqual(['tunika', 'helm2', 'flinte', 'messer2']);
    setWorn(cat, items, 'kutte', true);
    expect(worn(items)).toEqual(['kutte', 'helm2', 'flinte', 'messer2']);
  });
  it('Waffen lassen sich einzeln ablegen, anderes gar nicht anlegen', () => {
    const items = fresh();
    setWorn(cat, items, 'flinte', false);
    setWorn(cat, items, 'kiste2', true);
    setWorn(cat, items, 'klauen', false);
    expect(worn(items)).toEqual(['kutte', 'helm2', 'messer2']);
  });
});
