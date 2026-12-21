import { CONFIG } from '../config';
import { isNearLimit, parseImport, type ImportResult } from '../validate';
import { recentList, segmented, type Ctx } from './common';
import { confirmButton, h } from './dom';

const MAX_IMPORT_BYTES = 1_000_000;

async function fetchRepo(): Promise<string> {
  const r = await fetch(`${import.meta.env.BASE_URL}data/characters.json`, { cache: 'no-store' });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

async function handleImport(ctx: Ctx, load: () => Promise<string>) {
  const { store, ui } = ctx;
  try {
    const res = parseImport(JSON.parse(await load()));
    if (res.characters.length === 0) { store.say('Keine gültigen Charaktere gefunden.', 'ERROR'); return; }
    const conflicts = store.importConflicts(res);
    if (conflicts.length > 0) { ui.pendingImport = { res, conflicts }; ctx.render(); return; }
    await runImport(ctx, res);
  } catch (e) {
    store.say(`Import fehlgeschlagen${e instanceof Error ? `: ${e.message}` : ''}`, 'ERROR');
  }
}

async function runImport(ctx: Ctx, res: ImportResult) {
  const ok = await ctx.store.importChars(res);
  if (ok) ctx.store.say(`${res.characters.length} Charakter${res.characters.length === 1 ? '' : 'e'} importiert.`, 'SUCCESS');
  ctx.render();
}

function probe(ctx: Ctx): Node {
  const { store } = ctx;
  return h('section', {},
    h('h2', { text: 'Probe' }),
    segmented('Schwierigkeit', CONFIG.difficulties.map((d) => ({ value: d.key as string, text: d.label })), store.check.difficulty, (v) => { void store.setCheck({ difficulty: v }); }),
    segmented('Bonus', CONFIG.bonuses.map((b) => ({ value: b as number, text: `+${b}` })), store.check.bonus, (v) => { void store.setCheck({ bonus: v }); }),
    h('div', { class: 'row' }, h('button', {
      type: 'button', class: 'btn', text: 'Neuer Abend',
      on: { click: () => { void store.newEvening().then((ok) => { if (ok) store.say('Neuer Abend: Geistesblitzpunkte aufgefüllt.', 'SUCCESS'); }); } },
    })));
}

function characters(ctx: Ctx): Node {
  const { store, ui } = ctx;
  const sec = h('section', {}, h('h2', { text: 'Charaktere' }));
  const ul = h('ul', { class: 'plain chars' });
  const members = [{ id: store.pid, name: store.pname }, ...store.party.filter((p) => p.id !== store.pid)];
  for (const c of store.sortedChars()) {
    const sel = h('select', { class: 'select small', 'aria-label': `Besitzer für ${c.name} zuweisen` },
      h('option', { value: '', text: 'Zuweisen' }),
      ...members.map((m) => h('option', { value: m.id, text: m.name || m.id })));
    sel.addEventListener('change', () => {
      const m = members.find((x) => x.id === sel.value);
      if (m) void store.setOwner(c.id, m.id, m.name);
    });
    const ownerText = c.owner ? `Spieler: ${c.ownerName || 'vergeben'}` : 'Frei';
    ul.append(h('li', { class: 'charrow' },
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'link grow', text: c.name, on: { click: () => { store.setView(c.id); ui.tab = 'roll'; ctx.render(); } } }),
        confirmButton('Löschen', 'Sicher?', () => { void store.deleteChar(c.id); })),
      h('div', { class: 'row sub' },
        h('span', { class: 'muted grow', text: ownerText }),
        c.owner ? h('button', { type: 'button', class: 'btn small', text: 'Lösen', on: { click: () => { void store.setOwner(c.id, '', ''); } } }) : null,
        sel)));
  }
  sec.append(ul);

  const nn = h('input', { type: 'text', class: 'text grow', placeholder: 'Neuer Charakter', maxlength: CONFIG.limits.nameLength, 'aria-label': 'Name des neuen Charakters' });
  const create = () => { if (nn.value.trim()) void store.createChar(nn.value).then((ok) => { if (ok) { ui.tab = 'roll'; ui.edit = true; ctx.render(); } }); };
  nn.addEventListener('keydown', (e) => { if (e.key === 'Enter') create(); });
  sec.append(h('div', { class: 'row' }, nn, h('button', { type: 'button', class: 'btn', text: 'Anlegen', on: { click: create } })));
  return sec;
}

function importSection(ctx: Ctx): Node {
  const { store, ui } = ctx;
  const sec = h('section', {}, h('h2', { text: 'Import' }));
  const file = h('input', { type: 'file', accept: 'application/json,.json', hidden: true, 'aria-label': 'JSON-Datei wählen' });
  file.addEventListener('change', async () => {
    const f = file.files?.[0];
    file.value = '';
    if (!f) return;
    if (f.size > MAX_IMPORT_BYTES) { store.say('Datei zu groß.', 'ERROR'); return; }
    await handleImport(ctx, () => f.text());
  });
  sec.append(h('div', { class: 'row' },
    h('button', { type: 'button', class: 'btn grow', text: 'Aus Repo laden', on: { click: () => { void handleImport(ctx, fetchRepo); } } }),
    h('button', { type: 'button', class: 'btn grow', text: 'Datei wählen', on: { click: () => file.click() } }),
    file));

  if (ui.pendingImport) {
    const p = ui.pendingImport;
    sec.append(h('div', { class: 'confirm', role: 'alertdialog', 'aria-label': 'Import bestätigen' },
      h('p', { text: `Überschreiben? ${p.conflicts.join(', ')}` }),
      h('div', { class: 'row' },
        h('button', { type: 'button', class: 'btn danger', text: 'Überschreiben', on: { click: () => { ui.pendingImport = null; void runImport(ctx, p.res); } } }),
        h('button', { type: 'button', class: 'btn', text: 'Abbrechen', on: { click: () => { ui.pendingImport = null; ctx.render(); } } }))));
  }
  return sec;
}

function storage(ctx: Ctx): Node {
  const { store } = ctx;
  const pct = Math.round(store.ratio * 100);
  const bar = h('div', { class: `meter${isNearLimit(store.size) ? ' warn' : ''}`, role: 'progressbar', 'aria-label': 'Speicher', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': pct },
    h('div', { class: 'meter-fill', style: `width:${Math.min(100, store.ratio * 100)}%` }));
  return h('div', { class: 'storage' }, h('span', { class: 'muted', text: 'Speicher' }), bar, h('span', { class: 'muted', text: `${pct} %` }));
}

export function gmView(ctx: Ctx): Node {
  const left = h('div', { class: 'main-col' }, probe(ctx), recentList(ctx.store), importSection(ctx), storage(ctx));
  const right = h('div', { class: 'side-col wide-side' }, characters(ctx));
  return h('div', { class: ctx.wide ? 'page two-col gm' : 'page' }, left, right);
}
