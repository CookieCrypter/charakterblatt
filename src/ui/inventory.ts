import { CONFIG } from '../config';
import { byName } from '../store';
import type { CatalogItem, Item } from '../validate';
import { charSwitcher, noCharacterView, numberInput, segmented, type Ctx } from './common';
import { confirmButton, h } from './dom';

const OTHER = 'Sonstiges';
const SLOT_LABEL: Record<string, string> = {
  kopf: 'Kopf', oberkoerper: 'Oberkörper', beine: 'Beine', haende: 'Hände', quickdraw: 'Schnellzugriff', inventar: 'Inventar',
};

/** Gemeinsame Sicht auf "Eigenes" und "Gruppe". */
interface Source {
  items: Item[];
  gold: number;
  goldLabel: string;
  can: boolean;
  max: number;
  setGold(v: unknown): void;
  setQty(index: number, v: unknown): void;
  remove(index: number): void;
  add(name: string, qty: unknown): void;
}

function source(ctx: Ctx): Source {
  const { store } = ctx;
  if (ctx.ui.scope === 'group') {
    return {
      items: store.group.items, gold: store.group.gold, goldLabel: 'Kasse', can: store.canEditGroup, max: CONFIG.limits.maxGroupItems,
      setGold: (v) => { void store.setGroupGold(v); },
      setQty: (i, v) => { void store.setGroupItemQty(i, v); },
      remove: (i) => { ctx.ui.open = null; void store.removeGroupItem(i); },
      add: (n, q) => { void store.addGroupItem(n, q); },
    };
  }
  const c = store.current!;
  return {
    items: c.items, gold: c.gold, goldLabel: 'Credits', can: store.canEdit(c.id), max: CONFIG.limits.maxItems,
    setGold: (v) => { void store.setGold(c.id, v); },
    setQty: (i, v) => { void store.setItemQty(c.id, i, v); },
    remove: (i) => { ctx.ui.open = null; void store.removeItem(c.id, i); },
    add: (n, q) => { void store.addItem(c.id, n, q); },
  };
}

function detail(ctx: Ctx, src: Source, index: number): Node | null {
  const it = src.items[index];
  if (!it) return null;
  const info: CatalogItem | null = ctx.store.itemInfo(it.key);
  const name = info?.name ?? it.key;
  const meta = [info?.type, info?.slot ? (SLOT_LABEL[info.slot] ?? info.slot) : ''].filter(Boolean).join(' · ');

  const box = h('section', { class: 'detail', 'aria-label': `Details: ${name}` }, h('h3', { text: name }));
  if (meta) box.append(h('p', { class: 'muted', text: meta }));
  if (info?.effect) box.append(h('p', { text: info.effect }));
  if (info?.desc) box.append(h('p', { class: 'desc', text: info.desc }));
  if (info && info.dice > 0) box.append(h('p', { class: 'muted', text: `Würfel ${info.dice}${info.damage ? ` · Schaden ${info.damage}` : ''}` }));

  if (src.can) {
    box.append(h('div', { class: 'row qty-row' },
      h('span', { class: 'muted grow', text: 'Anzahl' }),
      h('button', { type: 'button', class: 'step', text: '−', 'aria-label': 'Anzahl verringern', disabled: it.qty <= CONFIG.limits.qtyMin, on: { click: () => src.setQty(index, it.qty - 1) } }),
      numberInput({ value: it.qty, min: CONFIG.limits.qtyMin, max: CONFIG.limits.qtyMax, label: 'Anzahl', cls: 'num small', onChange: (v) => src.setQty(index, v) }),
      h('button', { type: 'button', class: 'step', text: '+', 'aria-label': 'Anzahl erhöhen', disabled: it.qty >= CONFIG.limits.qtyMax, on: { click: () => src.setQty(index, it.qty + 1) } })));
    box.append(h('div', { class: 'row end' }, confirmButton('Entfernen', 'Wirklich entfernen?', () => src.remove(index))));
  } else {
    box.append(h('p', { class: 'muted', text: `Anzahl: ${it.qty}` }));
  }
  return box;
}

function list(ctx: Ctx, src: Source, inlineDetail: boolean): Node {
  const { store, ui } = ctx;
  const groups = new Map<string, { index: number; item: Item; name: string; effect: string }[]>();
  src.items.forEach((item, index) => {
    const info = store.itemInfo(item.key);
    const type = info?.type || OTHER;
    const arr = groups.get(type) ?? [];
    arr.push({ index, item, name: info?.name ?? item.key, effect: info?.effect ?? '' });
    groups.set(type, arr);
  });
  const types = [...groups.keys()].sort((a, b) => (a === OTHER ? 1 : b === OTHER ? -1 : byName(a, b)));

  const wrap = h('div', { class: 'inv-list' });
  if (types.length === 0) wrap.append(h('p', { class: 'empty', text: 'Leer.' }));
  for (const type of types) {
    const ul = h('ul', { class: 'rows items' });
    for (const g of groups.get(type)!.sort((a, b) => byName(a.name, b.name))) {
      const open = ui.open === g.index;
      ul.append(h('li', { class: open ? 'open' : '' },
        h('button', {
          type: 'button', class: 'row-btn item-btn', 'aria-expanded': String(open),
          on: { click: () => { ui.open = open ? null : g.index; ctx.render(); } },
        },
          h('span', { class: 'item-main' },
            h('span', { class: 'rname', text: g.name }),
            g.effect ? h('span', { class: 'effect muted', text: g.effect }) : null),
          h('span', { class: 'rval muted', text: `×${g.item.qty}` })),
        open && inlineDetail ? detail(ctx, src, g.index) : null));
    }
    wrap.append(h('section', { class: 'itype' }, h('h2', { text: type }), ul));
  }
  return wrap;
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
  // Gruppeninventar braucht keinen eigenen Charakter (GM oder Spieler mit Charakter)
  if (ui.scope === 'own') {
    const empty = noCharacterView(ctx);
    if (empty) return empty;
  } else if (!store.isGM && !store.owned) {
    const empty = noCharacterView(ctx);
    if (empty) return empty;
  }
  const src = source(ctx);

  const seg = segmented('Inventar', [{ value: 'own' as const, text: 'Eigenes' }, { value: 'group' as const, text: 'Gruppe' }], ui.scope, (v) => { ui.scope = v; ui.open = null; ctx.render(); });
  const gold = h('label', { class: 'gold-row' },
    h('span', { class: 'muted', text: src.goldLabel }),
    src.can
      ? numberInput({ value: src.gold, min: 0, max: CONFIG.limits.goldMax, label: src.goldLabel, cls: 'num bare wide-num', onChange: (v) => src.setGold(v) })
      : h('span', { class: 'lp-num', text: String(src.gold) }));

  const top = h('div', { class: 'inv-top' }, seg, ui.scope === 'own' ? charSwitcher(store) : null);
  const body = [top, gold, list(ctx, src, !ctx.wide), addRow(src)];

  if (ctx.wide) {
    const d = ui.open !== null ? detail(ctx, src, ui.open) : null;
    return h('div', { class: 'page two-col' },
      h('div', { class: 'main-col' }, ...body),
      h('aside', { class: 'side-col' }, d));
  }
  return h('div', { class: 'page' }, ...body);
}
