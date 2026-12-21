import type { ThemeInfo } from '../backend';
import type { Store } from '../store';
import { isNearLimit } from '../validate';
import type { Ctx, Tab, UiState } from './common';
import { h } from './dom';
import { gmView } from './gm';
import { icon } from './icons';
import { inventoryView } from './inventory';
import { rollView } from './roll';

export function applyTheme(t: ThemeInfo) {
  const s = document.documentElement.style;
  document.documentElement.dataset.mode = t.mode === 'DARK' ? 'dark' : 'light';
  s.setProperty('--bg', t.background);
  s.setProperty('--paper', t.paper);
  s.setProperty('--text', t.text);
  s.setProperty('--text2', t.textSecondary);
  s.setProperty('--primary', t.primary);
  s.setProperty('--on-primary', t.primaryContrast);
}

export function mountApp(root: HTMLElement, store: Store) {
  const ui: UiState = { tab: 'roll', edit: false, talent: null, scope: 'own', manageInventory: false, pendingImport: null };
  const mq = window.matchMedia('(min-width: 700px)');
  let pending = false;
  let viewedCharacter: string | undefined;

  // ---------- Rendern (während Eingaben nicht stören) ----------
  const active = () => {
    const a = document.activeElement;
    return !!a && root.contains(a) && (a.tagName === 'INPUT' || a.tagName === 'SELECT');
  };
  const schedule = () => { if (active()) pending = true; else render(); };
  root.addEventListener('focusout', () => {
    if (pending) setTimeout(() => { if (!active()) { pending = false; render(); } }, 0);
  });
  // Nach einer Änderung Fokus lösen, damit das Neuzeichnen nicht aufgeschoben wird
  root.addEventListener('change', (e) => (e.target as HTMLElement).blur?.());
  store.subscribe(schedule);
  mq.addEventListener('change', () => render());

  const ctx: Ctx = { store, ui, render: () => render(), get wide() { return mq.matches; } };

  function render() {
    pending = false;
    if (viewedCharacter !== store.current?.id) {
      viewedCharacter = store.current?.id;
      ui.talent = null;
    }
    const scroll = root.querySelector('main')?.scrollTop ?? 0;
    if (!store.isGM && ui.tab === 'gm') ui.tab = 'roll';

    const tabs: [Tab, string, 'dice' | 'bag' | 'gm'][] = [['roll', 'Würfeln', 'dice'], ['inv', 'Inventar', 'bag']];
    if (store.isGM) tabs.push(['gm', 'SL', 'gm']);

    const nav = h('nav', { class: 'rail', 'aria-label': 'Bereiche' });
    for (const [id, label, ic] of tabs) {
      nav.append(h('button', {
        type: 'button', class: 'rail-btn',
        'aria-current': ui.tab === id ? 'page' : false,
        on: { click: () => { ui.tab = id; ui.manageInventory = false; if (id === 'gm') void store.refreshParty(); render(); } },
      }, icon(ic), h('span', { text: label })));
    }

    const view = ui.tab === 'roll' ? rollView(ctx) : ui.tab === 'inv' ? inventoryView(ctx) : gmView(ctx);
    const content = h('div', { class: 'content' });
    if (isNearLimit(store.size)) {
      content.append(h('div', { class: 'banner', role: 'alert', text: `Speicher zu ${Math.round(store.ratio * 100)} % voll.` }));
    }
    content.append(h('main', {}, view));
    if (store.backend.kind === 'local') content.append(h('footer', { class: 'testmode', text: 'Testmodus (außerhalb von Owlbear)' }));
    root.replaceChildren(nav, content);
    const main = root.querySelector('main');
    if (main) main.scrollTop = scroll;
  }

  render();
}
