import { describe, expect, it } from 'vitest';
import { buildCatalog, emptyCatalog, heroIdentity, itemLabel, lookupItem } from './catalog';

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
