import { CONFIG, difficultyByKey } from '../config';
import { isNearLimit, parseImport, type ImportResult } from '../validate';
import { recentList, segmented, sign, type Ctx } from './common';
import { confirmButton, h } from './dom';
import { LOCK_MIN_LENGTH } from '../lock';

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
  const { difficulty, bonus } = store.check;
  const target = difficultyByKey(difficulty)?.target ?? 100;
  const slider = h('input', { type: 'range', min: 0, max: 150, step: 1,
    value: String(target), 'aria-label': 'Schwierigkeit' });
  slider.addEventListener('change', () => void store.setCheck({ difficulty: 'target-' + slider.value }));
  const custom = h('input', { type: 'number', class: 'num', min: -150, max: 150, step: 1,
    value: String(bonus), 'aria-label': 'Eigener Malus oder Bonus' });
  custom.addEventListener('change', () => void store.setCheck({ bonus: Number(custom.value) }));
  custom.addEventListener('keydown', e => { if (e.key === 'Enter') custom.blur(); });
  return h('section', { class: 'probe' },
    h('h1', { text: 'Probe' }),
    h('h2', { text: 'Schwierigkeit' }), slider,
    h('div', { class: 'scale muted' }, 'Leicht', h('span', { text: 'Schwer' })),
    h('h2', { text: 'Malus / Bonus' }),
    segmented('Malus oder Bonus', CONFIG.bonuses.map(b => ({ value: b as number, text: sign(b) })),
      bonus, v => void store.setCheck({ bonus: v === bonus ? 0 : v })),
    h('div', { class: 'row' }, h('label', { class: 'grow' }, 'Eigener Wert ', custom),
      h('button', { class: 'btn small', text: 'Zurücksetzen', on: { click: () => void store.setCheck({ bonus: 0 }) } })),
    h('p', { class: 'muted', text: 'Der Modifikator gilt für den nächsten Wurf.' }),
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

/** Gesperrter SL-Bereich: nur die Passwortabfrage. */
function lockView(ctx: Ctx): Node {
  const input = h('input', { type: 'password', class: 'text grow', autocomplete: 'off', 'aria-label': 'Passwort für den SL-Bereich', placeholder: 'Passwort' });
  const hint = h('p', { class: 'muted', role: 'status' });
  const form = h('form', { class: 'row' }, input, h('button', { type: 'submit', class: 'btn primary', text: 'Öffnen' }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    void ctx.store.unlockGm(input.value).then((ok) => { if (!ok) { hint.textContent = 'Falsches Passwort.'; input.select(); } });
  });
  return h('div', { class: 'page narrow-page gm-lock' }, h('h1', { text: 'SL-Bereich' }),
    h('p', { class: 'muted', text: 'Dieser Bereich ist mit einem Passwort geschützt.' }), form, hint);
}

function password(ctx: Ctx): Node {
  const { store } = ctx;
  const input = h('input', { type: 'password', class: 'text grow', autocomplete: 'new-password', minlength: LOCK_MIN_LENGTH,
    'aria-label': 'Neues Passwort', placeholder: store.gmLock ? 'Neues Passwort' : 'Passwort festlegen' });
  const form = h('form', { class: 'row' }, input, h('button', { type: 'submit', class: 'btn', text: store.gmLock ? 'Ändern' : 'Festlegen' }));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!input.value) return;
    void store.setGmPassword(input.value).then((ok) => { if (ok) { store.say('Passwort für den SL-Bereich gespeichert.', 'SUCCESS'); ctx.render(); } });
  });
  return h('section', {}, h('h2', { text: 'Passwort für den SL-Bereich' }),
    h('p', { class: 'muted', text: !store.gmLock
      ? 'Noch kein Passwort. Jeder mit SL-Rolle in Owlbear kann den Bereich öffnen.'
      : store.gmLockCustom
        ? 'Der SL-Bereich ist mit einem eigenen Passwort für diesen Raum geschützt.'
        : 'Der SL-Bereich ist mit dem Standardpasswort geschützt. Ein eigenes Passwort gilt nur für diesen Raum.' }),
    form,
    store.gmLock ? h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn small', text: 'Jetzt sperren', on: { click: () => store.lockGm() } }),
      store.gmLockCustom ? confirmButton('Eigenes Passwort entfernen', 'Wirklich entfernen?', () => { void store.setGmPassword('').then(() => ctx.render()); }, 'btn small danger') : null) : null);
}

export function gmView(ctx: Ctx): Node {
  if (!ctx.store.gmOpen) return lockView(ctx);
  const toggle = h('button', { class: 'link', text: ctx.ui.management ? 'Zurück zur Probe' : 'Verwaltung',
    on: { click: () => { ctx.ui.management = !ctx.ui.management; ctx.render(); } } });
  if (ctx.ui.management) return h('div', { class: 'page' }, toggle, password(ctx), characters(ctx), importSection(ctx), storage(ctx));
  const recent = recentList(ctx.store);
  const history = recent && h('button', { class: 'compact-only link', text: ctx.ui.history ? 'Zur Probe' : 'Wurfprotokoll',
    on: { click: () => { ctx.ui.history = !ctx.ui.history; ctx.render(); } } });
  return h('div', { class: 'page gm', 'data-history': String(!!recent && !!ctx.ui.history) },
    h('div', {}, probe(ctx), toggle, history), recent);
}
