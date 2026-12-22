import { CONFIG, difficultyByKey } from '../config';
import { damageText, OUTCOME_LABEL } from '../dice';
import type { Store } from '../store';
import type { Character, ImportResult, LogEntry } from '../validate';
import { h } from './dom';

export type Tab = 'map' | 'combat' | 'roll' | 'inv' | 'gm';

export interface UiState {
  tab: Tab;
  edit: boolean;
  scope: 'own' | 'group';
  gear?: string;
  panel?: Character['skills'][number]['cat'];
  pack?: boolean;
  history?: boolean;
  management?: boolean;
  pendingImport: null | { res: ImportResult; conflicts: string[] };
}

export interface Ctx {
  store: Store;
  ui: UiState;
  render: () => void;
  /** Breites Layout (>= 700 px) */
  wide: boolean;
}

export const sign = (n: number) => (n >= 0 ? `+${n}` : String(n));
export const fmtTime = (ts: number) => new Date(ts).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });

export function checkLine(store: Store): string {
  const d = difficultyByKey(store.check.difficulty);
  return `${d?.label ?? '?'} · ≥ ${d?.target ?? '?'}${store.check.bonus ? ' · ' + sign(store.check.bonus) : ''}`;
}

export function calcText(e: LogEntry): string {
  if (e.under) return `${e.natural} − ${e.value}${e.bonus ? ' ' + sign(-e.bonus) : ''}`;
  return `${e.natural} + ${e.value}${e.modifier ? ' ' + sign(e.modifier) : ''}${e.bonus ? ` ${sign(e.bonus)}` : ''}`;
}

export function numberInput(opts: { value: number; min: number; max: number; label: string; cls?: string; onChange: (v: string) => void }): HTMLInputElement {
  const input = h('input', {
    type: 'number', class: opts.cls ?? 'num', inputmode: 'numeric', min: opts.min, max: opts.max, step: 1,
    value: String(opts.value), 'aria-label': opts.label,
  });
  input.addEventListener('change', () => opts.onChange(input.value));
  return input;
}

export function segmented<T extends string | number>(label: string, options: { value: T; text: string }[], current: T, onPick: (v: T) => void): Node {
  const g = h('div', { class: 'seg', role: 'group', 'aria-label': label });
  for (const o of options) {
    g.append(h('button', { type: 'button', class: 'seg-btn', text: o.text, 'aria-pressed': String(o.value === current), on: { click: () => onPick(o.value) } }));
  }
  return g;
}

/** Auswahl des Charakters für den GM. */
export function charSwitcher(store: Store): Node | null {
  if (!store.isGM || store.chars.size < 2 || !store.current) return null;
  const sel = h('select', { class: 'select', 'aria-label': 'Charakter' });
  for (const ch of store.sortedChars()) sel.append(h('option', { value: ch.id, text: ch.name, selected: ch.id === store.current.id }));
  sel.addEventListener('change', () => store.setView(sel.value));
  return sel;
}

/** Ein Spieler ohne Charakter sieht nur die Auswahl. */
export function pickerView(store: Store): Node {
  const wrap = h('div', { class: 'page narrow-page' }, h('h1', { text: 'Charakter wählen' }));
  const free = store.unclaimed();
  if (free.length === 0) wrap.append(h('p', { class: 'empty', text: 'Kein freier Charakter. Frag deinen Spielleiter.' }));
  const list = h('ul', { class: 'plain' });
  for (const c of free) {
    list.append(h('li', {}, h('button', {
      type: 'button', class: 'btn wide',
      on: { click: () => { void store.claim(c.id); } },
    }, h('span', { text: c.name }), c.player ? h('span', { class: 'muted', text: c.player }) : null)));
  }
  wrap.append(list);
  return wrap;
}

export function noCharacterView(ctx: Ctx): Node | null {
  if (ctx.store.current) return null;
  if (ctx.store.isGM) return h('div', { class: 'page narrow-page' }, h('p', { class: 'empty', text: 'Noch kein Charakter. Lege einen unter SL an.' }));
  return pickerView(ctx.store);
}

/** Letzter eigener Wurf: große Summe, Rechnung, Ergebnis, ggf. Geistesblitz. */
export function resultCard(ctx: Ctx, c: Character): Node | null {
  const { store } = ctx;
  const l = store.last;
  if (!l || l.charId !== c.id) return null;
  const e = l.entry;
  const card = h('section', { class: `result ${e.outcome}`, role: 'status', 'aria-label': 'Letzter Wurf' },
    h('div', { class: 'result-top' },
      h('span', { class: 'result-skill', text: e.skill }),
      h('span', { class: 'badge', text: OUTCOME_LABEL[e.outcome] })),
    h('div', { class: 'result-calc' },
      h('span', { class: 'result-total', text: String(e.total) }),
      h('span', { class: 'result-sub', text: store.gmOpen ? `${calcText(e)} gegen ${e.target}` : calcText(e) })));
  const extra: Node[] = [];
  if (e.reroll) extra.push(h('span', { class: 'tag', text: 'Geistesblitz' }));
  if (e.attack) extra.push(h('strong', { text: damageText(e) }));
  if (extra.length) card.append(h('div', { class: 'result-extra' }, ...extra));
  if (store.canRerollLast) {
    card.append(h('button', { type: 'button', class: 'btn primary wide-btn', text: 'Geistesblitz · neu würfeln', on: { click: () => { void store.reroll(); } } }));
  }
  return card;
}

export function recentList(store: Store): Node | null {
  const entries = [...store.log].reverse().slice(0, CONFIG.recentRolls);
  if (entries.length === 0) return null;
  const ul = h('ul', { class: 'plain log' });
  for (const e of entries) {
    ul.append(h('li', { class: `logrow ${e.outcome}` },
      h('div', { class: 'log-main' },
        h('span', { class: 'log-title' }, h('span', { text: `${e.char} · ${e.skill}` }), e.reroll ? h('span', { class: 'tag', text: 'Geistesblitz' }) : null),
        h('span', { class: 'log-sub', text: `${calcText(e)} gegen ${e.target}${e.attack ? ' · ' + damageText(e) : ''} · ${fmtTime(e.ts)}` })),
      h('div', { class: 'log-res' },
        h('span', { class: 'log-total', text: String(e.total) }),
        h('span', { class: 'log-word', text: OUTCOME_LABEL[e.outcome] }))));
  }
  return h('section', { class: 'recent' }, h('h2', { text: 'Letzte Würfe' }), ul);
}
