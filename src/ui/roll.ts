import { CONFIG } from '../config';
import { heroIdentity } from '../catalog';
import { byName } from '../store';
import type { Cat, Character } from '../validate';
import { charSwitcher, checkLine, noCharacterView, numberInput, resultCard, type Ctx } from './common';
import { h } from './dom';
import { icon } from './icons';

const BASE = import.meta.env.BASE_URL;
let cachedPortrait: { key: string; image: HTMLImageElement } | undefined;

function portraitImage(ctx: Ctx, c: Character): HTMLImageElement | null {
  const portrait = ctx.store.portraitOf(c);
  // Prefer the animated portrait for every built-in hero, including earlier room records.
  const hero = heroIdentity({ ...c, portrait });
  const files = hero ? [`${hero}-loop.gif`, `${hero}-full.jpg`, portrait] : [portrait];
  const sources = [...new Set(files)].filter(Boolean);
  if (!sources.length) return null;
  const key = `${c.id}:${sources.join(',')}`;
  if (cachedPortrait?.key === key) {
    cachedPortrait.image.alt = `Porträt von ${c.name}`;
    return cachedPortrait.image;
  }
  const url = (file: string) => `${BASE}portraits/${file}?v=2.2.0`;
  const image = h('img', { class: 'hero-img', src: url(sources[0]), alt: `Porträt von ${c.name}` });
  let next = 1;
  image.addEventListener('error', () => {
    if (next < sources.length) image.src = url(sources[next++]);
    else image.hidden = true;
  });
  cachedPortrait = { key, image };
  return image;
}

function header(ctx: Ctx, c: Character): Node {
  const img = portraitImage(ctx, c);
  const who = h('div', { class: 'who' },
    h('h1', { class: 'name', text: c.name }),
    h('div', { class: 'sub muted', text: ctx.store.subtitleOf(c) }));
  return h('header', { class: 'sheet-profile' },
    img ? h('figure', { class: 'sheet-portrait' }, img) : null,
    h('div', { class: 'who-wrap' }, who, charSwitcher(ctx.store)));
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

function skillTile(ctx: Ctx, c: Character, skill: Character['skills'][number], can: boolean): Node {
  if (ctx.ui.edit && can) {
    return h('li', { class: 'skill-tile skill-editor' },
      h('span', { class: 'skill-name', text: skill.name }),
      numberInput({ value: skill.value, min: CONFIG.skill.min, max: CONFIG.skill.max, label: `${skill.name} Wert`, onChange: (v) => { void ctx.store.setSkillValue(c.id, skill.name, v); } }),
      ctx.store.isGM ? h('button', { type: 'button', class: 'skill-remove', text: '×', 'aria-label': `${skill.name} entfernen`, on: { click: () => { void ctx.store.removeSkill(c.id, skill.name); } } }) : null);
  }
  return h('li', {}, h('button', {
    type: 'button', class: 'skill-tile roll-tile', disabled: !can,
    'aria-label': `${skill.name} würfeln, Wert ${skill.value}`,
    on: { click: () => { void ctx.store.rollSkill(c.id, skill.name); } },
  }, h('span', { class: 'skill-name', text: skill.name }),
    h('strong', { class: 'value-bubble', text: String(skill.value) }), icon('dice')));
}

function talentColumns(ctx: Ctx, c: Character, can: boolean): Node {
  const { store, ui } = ctx;
  const columns = h('div', { class: 'talent-columns', 'aria-label': 'Begabungen und Fertigkeiten' });
  for (const { key: cat, label } of CONFIG.talents) {
    const talent = c.talents[cat];
    const badge = h('span', { class: 'talent-icon' }, icon(cat));
    const name = h('h2', { class: 'talent-name', text: label });
    const title = ui.edit && store.isGM && can
      ? h('div', { class: 'talent-title talent-edit' }, badge, name,
        numberInput({ value: talent.value, min: CONFIG.skill.min, max: CONFIG.skill.max, label: `Begabung ${label} Wert`, onChange: (v) => { void store.setTalentValue(c.id, cat, v); } }))
      : h('button', { type: 'button', class: 'talent-title roll-tile', disabled: !can,
        'aria-label': `Begabung ${label} würfeln, Wert ${talent.value}`,
        on: { click: () => { void store.rollTalent(c.id, cat); } } },
        badge, name, h('strong', { class: 'value-bubble talent-value', text: String(talent.value) }));
    const skills = c.skills.filter((s) => s.cat === cat).sort((a, b) => byName(a.name, b.name));
    columns.append(h('section', { class: `talent-column ${cat}`, 'aria-label': label },
      h('header', { class: 'talent-head' }, title, pips(ctx, c, cat, can)),
      h('ul', { class: 'skill-list' }, ...skills.map((s) => skillTile(ctx, c, s, can)))));
  }
  return columns;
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
      h('button', { type: 'button', class: 'row-btn roll-tile combat-tile', disabled: !can, on: { click: () => { void ctx.store.rollWeapon(c.id, w.key); } } },
        h('span', { class: 'rname', text: w.label }),
        w.damage ? h('span', { class: 'muted rdmg', text: w.damage }) : null,
        h('strong', { class: 'value-bubble', text: String(w.dice) }), icon('dice'))));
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
  const talents = talentColumns(ctx, c, can);
  const add = addSkillRow(ctx, c);
  const weap = weapons(ctx, c, can);

  return h('div', { class: 'page sheet' },
    h('aside', { class: 'sheet-sidebar' }, head, result),
    h('div', { class: 'sheet-values' }, toolbar, talents, add, weap));
}
