import type { Store } from '../store';
import { isNearLimit } from '../validate';
import type { Ctx, Tab, UiState } from './common';
import { h } from './dom';
import { gmView } from './gm';
import { icon } from './icons';
import { inventoryView } from './inventory';
import { rollView } from './roll';

export function mountApp(root: HTMLElement, store: Store) {
  const ui: UiState = { tab: 'roll', edit: false, scope: 'own', pendingImport: null };
  const mq = window.matchMedia('(min-width: 700px)');
  let pending = false;
  let previousView = '';
  // Keep the map mounted so zoom and the open system survive rolls and tab changes.
  const map = h('iframe', { class: 'star-map', title: 'Sternenkarte · Proxus', hidden: true });
  const shell = h('div', { class: 'content' });
  root.append(shell, map);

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
    const scroll = root.querySelector('main')?.scrollTop ?? 0;
    if (!store.isGM && ui.tab === 'gm') ui.tab = 'roll';

    const tabs: [Tab, string, 'dice' | 'target' | 'star' | 'bag' | 'gm'][] = [['roll', 'Würfeln', 'dice'], ['combat', 'Kampf', 'target'], ['inv', 'Inventar', 'bag'], ['map', 'Sternenkarte', 'star']];
    if (store.isGM) tabs.push(['gm', 'SL', 'gm']);

    const nav = h('nav', { class: 'rail', 'aria-label': 'Bereiche' });
    for (const [id, label, ic] of tabs) {
      nav.append(h('button', {
        type: 'button', class: 'rail-btn',
        'aria-current': ui.tab === id ? 'page' : false,
        on: { click: () => { ui.tab = id; ui.panel = undefined; ui.edit = false; if (id === 'gm') void store.refreshParty(); render(); } },
      }, icon(ic), h('span', { text: label })));
    }

    root.querySelector('.rail')?.remove();
    root.prepend(nav);
    const showingMap = ui.tab === 'map';
    map.hidden = !showingMap;
    shell.hidden = showingMap;
    if (showingMap) {
      previousView = 'map';
      if (!map.hasAttribute('src')) map.src = import.meta.env.BASE_URL + 'sternenkarte.html';
      shell.replaceChildren();
      return;
    }
    const view = ui.tab === 'roll' || ui.tab === 'combat' ? rollView(ctx) : ui.tab === 'inv' ? inventoryView(ctx) : gmView(ctx);
    const signature = [ui.tab, ui.panel, ui.edit, store.current?.id].join('/');
    shell.classList.toggle('entering', signature !== previousView);
    previousView = signature;
    const content = document.createDocumentFragment();
    if (isNearLimit(store.size)) {
      content.append(h('div', { class: 'banner', role: 'alert', text: `Speicher zu ${Math.round(store.ratio * 100)} % voll.` }));
    }
    content.append(h('main', {}, view));
    if (store.backend.kind === 'local') content.append(h('footer', { class: 'testmode', text: 'Testmodus (außerhalb von Owlbear)' }));
    shell.replaceChildren(content);
    const main = root.querySelector('main');
    if (main) main.scrollTop = scroll;
  }

  render();
}
