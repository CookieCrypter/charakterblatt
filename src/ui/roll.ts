import { CONFIG } from '../config';
import { byName } from '../store';
import type { Cat, Character } from '../validate';
import { charSwitcher, checkLine, noCharacterView, numberInput, recentList, resultCard, type Ctx } from './common';
import { h } from './dom';
import { icon } from './icons';

const BASE = import.meta.env.BASE_URL;

function header(ctx: Ctx, c: Character): Node {
  const { store } = ctx;
  const portrait = store.portraitOf(c);
  const stem = portrait.replace(/\.(jpe?g|png|webp)$/i, '');
  const builtIn = ['aren', 'cosmo', 'elara', 'scoria'].includes(stem);
  const gif = builtIn ? `${stem}-loop.gif` : portrait;
  const full = builtIn ? `${stem}-full.jpg` : portrait;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const sources = [...new Set([reduced ? full : gif, full, portrait])].filter(Boolean);
  const first = sources.shift();
  const img = first ? h('img', { class: 'hero-img', src: `${BASE}portraits/${first}`, alt: `Porträt von ${c.name}` }) : null;
  img?.addEventListener('error', () => {
    const next = sources.shift();
    if (next) img.src = `${BASE}portraits/${next}`;
    else img.hidden = true;
  });

  const who = h('div', { class: 'who' },
    h('h1', { class: 'name', text: c.name }),
    h('div', { class: 'sub muted', text: store.subtitleOf(c) }));
  return h('header', { class: 'sheet-profile' },
    img ? h('figure', { class: 'sheet-portrait' }, img) : null,
    h('div', { class: 'who-wrap' }, who, charSwitcher(store)));
}

function pips(ctx: Ctx, c: Character, cat: Cat, can: boolean): Node {
  const t = c.talents[cat];
  const wrap = h('div', { class: 'pips', role: 'group', 'aria-label': `Geistesblitzpunkte: ${t.gbp} von ${t.gbpMax}` });
  for (let i = 0; i < t.gbpMax; i++) {
    const filled = i < t.gbp;
    if (can) {
      wrap.append(h('button', {
        type: 'button', class: `pip${filled ? ' on' : ''}`,
        'aria-label': filled ? 'Geistesblitzpunkt ausgeben' : 'Geistesblitzpunkt zurückholen',
        on: { click: () => { void ctx.store.adjustGbp(c.id, cat, filled ? -1 : 1); } },
      }));
    } else {
      wrap.append(h('span', { class: `pip${filled ? ' on' : ''}` }));
    }
  }
  return wrap;
}

function columns(ctx: Ctx, c: Character, can: boolean): Node {
  const { store, ui } = ctx;
  const editing = ui.edit && can;
  const wrap = h('div', { class: 'cols' });
  for (const t of CONFIG.talents) {
    const tal = c.talents[t.key];
    const valueEl = editing && store.isGM
      ? numberInput({ value: tal.value, min: CONFIG.skill.min, max: CONFIG.skill.max, label: `Begabung ${t.label} Wert`, cls: 'num tval-input', onChange: (v) => { void store.setTalentValue(c.id, t.key, v); } })
      : h('button', {
        type: 'button', class: 'tval', text: String(tal.value),
        'aria-label': `Begabung ${t.label} würfeln, Wert ${tal.value}`,
        disabled: !can,
        on: { click: () => { void store.rollTalent(c.id, t.key); } },
      });
    const rows = h('ul', { class: 'rows' });
    const skills = c.skills.filter((s) => s.cat === t.key).sort((a, b) => byName(a.name, b.name));
    for (const s of skills) {
      if (editing) {
        rows.append(h('li', { class: 'row-edit' },
          h('span', { class: 'rname', text: s.name }),
          numberInput({ value: s.value, min: CONFIG.skill.min, max: CONFIG.skill.max, label: `${s.name} Wert`, onChange: (v) => { void store.setSkillValue(c.id, s.name, v); } }),
          store.isGM ? h('button', { type: 'button', class: 'icon-btn', 'aria-label': `${s.name} entfernen`, text: '×', on: { click: () => { void store.removeSkill(c.id, s.name); } } }) : null));
      } else {
        rows.append(h('li', {},
          h('button', { type: 'button', class: 'row-btn', disabled: !can, on: { click: () => { void store.rollSkill(c.id, s.name); } } },
            h('span', { class: 'rname', text: s.name }),
            h('span', { class: 'rval', text: String(s.value) }), icon('dice'))));
      }
    }
    wrap.append(h('section', { class: 'col' },
      h('div', { class: 'col-head' },
        h('h2', { class: 'col-name', text: t.label }),
        valueEl,
        pips(ctx, c, t.key, can)),
      rows));
  }
  return wrap;
}

/** Nur GM im Bearbeiten-Modus: neue Fertigkeit anlegen. */
function addSkillRow(ctx: Ctx, c: Character): Node | null {
  if (!ctx.ui.edit || !ctx.store.isGM || c.skills.length >= CONFIG.limits.maxSkills) return null;
  const name = h('input', { type: 'text', class: 'text grow', placeholder: 'Neue Fertigkeit', maxlength: CONFIG.limits.skillNameLength, 'aria-label': 'Neue Fertigkeit' });
  const val = h('input', { type: 'number', class: 'num', min: CONFIG.skill.min, max: CONFIG.skill.max, step: 1, value: '30', 'aria-label': 'Startwert' });
  const cat = h('select', { class: 'select small', 'aria-label': 'Begabung' }, ...CONFIG.talents.map((t) => h('option', { value: t.key, text: t.label })));
  const add = () => { if (name.value.trim()) void ctx.store.addSkill(c.id, name.value, val.value, cat.value); };
  name.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
  return h('div', { class: 'row add-row' }, name, cat, val, h('button', { type: 'button', class: 'btn', text: 'Hinzufügen', on: { click: add } }));
}

function weapons(ctx: Ctx, c: Character, can: boolean): Node | null {
  const list = ctx.store.weapons(c);
  if (list.length === 0) return null;
  const rows = h('ul', { class: 'rows' });
  for (const w of list) {
    rows.append(h('li', {},
      h('button', { type: 'button', class: 'row-btn', disabled: !can, on: { click: () => { void ctx.store.rollWeapon(c.id, w.key); } } },
        h('span', { class: 'rname', text: w.label }),
        w.damage ? h('span', { class: 'muted rdmg', text: w.damage }) : null,
        h('span', { class: 'rval', text: String(w.dice) }), icon('dice'))));
  }
  return h('section', { class: 'weapons' }, h('h2', { text: 'Kampf & Aktionen' }), rows);
}

export function rollView(ctx: Ctx): Node {
  const empty = noCharacterView(ctx);
  if (empty) return empty;
  const { store, ui } = ctx;
  const c = store.current!;
  const can = store.canEdit(c.id);

  const head = header(ctx, c);
  const toolbar = h('div', { class: 'toolbar' },
    h('p', { class: 'checkline', text: checkLine(store) }),
    can ? h('button', { type: 'button', class: 'link', 'aria-pressed': String(ui.edit), text: ui.edit ? 'Fertig' : 'Bearbeiten', on: { click: () => { ui.edit = !ui.edit; ctx.render(); } } }) : null);
  const result = resultCard(ctx, c);
  const cols = columns(ctx, c, can);
  const add = addSkillRow(ctx, c);
  const weap = weapons(ctx, c, can);
  const recent = recentList(store);

  return h('div', { class: 'page sheet' }, head,
    h('div', { class: 'sheet-values' }, toolbar, result, cols, add, weap, recent));
}
