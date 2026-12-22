import { icon } from './icons';
import { ITEM_ICON_GROUPS } from '../item-icons';
import { CONFIG } from '../config';
import type { Character, Item } from '../validate';
import { heroIdentity, isAbility, isWearable, isWorn } from '../catalog';
import { byName } from '../store';
import { noCharacterView, numberInput, segmented, type Ctx } from './common';
import { confirmButton, h } from './dom';

const BASE = import.meta.env.BASE_URL;
let cachedPortrait: { key: string; image: HTMLImageElement } | undefined;

function portraitImage(ctx: Ctx, c: Character): HTMLImageElement | null {
  const portrait = ctx.store.portraitOf(c);
  const hero = heroIdentity({ ...c, portrait });
  // Zuerst die neue Animation mit weicher Transparenz, dann die alte, dann Standbilder
  const files = hero ? [`${hero}-loop.webp`, `${hero}-loop.gif`, `${hero}-full.jpg`, portrait] : [portrait];
  const sources = [...new Set(files)].filter(Boolean);
  if (!sources.length) return null;
  const key = `${c.id}:${sources.join(',')}`;
  if (cachedPortrait?.key === key) {
    cachedPortrait.image.alt = `Porträt von ${c.name}`;
    return cachedPortrait.image;
  }
  const url = (file: string) => `${BASE}portraits/${file}?v=2.6.4`;
  const image = h('img', { class: 'hero-img', src: url(sources[0]), alt: `Porträt von ${c.name}` });
  let next = 1;
  image.addEventListener('error', () => {
    if (next < sources.length) image.src = url(sources[next++]);
    else image.hidden = true;
  });
  image.addEventListener('load', () => { const box = image.closest<HTMLElement>('.avatar'); if (box) box.dataset.shape = shapeOf(image); });
  cachedPortrait = { key, image };
  return image;
}

/** Gruppenbild über dem Gruppeninventar. Fehlt die Datei, bleibt der Platz leer. */
let groupArt: HTMLImageElement | null | undefined;
function groupImage(): HTMLImageElement | null {
  if (groupArt === undefined) {
    const image = h('img', { class: 'group-art', src: `${BASE}portraits/gruppe.png?v=1`, alt: 'Die Gruppe' });
    image.addEventListener('error', () => { groupArt = null; image.remove(); });
    groupArt = image;
  }
  return groupArt;
}

/** Breite Bilder (Büste statt ganzer Figur) bekommen ein eigenes Layout: Reiter oben, Bild über die ganze Breite. */
const shapeOf = (image: HTMLImageElement) => (image.naturalWidth > image.naturalHeight ? 'wide' : 'tall');

function avatar(ctx: Ctx, c: Character, side: Node): Node {
  const image = portraitImage(ctx, c);
  const hero = heroIdentity({ ...c, portrait: ctx.store.portraitOf(c) });
  const box = h('div', { class: 'avatar', 'data-hero': hero || undefined }, side, image);
  if (image?.complete && image.naturalWidth) box.dataset.shape = shapeOf(image);
  return box;
}

function equipment(ctx: Ctx, src: Source): Node {
  const c = ctx.store.current!;
  const selected = ctx.ui.gear ?? 'Ausrüstung';
  const tabs = h('div', { class: 'gear-tabs', role: 'group', 'aria-label': 'Ausrüstungsfilter' });
  for (const [label, glyph] of [['Ausrüstung', 'oberkoerper'], ['Waffen', 'waffe'], ['Schmuck', 'schmuck']]) {
    tabs.append(h('button', { type: 'button', 'aria-pressed': String(selected === label),
      on: { click: () => { ctx.ui.gear = label; ctx.render(); } } }, icon(glyph), label));
  }
  const items = src.items.filter(item => {
    const type = ctx.store.itemInfo(item.key)?.type;
    return selected === 'Ausrüstung' ? type !== 'Waffe' && type !== 'Schmuck' && type !== 'Artefakt'
      : selected === 'Waffen' ? type === 'Waffe' : type === 'Schmuck' || type === 'Artefakt';
  });
  return h('aside', { class: 'loadout' },
    // Die Figur steht auf der Linie unter der Überschrift und füllt den Platz bis oben.
    avatar(ctx, c, h('div', { class: 'gear-side' }, tabs, h('h2', { text: selected }))),
    itemList(ctx, { ...src, items }, true));
}

interface Source {
  items: Item[];
  can: boolean;
  max: number;
  setQty(key: string, value: unknown): void;
  remove(key: string): void;
  add(name: string, qty: unknown, icon?: string): void;
  setIcon(key: string, icon: string | undefined): void;
  /** Nur eigenes Inventar: Ausrüstung anlegen oder ablegen. */
  setWorn?(key: string, worn: boolean): void;
}

/**
 * Icon-Auswahl: Knopf mit dem aktuellen Icon, der eine Auswahl nach Gruppen öffnet.
 * `fallback` ist das Icon des Gegenstandstyps und steht für "automatisch".
 */
function iconPicker(current: string | undefined, fallback: string, label: string, onPick: (id: string | undefined) => void): Node {
  const panel = h('div', { class: 'icon-panel', popover: '' });
  const trigger = h('button', { type: 'button', class: 'slot-icon icon-pick', 'aria-label': label, title: label,
    on: { click: () => { if (!panel.childElementCount) fill(); panel.togglePopover(); } } }, icon(current ?? fallback));
  const choice = (id: string | undefined, text: string, glyph: string) =>
    h('button', { type: 'button', class: 'icon-choice', title: text, 'aria-label': text, 'aria-pressed': String(id === current),
      on: { click: () => { panel.hidePopover(); onPick(id); } } }, icon(glyph));
  const fill = () => {
    panel.append(h('div', { class: 'icon-group' }, h('h3', { text: 'Icon wählen' }),
      h('div', { class: 'icon-grid' }, choice(undefined, 'Automatisch', fallback))));
    for (const group of ITEM_ICON_GROUPS) {
      panel.append(h('div', { class: 'icon-group' }, h('h2', { text: group.label }),
        h('div', { class: 'icon-grid' }, ...group.icons.map(([id, text]) => choice(id, text, id)))));
    }
  };
  return h('span', { class: 'icon-pick-wrap' }, trigger, panel);
}

function source(ctx: Ctx): Source {
  const { store } = ctx;
  if (ctx.ui.scope === 'group') {
    return {
      items: store.group.items, can: store.canEditGroup, max: CONFIG.limits.maxGroupItems,
      setQty: (key, value) => { void store.setGroupItemQty(key, value); },
      remove: (key) => { void store.removeGroupItem(key); },
      add: (name, qty, icon) => { void store.addGroupItem(name, qty, icon); },
      setIcon: (key, icon) => { void store.setGroupItemIcon(key, icon); },
    };
  }
  const c = store.current!;
  return {
    items: c.items, can: store.canEdit(c.id), max: CONFIG.limits.maxItems,
    setQty: (key, value) => { void store.setItemQty(c.id, key, value); },
    remove: (key) => { void store.removeItem(c.id, key); },
    add: (name, qty, icon) => { void store.addItem(c.id, name, qty, icon); },
    setIcon: (key, icon) => { void store.setItemIcon(c.id, key, icon); },
    setWorn: (key, worn) => { void store.setItemWorn(c.id, key, worn); },
  };
}

function itemList(ctx: Ctx, src: Source, gear = false): Node {
  const rows = h('ul', { class: 'rows simple-items' });
  const items = src.items.map((item) => ({ item, info: ctx.store.itemInfo(item.key) }))
    .sort((a, b) => byName(a.info?.type ?? '', b.info?.type ?? '') || byName(a.info?.name ?? a.item.key, b.info?.name ?? b.item.key));
  for (const { item, info } of items) {
    const name = info?.name ?? item.key;
    const detail = gear ? '' : info?.effect || info?.type;
    const typeGlyph = info?.type === 'Waffe' ? 'waffe' : info?.type === 'Rüstung' ? 'oberkoerper'
      : info?.type === 'Artefakt' || info?.type === 'Schmuck' ? 'schmuck'
      : info?.type === 'Schiff' ? 'ship' : info?.type === 'Begleiter' ? 'bot'
      : info?.type === 'Technologie' || info?.type === 'Daten' ? 'chip'
      : info?.type === 'Kleidung' ? 'oberkoerper' : info?.type === 'Fähigkeit' ? 'handeln' : 'bag';
    rows.append(h('li', { class: 'simple-item', title: [info?.effect, info?.desc].filter(Boolean).join(' · ') || undefined },
      src.can ? iconPicker(item.icon, typeGlyph, `Icon für ${name} ändern`, (id) => src.setIcon(item.key, id))
        : h('span', { class: 'slot-icon' }, icon(item.icon ?? typeGlyph)),
      h('div', { class: 'item-description grow' }, h('span', { class: 'item-name', text: name }),
        detail ? h('span', { class: 'item-detail muted', text: detail }) : null),
      src.can && src.setWorn && isWearable(info) ? h('button', { type: 'button', class: 'btn small wear-btn', text: gear ? 'Ablegen' : 'Anlegen',
        on: { click: () => src.setWorn!(item.key, !gear) } }) : null,
      src.can ? numberInput({ value: item.qty, min: 1, max: CONFIG.limits.qtyMax, label: `Anzahl ${name}`, cls: 'num small', onChange: (v) => src.setQty(item.key, v) }) : h('span', { text: `×${item.qty}` }),
      src.can ? confirmButton('×', 'Entfernen?', () => src.remove(item.key), 'btn small danger') : null));
  }
  return src.items.length ? rows : h('p', { class: 'empty', text: 'Leer.' });
}

/** Ein Geldbetrag mit Namen: änderbar für alle, die den Charakter oder die Gruppe bearbeiten dürfen. */
function goldChip(label: string, value: number, can: boolean, onChange: (v: string) => void, cls = ''): Node {
  return h('label', { class: `gold-chip ${cls}`.trim() }, h('span', { class: 'gold-name', text: label }),
    can ? numberInput({ value, min: 0, max: CONFIG.limits.goldMax, label: `Gold ${label}`, cls: 'num bare gold-num', onChange })
      : h('strong', { class: 'gold-num', text: String(value) }));
}

/** Gruppeninventar: nur das Gold der Gruppe, in einer Linie mit dem Umschalter. */
function goldBar(ctx: Ctx): Node {
  const { store } = ctx;
  return h('div', { class: 'gold-bar', role: 'group', 'aria-label': 'Gold der Gruppe' }, icon('muenze'),
    goldChip('Gruppe', store.group.gold, store.canEditGroup, (v) => { void store.setGroupGold(v); }, 'group'));
}

function addRow(src: Source): Node | null {
  if (!src.can || src.items.length >= src.max) return null;
  const name = h('input', { type: 'text', class: 'text grow', placeholder: 'Neuer Gegenstand', maxlength: CONFIG.limits.itemNameLength, 'aria-label': 'Neuer Gegenstand' });
  const qty = h('input', { type: 'number', class: 'num small', min: 1, max: CONFIG.limits.qtyMax, step: 1, value: '1', 'aria-label': 'Anzahl' });
  let chosen: string | undefined;
  const pick = h('span', { class: 'icon-pick-slot' });
  const draw = () => pick.replaceChildren(iconPicker(chosen, 'bag', 'Icon für den neuen Gegenstand wählen', (id) => { chosen = id; draw(); name.focus(); }));
  draw();
  const add = () => { if (name.value.trim()) src.add(name.value, qty.value, chosen); };
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  return h('div', { class: 'row add-row' }, pick, name, qty, h('button', { type: 'button', class: 'btn', text: '+', 'aria-label': 'Hinzufügen', on: { click: add } }));
}

export function inventoryView(ctx: Ctx): Node {
  const { store, ui } = ctx;
  const group = ui.scope === 'group';
  if (!group || (!store.isGM && !store.owned)) {
    const empty = noCharacterView(ctx);
    if (empty) return empty;
  }
  const src = source(ctx);
  const seg = segmented('Inventar', [{ value: 'own' as const, text: 'Eigenes' }, { value: 'group' as const, text: 'Gruppe' }], ui.scope, (v) => { ui.scope = v; ctx.render(); });
  const equipped: Item[] = [], pack: Item[] = [];
  for (const item of src.items) {
    const info = store.itemInfo(item.key);
    if (isAbility(info)) continue; // Fähigkeiten stehen nur unter Kampf
    (!group && isWorn(item, info) ? equipped : pack).push(item);
  }
  const count = pack.reduce((sum, item) => sum + item.qty, 0);
  return h('div', { class: 'page inv' },
    h('div', { class: 'inv-top' }, seg, group ? goldBar(ctx) : null),
    group ? null : h('div', { class: 'compact-only' },
      segmented('Ansicht', [{ value: 'gear', text: 'Ausrüstung' }, { value: 'pack', text: 'Inventar' }],
        ui.pack ? 'pack' : 'gear', v => { ui.pack = v === 'pack'; ctx.render(); })),
    h('div', { class: group ? 'inventory-group' : 'inventory-layout', 'data-pack': String(!!ui.pack) },
      group ? groupImage() : equipment(ctx, { ...src, items: equipped }),
      h('section', { class: 'inventory-content' },
        group ? null : h('div', { class: 'gold-bar own', role: 'group', 'aria-label': 'Gold' }, icon('muenze'),
          goldChip('Gold', store.current!.gold, src.can, (v) => { void store.setGold(store.current!.id, v); }, 'group'),
          goldChip('Gruppe', store.group.gold, false, () => {})),
        h('h2', { class: 'inventory-summary' }, group ? 'Gruppeninventar' : 'Inventar', h('span', { text: String(count) })),
        itemList(ctx, { ...src, items: pack }), addRow(src))));
}
