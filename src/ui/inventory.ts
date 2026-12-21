import { CONFIG } from '../config';
import type { Item } from '../validate';
import { charSwitcher, noCharacterView, numberInput, segmented, type Ctx } from './common';
import { confirmButton, h } from './dom';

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
  for (const item of src.items) {
    const name = ctx.store.itemInfo(item.key)?.name ?? item.key;
    rows.append(h('li', { class: 'simple-item' },
      h('span', { class: 'grow', text: name }),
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
  const seg = segmented('Inventar', [{ value: 'own' as const, text: 'Eigenes' }, { value: 'group' as const, text: 'Gruppe' }], ui.scope, (v) => { ui.scope = v; ui.manageInventory = false; ctx.render(); });
  const top = h('div', { class: 'inv-top' }, seg, !group ? charSwitcher(store) : null);
  const summary = h('div', { class: 'inventory-summary' },
    h('strong', { text: String(src.items.reduce((sum, item) => sum + item.qty, 0)) }),
    h('span', { class: 'muted', text: group ? 'Gegenstände · geteilt im Raum' : 'Gegenstände' }),
    !group ? h('button', { type: 'button', class: 'link', 'aria-expanded': String(ui.manageInventory), text: ui.manageInventory ? 'Schließen' : 'Verwalten', on: { click: () => { ui.manageInventory = !ui.manageInventory; ctx.render(); } } }) : null);
  return h('div', { class: 'page inv' }, top, summary,
    group || ui.manageInventory ? itemList(ctx, src) : null,
    group || ui.manageInventory ? addRow(src) : null);
}
