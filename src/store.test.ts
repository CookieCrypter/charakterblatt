import { describe, expect, it } from 'vitest';
import type { Backend, Role } from './backend';
import { Store } from './store';
import { buildCatalog } from './catalog';
import { KEY, encodeChar, sanitizeCharacter, type Character } from './validate';

function fakeBackend(role: Role, pid: string, meta: Record<string, unknown>): Backend {
  const listeners = new Set<(m: Record<string, unknown>) => void>();
  return {
    kind: 'local',
    ready: async () => {},
    getRole: async () => role,
    getPlayerId: async () => pid,
    getPlayerName: async () => pid,
    getPlayerMetadata: async () => ({}),
    setPlayerMetadata: async () => {},
    getRoomMetadata: async () => ({ ...meta }),
    setRoomMetadata: async (u) => {
      for (const [k, v] of Object.entries(u)) { if (v === undefined) delete meta[k]; else meta[k] = v; }
      listeners.forEach((f) => f({ ...meta }));
    },
    onRoomMetadataChange: (cb) => { listeners.add(cb); return () => listeners.delete(cb); },
    broadcast: async () => {},
    onBroadcast: () => () => {},
    notify: async () => {},
    getTheme: async () => ({ mode: 'LIGHT', primary: '', primaryContrast: '', background: '', paper: '', text: '', textSecondary: '' }),
    onThemeChange: () => () => {},
    getParty: async () => [],
    onPartyChange: () => () => {},
  };
}

const mk = (id: string, owner: string, extra: Partial<Character> = {}): Character => ({
  ...sanitizeCharacter({
    id, name: id.toUpperCase(), lp: 50, lpMax: 100, gold: 5,
    talents: { handeln: { value: 20, gbp: 1, gbpMax: 2 }, wissen: { value: 30, gbp: 2, gbpMax: 2 }, soziales: { value: 40, gbp: 0, gbpMax: 1 } },
    skills: [{ name: 'Nahkampf', value: 40, cat: 'handeln' }],
    items: [{ key: 'Seil', qty: 1 }],
  })!,
  owner, ...extra,
});

async function setup(role: Role, pid: string) {
  const meta: Record<string, unknown> = {
    [KEY.char('mine')]: encodeChar(mk('mine', 'p1')),
    [KEY.char('other')]: encodeChar(mk('other', 'p2')),
  };
  const store = new Store(fakeBackend(role, pid, meta));
  await store.init();
  return { store, meta };
}

describe('Rechte im Store', () => {
  it('Spieler ändert LP, Credits, GBP, Skillwerte und Gegenstände des eigenen Charakters', async () => {
    const { store } = await setup('PLAYER', 'p1');
    expect(await store.setLp('mine', 10)).toBe(true);
    expect(await store.setGold('mine', 77)).toBe(true);
    expect(await store.adjustGbp('mine', 'handeln', -1)).toBe(true);
    expect(await store.setSkillValue('mine', 'Nahkampf', 55)).toBe(true);
    expect(await store.addItem('mine', 'Lampe', 2)).toBe(true);
    const c = store.chars.get('mine')!;
    expect(c).toMatchObject({ lp: 10, gold: 77 });
    expect(c.talents.handeln.gbp).toBe(0);
    expect(c.skills[0].value).toBe(55);
    expect(c.items).toContainEqual({ key: 'Lampe', qty: 2 });
  });
  it('Spieler kann fremde Charaktere, Skilllisten und Begabungswerte nicht ändern', async () => {
    const { store } = await setup('PLAYER', 'p1');
    expect(await store.setLp('other', 1)).toBe(false);
    expect(await store.addSkill('mine', 'Neu', 10)).toBe(false);
    expect(await store.setTalentValue('mine', 'handeln', 99)).toBe(false);
    // direkter editChar-Versuch: Name, lpMax, Begabungswert, gbpMax und Skillliste bleiben
    await store.editChar('mine', (c) => {
      c.name = 'Hack'; c.lpMax = 999; c.talents.handeln.value = 99; c.talents.handeln.gbpMax = 9; c.skills = [];
    });
    const c = store.chars.get('mine')!;
    expect(c.name).toBe('MINE');
    expect(c.lpMax).toBe(100);
    expect(c.talents.handeln).toMatchObject({ value: 20, gbpMax: 2 });
    expect(c.skills).toHaveLength(1);
    expect(await store.newEvening()).toBe(false);
  });
  it('Gruppeninventar: Besitzer und GM dürfen, Spieler ohne Charakter nicht', async () => {
    const { store } = await setup('PLAYER', 'p1');
    expect(await store.setGroupGold(500)).toBe(true);
    expect(await store.addGroupItem('Zelt', 1)).toBe(true);
    expect(await store.addGroupItem('zelt', 2)).toBe(true); // gleicher Name: Menge addiert
    expect(store.group).toEqual({ gold: 500, items: [{ key: 'Zelt', qty: 3 }] });
    expect(await store.removeGroupItem(0)).toBe(true);
    expect(store.group.items).toHaveLength(0);

    const { store: stranger } = await setup('PLAYER', 'nobody');
    expect(await stranger.setGroupGold(1)).toBe(false);
    const { store: gm } = await setup('GM', 'gm');
    expect(await gm.setGroupGold(9)).toBe(true);
  });
  it('Neuer Abend füllt alle Geistesblitzpunkte (nur GM)', async () => {
    const { store } = await setup('GM', 'gm');
    await store.adjustGbp('mine', 'wissen', -1);
    expect(store.chars.get('mine')!.talents.wissen.gbp).toBe(1);
    expect(await store.newEvening()).toBe(true);
    for (const c of store.chars.values()) for (const t of Object.values(c.talents)) expect(t.gbp).toBe(t.gbpMax);
  });
});

describe('Geistesblitz im Store', () => {
  it('Neuwurf verbraucht einen Punkt, gleiches Ziel und gleicher Bonus, kein zweiter Neuwurf', async () => {
    const { store } = await setup('PLAYER', 'p1');
    const gbpBefore = store.chars.get('mine')!.talents.handeln.gbp;
    // Skill 1, Ziel hoch: Misserfolg ist wahrscheinlich; bis ein normaler Misserfolg fällt
    let fail = false;
    for (let i = 0; i < 200 && !fail; i++) {
      await store.setSkillValue('mine', 'Nahkampf', 1);
      await store.adjustGbp('mine', 'handeln', 5);
      await store.rollSkill('mine', 'Nahkampf');
      fail = store.last!.entry.outcome === 'fail';
    }
    expect(fail).toBe(true);
    expect(gbpBefore).toBeGreaterThan(0);
    const first = store.last!.entry;
    const gbp = store.chars.get('mine')!.talents.handeln.gbp;
    expect(store.canRerollLast).toBe(true);
    const re = await store.reroll();
    expect(re).not.toBeNull();
    expect(re!.reroll).toBe(true);
    expect(re!.target).toBe(first.target);
    expect(re!.bonus).toBe(first.bonus);
    expect(store.chars.get('mine')!.talents.handeln.gbp).toBe(gbp - 1);
    expect(store.canRerollLast).toBe(false);
    expect(await store.reroll()).toBeNull();
    expect(store.log.at(-1)!.reroll).toBe(true);
  });
});


describe('Vereinfachte Kampfaktionen', () => {
  it('würfelt mit den Werten des Gegenstands und protokolliert den Waffennamen', async () => {
    const { store } = await setup('PLAYER', 'p1');
    store.catalog = buildCatalog({ version: 2, characters: [{ id: 'mine', name: 'MINE', items: [{ id: 'klinge', name: 'Klinge', type: 'Waffe', dice: 65, weaponClass: 3 }] }] });
    await store.addItem('mine', 'klinge', 1);
    const action = store.weapons(store.current!)[0];
    expect(action).toMatchObject({ label: 'Klinge', dice: 65, damage: '1W10 + 3' });
    const roll = await store.rollWeapon('mine', action.key);
    expect(roll).toMatchObject({ skill: 'Klinge', value: 65 });
    expect(store.last?.damage).toBe('1W10 + 3');
  });
});


describe('Helden und Inventar des Kampagnenraums', () => {
  it('ergänzt alle vier Helden sowie belegte Funde einmalig, behält Spieler und Mengen und entfernt verbrauchte Güter', async () => {
    const { store, meta } = await setup('GM', 'gm');
    const prior = sanitizeCharacter({ id: 'aren', name: 'Aren Valcor', owner: 'p3', skills: [{ name: 'Athletik', value: 42, cat: 'handeln' }], items: [{ key: 'werkzeug', qty: 3 }, { key: 'Chronostein', qty: 1 }] })!;
    await store.backend.setRoomMetadata({ [KEY.char('aren')]: encodeChar(prior), [KEY.group]: { gold: 15, items: [['Leuchtender Pilz', 2], ['Bomben', 4]] } });
    store.catalog = buildCatalog({ version: 2, characters: [
      { id: 'aren', name: 'Aren Valcor', items: [{ id: 'werkzeug', name: 'Werkzeug', qty: 1 }, { id: 'anzug', name: 'Anzug', qty: 1 }] },
      { id: 'cosmo', name: 'Cosmo' },
      { id: 'scoria', name: 'Scoria', portrait: 'scoria.jpg', skills: [{ name: 'Medizin', value: 50, cat: 'wissen' }] },
      { id: 'elara', name: 'Elara Vex', portrait: 'elara.jpg' },
    ], group: { gold: 1000, items: [{ id: 'pilz', name: 'Leuchtender Pilz', qty: 1 }, { id: 'c2', name: 'C-2', qty: 1 }] }, inventoryReconciliation: { removeKeys: ['Chronostein'], removeGroupKeys: ['Bomben'] } });
    await store.ensureRoster();
    expect(store.chars.get('scoria')?.skills[0].value).toBe(50);
    expect(store.chars.get('elara')?.name).toBe('Elara Vex');
    expect(store.chars.get('mine')?.owner).toBe('p1');
    expect(store.chars.get('aren')).toMatchObject({ owner: 'p3', skills: [{ name: 'Athletik', value: 42, cat: 'handeln' }], items: [{ key: 'werkzeug', qty: 3 }, { key: 'anzug', qty: 1 }] });
    expect(store.group).toEqual({ gold: 15, items: [{ key: 'pilz', qty: 2 }, { key: 'c2', qty: 1 }] });
    expect(meta[KEY.roster]).toBe(true);
    await store.deleteChar('scoria');
    await store.removeGroupItem('c2');
    await store.ensureRoster();
    expect(store.chars.has('scoria')).toBe(false);
    expect(store.group.items.some(i => i.key === 'c2')).toBe(false);
  });
});

it('übernimmt 2.3-Ausrüstung einmalig, lässt entfernte Dinge weg und würfelt mit den benannten Aktionen', async () => {
  const { store } = await setup('GM', 'gm');
  const { readFileSync } = await import('node:fs');
  store.catalog = buildCatalog(JSON.parse(readFileSync('data/characters.json', 'utf8')));
  const aren = mk('aren','p1',{ items: ['bastard-helm','bastard-torso','Seil'].map(key => ({ key, qty: 1 })) });
  await store.backend.setRoomMetadata({
    'com.max.charsheet/roster.2.3': true,
    [KEY.char('aren')]: encodeChar(aren),
    [KEY.group]: { gold: 0, items: [['t1-feinsteuerung', 1], ['erbeutetes-mg',1]] },
  });
  await store.ensureRoster();
  expect(store.chars.get('aren')?.items.map(i=>i.key)).toEqual(['bastard-anzug','Seil','schatulle']);
  expect(store.group.items).toEqual([{key:'sauerstofftank',qty:4},{key:'funkhupe',qty:1}]);
  const actions = (id: string) => Object.fromEntries(store.weapons(store.chars.get(id)!).map(w=>[w.key,w.dice]));
  expect(actions('scoria')).toEqual({skalpell:50,'patient-106':80,'servitor-schwester':80,'patient-213':80,'gehstock-stossklinge':50});
  expect(actions('cosmo')).toEqual({toasty:50,schrotflinte:18});
  await store.setCheck({difficulty:'under-12',bonus:-17});
  const roll = await store.rollWeapon('scoria','patient-213');
  expect(roll).toMatchObject({bonus:-17,target:138,value:80});
  expect(roll!.total).toBe(roll!.natural + 80 - 17);
  expect(store.log.at(-1)).toEqual(roll);
  expect(store.check.bonus).toBe(0);
});

describe('Treffer und Waffenschaden', () => {
  it('übernimmt Skill, Klassenänderung, Trefferbonus und einmaligen SL-Bonus getrennt', async () => {
    const {store} = await setup('GM','gm');
    store.catalog = buildCatalog({version:2, characters:[{ id:'mine',name:'MINE',items:[
      {id:'hammer',name:'Hammer',type:'Waffe',skill:'Nahkampf',weaponClass:3,modifier:2},
    ]}]});
    await store.addItem('mine','hammer',1);
    expect(store.weapons(store.chars.get('mine')!)[0]).toMatchObject({dice:40,weaponClass:3,modifier:2});
    await store.setSkillValue('mine','Nahkampf',43);
    await store.setWeapon('hammer','modifier',-4);
    await store.setWeapon('hammer','weaponClass',5);
    await store.setCheck({difficulty:'target-0',bonus:10});
    const hit = (await store.rollWeapon('mine','hammer'))!;
    expect(hit.total).toBe(hit.natural+43-4+10);
    expect(hit.damage).toBeGreaterThanOrEqual(6);
    expect(hit.damage).toBeLessThanOrEqual(15);
    expect(store.log.at(-1)).toEqual(hit);
    expect(store.check.bonus).toBe(0);
    await store.setCheck({difficulty:'target-150'});
    const miss = (await store.rollWeapon('mine','hammer'))!;
    expect(miss.damage).toBe(0);
    expect(store.log.at(-1)).toEqual(miss);
  });

  it('Spieler dürfen keine Waffenwerte im Raum ändern',async()=>{
    const {store}=await setup('PLAYER','p1');
    expect(await store.setWeapon('messer','weaponClass',5)).toBe(false);
  });
});

describe('Icons für Gegenstände', () => {
  it('speichert, ändert und entfernt das gewählte Icon', async () => {
    const { store } = await setup('PLAYER', 'p1');
    await store.addItem('mine', 'Wachhund', 1, 'hund');
    await store.addItem('mine', 'Unsinn', 1, 'gibt-es-nicht');
    const item = (key: string) => store.chars.get('mine')!.items.find(i => i.key === key);
    expect(item('Wachhund')).toEqual({ key: 'Wachhund', qty: 1, icon: 'hund' });
    expect(item('Unsinn')).toEqual({ key: 'Unsinn', qty: 1 });
    await store.setItemIcon('mine', 'Wachhund', 'wolf');
    expect(item('Wachhund')!.icon).toBe('wolf');
    await store.setItemIcon('mine', 'Wachhund', undefined);
    expect(item('Wachhund')).toEqual({ key: 'Wachhund', qty: 1 });
    await store.addGroupItem('Zelt', 1, 'kiste');
    expect(store.group.items.find(i => i.key === 'Zelt')!.icon).toBe('kiste');
  });
});

describe('Passwort für den SL-Bereich', () => {
  it('sperrt den Bereich, öffnet nur mit dem richtigen Passwort und lässt sich entfernen', async () => {
    const { store } = await setup('GM', 'gm');
    expect(store.gmOpen).toBe(true);
    expect(await store.setGmPassword('abc')).toBe(false); // zu kurz
    expect(await store.setGmPassword('geheim-42')).toBe(true);
    expect(store.gmLock).toMatch(/^[0-9a-f]{32}:[0-9a-f]{64}$/);
    expect(store.gmLock).not.toContain('geheim');
    expect(store.gmOpen).toBe(true); // wer es setzt, bleibt offen
    store.lockGm();
    expect(store.gmOpen).toBe(false);
    expect(await store.setGmPassword('anderes')).toBe(false); // gesperrt: kein Ändern
    expect(await store.unlockGm('falsch')).toBe(false);
    expect(store.gmOpen).toBe(false);
    expect(await store.unlockGm('geheim-42')).toBe(true);
    expect(store.gmOpen).toBe(true);
    expect(await store.setGmPassword('')).toBe(true);
    expect(store.gmLock).toBe('');
  });
  it('Spieler öffnen den Bereich nie', async () => {
    const { store } = await setup('PLAYER', 'p1');
    expect(store.gmOpen).toBe(false);
    expect(await store.setGmPassword('geheim-42')).toBe(false);
  });
});

describe('Aus dem Charakterblatt genommene Figuren', () => {
  it('Roger wird nicht mehr angezeigt oder angeboten, sein Blatt bleibt im Raum gespeichert', async () => {
    const { store, meta } = await setup('PLAYER', 'p9');
    const roger = sanitizeCharacter({ id: 'roger', name: 'Roger', owner: 'p9' })!;
    const copy = sanitizeCharacter({ id: 'abc123', name: 'Roger der Zweite' })!;
    await store.backend.setRoomMetadata({ [KEY.char('roger')]: encodeChar(roger), [KEY.char('abc123')]: encodeChar(copy) });
    expect(store.chars.has('roger')).toBe(false);
    expect(store.chars.has('abc123')).toBe(false);
    expect(store.owned).toBeUndefined();
    expect(store.sortedChars().some((c) => /roger/i.test(c.name))).toBe(false);
    expect(store.unclaimed().some((c) => /roger/i.test(c.name))).toBe(false);
    expect(meta[KEY.char('roger')]).toBeDefined();
  });
});
