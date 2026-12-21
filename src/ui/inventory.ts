import { CONFIG } from '../config';
import type { Character, Item } from '../validate';
import { heroIdentity } from '../catalog';
import { byName } from '../store';
import { charSwitcher, noCharacterView, numberInput, segmented, type Ctx } from './common';
import { confirmButton, h } from './dom';

const BASE = import.meta.env.BASE_URL;
let cachedPortrait: { key: string; image: HTMLImageElement } | undefined;

function portraitImage(ctx: Ctx, c: Character): HTMLImageElement | null {
  const portrait = ctx.store.portraitOf(c);
  const hero = heroIdentity({ ...c, portrait });
  const files = hero ? [`${hero}-loop.gif`, `${hero}-full.jpg`, portrait] : [portrait];
  const sources = [...new Set(files)].filter(Boolean);
  if (!sources.length) return null;
  const key = `${c.id}:${sources.join(',')}`;
  if (cachedPortrait?.key === key) {
    cachedPortrait.image.alt = `Porträt von ${c.name}`;
    return cachedPortrait.image;
  }
  const url = (file: string) => `${BASE}portraits/${file}?v=2.3.0`;
  const image = h('img', { class: 'hero-img', src: url(sources[0]), alt: `Porträt von ${c.name}` });
  let next = 1;
  image.addEventListener('error', () => {
    if (next < sources.length) image.src = url(sources[next++]);
    else image.hidden = true;
  });
  cachedPortrait = { key, image };
  return image;
}

function profile(ctx: Ctx, c: Character): Node {
  const img = portraitImage(ctx, c);
  return h('aside', { class: 'sheet-profile inventory-profile' },
    img ? h('figure', { class: 'sheet-portrait' }, img) : null,
    h('div', { class: 'who-wrap' }, h('h1', { class: 'name', text: c.name }),
      h('div', { class: 'sub muted', text: ctx.store.subtitleOf(c) }), charSwitcher(ctx.store)));
}

interface Source {
  items: Item[];
  can: boolean;
  max: number;
  setQty(key: string, value: unknown): void;
  remove(key: string): void;
  add(name: string, qty: unknown): void;
}

function source(ctx: Ctx): Source {
  const { store } = ctx;
  if (ctx.ui.scope === 'group') {
    return {
      items: store.group.items, can: store.canEditGroup, max: CONFIG.limits.maxGroupItems,
      setQty: (key, value) => { void store.setGroupItemQty(key, value); },
      remove: (key) => { void store.removeGroupItem(key); },
      add: (name, qty) => { void store.addGroupItem(name, qty); },
    };
  }
  const c = store.current!;
  return {
    items: c.items, can: store.canEdit(c.id), max: CONFIG.limits.maxItems,
    setQty: (key, value) => { void store.setItemQty(c.id, key, value); },
    remove: (key) => { void store.removeItem(c.id, key); },
    add: (name, qty) => { void store.addItem(c.id, name, qty); },
  };
}

function itemList(ctx: Ctx, src: Source): Node {
  const rows = h('ul', { class: 'rows simple-items' });
  const items = src.items.map((item) => ({ item, info: ctx.store.itemInfo(item.key) }))
    .sort((a, b) => byName(a.info?.type ?? '', b.info?.type ?? '') || byName(a.info?.name ?? a.item.key, b.info?.name ?? b.item.key));
  for (const { item, info } of items) {
    const name = info?.name ?? item.key;
    const detail = [info?.type, info?.effect].filter(Boolean).join(' · ');
    rows.append(h('li', { class: 'simple-item', title: info?.desc || undefined },
      h('div', { class: 'item-description grow' }, h('span', { class: 'item-name', text: name }),
        detail ? h('span', { class: 'item-detail muted', text: detail }) : null),
      src.can ? numberInput({ value: item.qty, min: 1, max: CONFIG.limits.qtyMax, label: `Anzahl ${name}`, cls: 'num small', onChange: (v) => src.setQty(item.key, v) }) : h('span', { text: `×${item.qty}` }),
      src.can ? confirmButton('×', 'Entfernen?', () => src.remove(item.key), 'btn small danger') : null));
  }
  return src.items.length ? rows : h('p', { class: 'empty', text: 'Leer.' });
}

function addRow(src: Source): Node | null {
  if (!src.can || src.items.length >= src.max) return null;
  const name = h('input', { type: 'text', class: 'text grow', placeholder: 'Neuer Gegenstand', maxlength: CONFIG.limits.itemNameLength, 'aria-label': 'Neuer Gegenstand' });
  const qty = h('input', { type: 'number', class: 'num small', min: 1, max: CONFIG.limits.qtyMax, step: 1, value: '1', 'aria-label': 'Anzahl' });
  const add = () => { if (name.value.trim()) src.add(name.value, qty.value); };
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  return h('div', { class: 'row add-row' }, name, qty, h('button', { type: 'button', class: 'btn', text: 'Hinzufügen', on: { click: add } }));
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
  const summary = h('div', { class: 'inventory-summary' },
    h('strong', { text: String(src.items.reduce((sum, item) => sum + item.qty, 0)) }),
    h('span', { class: 'muted', text: group ? 'Gegenstände · geteilt im Raum' : 'Gegenstände' }));
  return h('div', { class: 'page inv' }, h('div', { class: 'inv-top' }, seg),
    h('div', { class: group ? 'inventory-group' : 'inventory-layout' },
      group ? null : profile(ctx, store.current!),
      h('section', { class: 'inventory-content' }, summary, itemList(ctx, src), addRow(src))));
}
