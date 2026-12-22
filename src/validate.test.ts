import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONFIG } from './config';
import { isLegacyRecord, upgradeFromTemplate,
  KEY, applyUpdate, checkSize, decodeChar, decodeCheck, decodeGroup, decodeLog, decodeLogEntry, defaultCheck, encodeChar, encodeCheck,
  encodeGroup, encodeLog, encodeLogEntry, isNearLimit, makeId, parseImport, sanitizeCharacter, sanitizeGroup, sanitizeId, sanitizeItems, sanitizePortrait,
  sanitizeText, type Character, type LogEntry,
} from './validate';

const base = { id: 'abc', name: 'Test', player: 'P', skills: [{ name: 'A', value: 10 }], gold: 5, items: [{ name: 'Seil', qty: 2 }] };
const talents = { handeln: { value: 20, gbp: 1, gbpMax: 2 }, wissen: { value: 30, gbp: 0, gbpMax: 1 }, soziales: { value: 40, gbp: 3, gbpMax: 3 } };
const v2 = {
  id: 'hero', name: 'Held', subtitle: 'Sub', portrait: 'hero.jpg', player: '', lp: 70, lpMax: 90, gold: 12, talents,
  skills: [{ name: 'Nahkampf', value: 40, cat: 'handeln' }, { name: 'Chemie', value: 50, cat: 'wissen' }, { name: 'Charm', value: 30, cat: 'soziales' }],
  items: [{ id: 'helm', name: 'Helm', type: 'Rüstung', slot: 'kopf', qty: 1, effect: 'e', desc: 'd', dice: 0, damage: '' },
    { id: 'klinge', name: 'Klinge', type: 'Waffe', slot: 'haende', qty: 2, effect: '', desc: '', dice: 45, damage: '2W10' }],
};

describe('Bereinigung', () => {
  it('kappt Strings und entfernt Steuerzeichen', () => {
    expect(sanitizeText('a\u0000b\nc', 10)).toBe('a b c');
    expect(sanitizeText('x'.repeat(100), 40)).toHaveLength(40);
    expect(sanitizeText(42, 10)).toBe('');
  });
  it('IDs nur [a-z0-9-]{1,24}', () => {
    expect(sanitizeId('ok-1')).toBe('ok-1');
    expect(sanitizeId('Bad')).toBeNull();
    expect(sanitizeId('a b')).toBeNull();
    expect(sanitizeId('')).toBeNull();
    expect(sanitizeId('a'.repeat(25))).toBeNull();
    expect(sanitizeId('a'.repeat(24))).not.toBeNull();
  });
  it('Namen, Skillnamen und Itemnamen werden gekappt', () => {
    const c = sanitizeCharacter({ ...base, name: 'n'.repeat(80), skills: [{ name: 's'.repeat(80), value: 5 }], items: [{ name: 'i'.repeat(80), qty: 1 }] })!;
    expect(c.name).toHaveLength(40);
    expect(c.skills[0].name).toHaveLength(30);
    expect(c.items[0].key).toHaveLength(40);
  });
  it('klemmt Werte: Skill 1..100, Gold 0..9.999.999, Menge 1..999, ganzzahlig', () => {
    const c = sanitizeCharacter({
      ...base,
      skills: [{ name: 'a', value: 0 }, { name: 'b', value: 500 }, { name: 'c', value: 33.6 }, { name: 'd', value: 'x' }],
      gold: 99_999_999,
      items: [{ name: 'x', qty: 0 }, { name: 'y', qty: 5000 }, { name: 'z', qty: 2.4 }],
    })!;
    expect(c.skills.map((s) => s.value)).toEqual([1, 100, 34]); // 'x' verworfen
    expect(c.gold).toBe(9_999_999);
    expect(c.items.map((i) => i.qty)).toEqual([1, 999, 2]);
    expect(sanitizeCharacter({ ...base, gold: -5 })!.gold).toBe(0);
  });
  it('begrenzt Anzahl Skills (40) und Items (40)', () => {
    const skills = Array.from({ length: 60 }, (_, i) => ({ name: `s${i}`, value: 10 }));
    const items = Array.from({ length: 60 }, (_, i) => ({ name: `i${i}`, qty: 1 }));
    const c = sanitizeCharacter({ ...base, skills, items })!;
    expect(c.skills).toHaveLength(CONFIG.limits.maxSkills);
    expect(c.items).toHaveLength(40);
    expect(sanitizeGroup({ items: Array.from({ length: 90 }, (_, i) => ({ key: `i${i}` })) }).items).toHaveLength(60);
  });
  it('verwirft Charaktere ohne gültige ID oder Namen', () => {
    expect(sanitizeCharacter({ ...base, id: 'BAD ID' })).toBeNull();
    expect(sanitizeCharacter({ ...base, name: '  ' })).toBeNull();
    expect(sanitizeCharacter(null)).toBeNull();
  });
  it('makeId liefert gültige, freie IDs', () => {
    const id = makeId('Ärgerlicher Ünder', new Set());
    expect(sanitizeId(id)).toBe(id);
  });
});

describe('Import', () => {
  it('akzeptiert data/characters.json unverändert', () => {
    const raw = JSON.parse(readFileSync(new URL('../data/characters.json', import.meta.url), 'utf8'));
    const res = parseImport(raw);
    expect(res.skipped).toBe(0);
    expect(res.characters.length).toBe(raw.characters.length);
    for (const [i, c] of res.characters.entries()) {
      expect(c.skills.length).toBe(raw.characters[i].skills.length);
      expect(c.items.length).toBe(raw.characters[i].items.length);
      expect(c.owner).toBe('');
    }
  });
  it('lehnt falsches Format ab und überspringt doppelte/kaputte Einträge', () => {
    expect(() => parseImport({ version: 3, characters: [] })).toThrow();
    expect(() => parseImport(null)).toThrow();
    const res = parseImport({ version: 1, characters: [base, base, { id: '!!' }, 7] });
    expect(res.characters).toHaveLength(1);
    expect(res.skipped).toBe(3);
  });
  it('ignoriert owner aus der Datei', () => {
    expect(parseImport({ version: 1, characters: [{ ...base, owner: 'evil' }] }).characters[0].owner).toBe('');
  });
});

describe('Kompakte Kodierung', () => {
  it('Rundlauf Charakter', () => {
    const c: Character = { ...sanitizeCharacter({ ...v2, id: 'abc' })!, subtitle: '', owner: 'pid', ownerName: 'Max' };
    expect(decodeChar('abc', encodeChar(c))).toEqual(c);
  });
  it('kaputte Metadata werden beim Lesen bereinigt', () => {
    expect(decodeChar('abc', 'müll')).toBeNull();
    const c = decodeChar('abc', { n: 'T', s: [['A', 9999], 'x', ['B']], g: 'viel', i: [['X', -4]] })!;
    expect(c.skills).toEqual([{ name: 'A', value: 100, cat: 'handeln' }]);
    expect(c.gold).toBe(0);
    expect(c.items).toEqual([{ key: 'X', qty: 1 }]);
    expect(decodeChar('BAD ID', { n: 'T' })).toBeNull();
  });
  it('Check mit Fallback', () => {
    expect(decodeCheck(encodeCheck({ difficulty: 'schwer', bonus: 20 }))).toEqual({ difficulty: 'schwer', bonus: 20 });
    expect(decodeCheck({ d: 'quatsch', b: 'kaputt' })).toEqual(defaultCheck());
    for (const target of [0, 73, 150]) {
      const check = { difficulty: 'target-' + target, bonus: -17 };
      expect(decodeCheck(encodeCheck(check))).toEqual(check);
    }
    expect(decodeCheck({ d: 'under-0', b: 5 })).toEqual({ difficulty: 'target-150', bonus: 5 });
    expect(decodeCheck({ d: 'under-150', b: 0 }).difficulty).toBe('target-0');
    expect(decodeCheck({ d: 'under-50', b: 0 }).difficulty).toBe('target-100');
    expect(decodeCheck(null)).toEqual(defaultCheck());
  });
  it('Log: Rundlauf, Kappung auf 20, ungültige Einträge fallen raus', () => {
    const mk = (i: number): LogEntry => ({ ts: 1000 + i, char: 'A', skill: 'S', natural: 50, value: 30, bonus: 10, total: 90, target: 100, outcome: 'fail' });
    const many = Array.from({ length: 30 }, (_, i) => mk(i));
    const enc = encodeLog(many);
    expect(enc).toHaveLength(20);
    const dec = decodeLog([...enc, ['kaputt'], [1, 'a', 'b', 500, 1, 1, 1, 1, 'c']]);
    expect(dec).toHaveLength(20);
    expect(dec[19].ts).toBe(1029);
    expect(dec[0].outcome).toBe('fail');
  });
});

describe('Größenprüfung', () => {
  it('lässt kleine Updates zu', () => {
    const r = checkSize({}, { [KEY.check]: { d: 'normal', b: 0 } });
    expect(r.ok).toBe(true);
    expect(r.limit).toBe(16384);
  });
  it('lehnt Updates über 16384 Byte ab (Gesamtgröße, inkl. fremder Keys)', () => {
    const other = { 'fremd/key': 'x'.repeat(16000) };
    expect(checkSize(other, {}).ok).toBe(true);
    expect(checkSize(other, { [KEY.log]: 'y'.repeat(500) }).ok).toBe(false);
  });
  it('zählt Bytes, nicht Zeichen', () => {
    const r = checkSize({}, { k: 'ä'.repeat(8200) }); // 2 Byte je Zeichen
    expect(r.ok).toBe(false);
  });
  it('Löschen (undefined) verkleinert', () => {
    const cur = { a: 'x'.repeat(16000) };
    expect(checkSize(cur, { b: 'y'.repeat(2000) }).ok).toBe(false);
    expect(checkSize(cur, { a: undefined, b: 'y'.repeat(2000) }).ok).toBe(true);
    expect(applyUpdate({ a: 1, b: 2 }, { a: undefined })).toEqual({ b: 2 });
  });
  it('Warnschwelle ab 80 %', () => {
    expect(isNearLimit(0.79 * 16384)).toBe(false);
    expect(isNearLimit(0.8 * 16384)).toBe(true);
  });
});

describe('Version 2: Kodierung', () => {
  it('speichert nur das Nötige (keine Gegenstandsdetails, kein Untertitel)', () => {
    const c = sanitizeCharacter(v2)!;
    const enc = encodeChar(c);
    expect(enc.t).toEqual([[20, 1, 2], [30, 0, 1], [40, 3, 3]]);
    expect(enc.s).toEqual([['Nahkampf', 40, 0], ['Chemie', 50, 1], ['Charm', 30, 2]]);
    expect(enc.i).toEqual([['helm', 1], ['klinge', 2]]);
    expect(enc.l).toEqual([70, 90]);
    expect(enc.pt).toBe('hero.jpg');
    const json = JSON.stringify(enc);
    expect(json).not.toContain('Rüstung');
    expect(json).not.toContain('2W10');
    expect(json).not.toContain('Sub');
  });
  it('Rundlauf Charakter mit allen v2-Feldern', () => {
    const c = { ...sanitizeCharacter({ ...v2, owner: 'pid', ownerName: 'Max' })!, subtitle: '' };
    expect(decodeChar('hero', encodeChar(c))).toEqual(c);
  });
  it('alte Metadata (ohne l/t/pt, Skills ohne Kategorie) bekommen Standardwerte', () => {
    const c = decodeChar('abc', { n: 'Alt', s: [['A', 10]], i: [['Seil', 2]], g: 4 })!;
    expect(c.lp).toBe(100);
    expect(c.lpMax).toBe(100);
    expect(c.talents.wissen).toEqual({ value: 10, gbp: 1, gbpMax: 1 });
    expect(c.skills[0].cat).toBe('handeln');
    expect(c.portrait).toBe('');
  });
  it('Gruppeninventar: Kodierung und Rundlauf', () => {
    const g = sanitizeGroup({ gold: 1000, items: [{ key: 'seil', qty: 3 }, { key: 'Eigenes Ding', qty: 1 }] });
    expect(encodeGroup(g)).toEqual({ gold: 1000, items: [['seil', 3], ['Eigenes Ding', 1]] });
    expect(decodeGroup(encodeGroup(g))).toEqual(g);
    expect(decodeGroup('müll')).toEqual({ gold: 0, items: [] });
    expect(decodeGroup({ gold: -5, items: [['x', 0], 'y', ['']] })).toEqual({ gold: 0, items: [{ key: 'x', qty: 1 }] });
    expect(KEY.group).toBe('com.max.charsheet/group');
  });
  it('Log: Neuwurf-Flag überlebt den Rundlauf, fehlt sonst', () => {
    const e: LogEntry = { ts: 5, char: 'A', skill: 'S', natural: 50, value: 30, bonus: 0, total: 80, target: 100, outcome: 'fail' };
    const plain = encodeLogEntry(e);
    expect(plain).toHaveLength(9);
    expect(decodeLogEntry(plain)!.reroll).toBeUndefined();
    const re = encodeLogEntry({ ...e, reroll: true });
    expect(re).toHaveLength(10);
    expect(decodeLogEntry(re)!.reroll).toBe(true);
    expect(decodeLog(encodeLog([e, { ...e, ts: 6, reroll: true }]))[1].reroll).toBe(true);
  });
});

describe('Version 2: Bereinigung neuer Felder', () => {
  it('Untertitel auf 90 Zeichen, Porträt nur [a-z0-9._-]{1,40}', () => {
    expect(sanitizeCharacter({ ...v2, subtitle: 's'.repeat(200) })!.subtitle).toHaveLength(90);
    expect(sanitizePortrait('aren.jpg')).toBe('aren.jpg');
    for (const bad of ['../x.jpg', 'A.jpg', 'a b.jpg', '', 'a/b.jpg', 'a'.repeat(41), '..', 5]) expect(sanitizePortrait(bad)).toBe('');
  });
  it('LP: lpMax 1..999, lp 0..lpMax', () => {
    const c = sanitizeCharacter({ ...v2, lpMax: 5000, lp: 9000 })!;
    expect(c.lpMax).toBe(999);
    expect(c.lp).toBe(999);
    const d = sanitizeCharacter({ ...v2, lpMax: 0, lp: -4 })!;
    expect(d.lpMax).toBe(1);
    expect(d.lp).toBe(0);
    expect(sanitizeCharacter({ ...v2, lpMax: 50, lp: 80 })!.lp).toBe(50);
  });
  it('Begabungen: Wert 1..100, gbpMax 0..9, gbp 0..gbpMax', () => {
    const c = sanitizeCharacter({ ...v2, talents: { handeln: { value: 0, gbp: 50, gbpMax: 20 }, wissen: { value: 500, gbp: -1, gbpMax: 2 }, soziales: 'x' } })!;
    expect(c.talents.handeln).toEqual({ value: 1, gbp: 9, gbpMax: 9 });
    expect(c.talents.wissen).toEqual({ value: 100, gbp: 0, gbpMax: 2 });
    expect(c.talents.soziales).toEqual({ value: 10, gbp: 1, gbpMax: 1 });
  });
  it('Kategorie nur eine der drei, sonst handeln', () => {
    const c = sanitizeCharacter({ ...v2, skills: [{ name: 'a', value: 5, cat: 'kampf' }, { name: 'b', value: 5, cat: 'wissen' }] })!;
    expect(c.skills.map((s) => s.cat)).toEqual(['handeln', 'wissen']);
  });
  it('Gegenstände: Menge 1..999, Name/ID wird Schlüssel', () => {
    const c = sanitizeCharacter({ ...v2, items: [{ id: 'helm', name: 'Helm', qty: 0 }, { id: 'BAD ID', name: 'Seil', qty: 5000 }, { name: 'Lampe' }] })!;
    expect(c.items).toEqual([{ key: 'helm', qty: 1 }, { key: 'Seil', qty: 999 }, { key: 'Lampe', qty: 1 }]);
  });
});

describe('Import', () => {
  it('Version 2: Charakter, Gruppe und Gegenstandsliste', () => {
    const res = parseImport({ version: 2, characters: [v2], group: { gold: 1000, note: 'x', items: [{ id: 'seil', name: 'Seil', type: 'Werkzeug', qty: 3 }] } });
    expect(res.characters).toHaveLength(1);
    expect(res.characters[0].subtitle).toBe('Sub');
    expect(res.characters[0].items).toEqual([{ key: 'helm', qty: 1 }, { key: 'klinge', qty: 2 }]);
    expect(res.group).toEqual({ gold: 1000, items: [{ key: 'seil', qty: 3 }] });
    expect(res.items.map((i) => i.id).sort()).toEqual(['helm', 'klinge', 'seil']);
    expect(res.items.find((i) => i.id === 'klinge')).toMatchObject({ dice: 45, damage: '2W10', slot: 'haende' });
  });
  it('Version 1: fehlende Felder bekommen Standardwerte', () => {
    const res = parseImport({ version: 1, characters: [base] });
    const c = res.characters[0];
    expect(res.group).toBeNull();
    expect(c.skills).toEqual([{ name: 'A', value: 10, cat: 'handeln' }]);
    expect(c.lp).toBe(100);
    expect(c.lpMax).toBe(100);
    expect(c.talents).toEqual({ handeln: { value: 10, gbp: 1, gbpMax: 1 }, wissen: { value: 10, gbp: 1, gbpMax: 1 }, soziales: { value: 10, gbp: 1, gbpMax: 1 } });
    expect(c.items).toEqual([{ key: 'Seil', qty: 2 }]);
    expect(c.portrait).toBe('');
  });
});

describe('Alte Raumdaten (Version 1)', () => {
  const tpl = sanitizeCharacter({
    id: 'aren', name: 'Aren', portrait: 'aren.jpg', lp: 85, lpMax: 100,
    talents: { handeln: { value: 10, gbp: 1, gbpMax: 1 }, wissen: { value: 20, gbp: 2, gbpMax: 2 }, soziales: { value: 10, gbp: 1, gbpMax: 1 } },
    skills: [{ name: 'Athletik', value: 30, cat: 'handeln' }, { name: 'Chemie', value: 50, cat: 'wissen' }, { name: 'Charm', value: 30, cat: 'soziales' }],
    items: [{ key: 'helm', qty: 1 }],
  })!;
  const v1 = { n: 'Aren', p: '', o: 'p1', on: 'Anna', s: [['Athletik', 45], ['Chemie', 50]], g: 7, i: [['Helm', 1]] };

  it('erkennt das alte Format und lässt das neue in Ruhe', () => {
    expect(isLegacyRecord(v1)).toBe(true);
    expect(isLegacyRecord(encodeChar(tpl))).toBe(false);
    expect(isLegacyRecord(null)).toBe(false);
  });

  it('ordnet Skills ihrer Begabung zu und behält geänderte Werte, Credits und Besitzer', () => {
    const up = upgradeFromTemplate(decodeChar('aren', v1)!, tpl);
    const by = Object.fromEntries(up.skills.map((s) => [s.name, s]));
    expect(by['Athletik']).toMatchObject({ value: 45, cat: 'handeln' });
    expect(by['Chemie'].cat).toBe('wissen');
    expect(by['Charm']).toMatchObject({ value: 30, cat: 'soziales' });   // fehlender Skill kommt aus der Vorlage
    expect(up.talents.wissen).toEqual({ value: 20, gbp: 2, gbpMax: 2 });
    expect(up.gold).toBe(7);
    expect(up.owner).toBe('p1');
    expect(up.portrait).toBe('aren.jpg');
    expect(isLegacyRecord(encodeChar(up))).toBe(false);
  });
});

describe('Gegenstands-Icons', () => {
  const base = { id: 'c1', name: 'Test', items: [{ key: 'Seil', qty: 2, icon: 'hund' }, { key: 'Lampe', qty: 1, icon: '<script>' }, { key: 'Karte', qty: 1 }] };
  it('behält gültige Icons und verwirft unbekannte', () => {
    expect(sanitizeItems(base.items)).toEqual([{ key: 'Seil', qty: 2, icon: 'hund' }, { key: 'Lampe', qty: 1 }, { key: 'Karte', qty: 1 }]);
  });
  it('kodiert das Icon nur, wenn eines gewählt ist, und liest alte Einträge', () => {
    const c = sanitizeCharacter(base)!;
    const enc = encodeChar(c);
    expect(enc.i).toEqual([['Seil', 2, 'hund'], ['Lampe', 1], ['Karte', 1]]);
    expect(decodeChar('c1', enc)!.items).toEqual(c.items);
    expect(decodeGroup(encodeGroup({ gold: 0, items: c.items })).items).toEqual(c.items);
    expect(decodeGroup({ gold: 0, items: [['Alt', 3]] }).items).toEqual([{ key: 'Alt', qty: 3 }]);
  });
  it('jedes angebotene Icon hat eine Zeichnung', async () => {
    const { ITEM_ICON_GROUPS, ITEM_SHAPES } = await import('./item-icons');
    const basis = ['waffe', 'handeln', 'kopf', 'oberkoerper', 'haende', 'beine', 'schmuck', 'bot', 'bag', 'chip', 'ship'];
    const ids = ITEM_ICON_GROUPS.flatMap(g => g.icons.map(([id]) => id));
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id in ITEM_SHAPES || basis.includes(id), id).toBe(true);
  });
});

describe('Fertigkeits-Icons', () => {
  it('jede Fertigkeit der Kampagne hat ein eigenes, gezeichnetes Icon', async () => {
    const { skillIcon, SKILL_SHAPES } = await import('./skill-icons');
    const { ITEM_SHAPES } = await import('./item-icons');
    const data = JSON.parse(readFileSync('data/characters.json', 'utf8'));
    const names = new Set<string>(data.characters.flatMap((c: { skills: { name: string }[] }) => c.skills.map(s => s.name)));
    expect(names.size).toBeGreaterThan(20);
    for (const name of names) {
      const id = skillIcon(name, '');
      expect(id, name).not.toBe('');
      expect(id in SKILL_SHAPES || id in ITEM_SHAPES || id === 'bot', `${name} → ${id}`).toBe(true);
    }
    expect(skillIcon('Unbekanntes', 'wissen')).toBe('wissen');
    expect(skillIcon('Athletik (Klettern)', 'handeln')).toBe(skillIcon('Athletik', 'handeln'));
  });
});

describe('Trageangabe von Gegenständen', () => {
  it('bleibt beim Kodieren erhalten, alte Einträge bleiben ohne Angabe', () => {
    const c = sanitizeCharacter({ id: 'c2', name: 'T', items: [{ key: 'a', qty: 1, worn: false }, { key: 'b', qty: 2, worn: true, icon: 'hund' }, { key: 'c', qty: 1 }] })!;
    const enc = encodeChar(c);
    expect(enc.i).toEqual([['a', 1, '', 0], ['b', 2, 'hund', 1], ['c', 1]]);
    expect(decodeChar('c2', enc)!.items).toEqual(c.items);
  });
});
