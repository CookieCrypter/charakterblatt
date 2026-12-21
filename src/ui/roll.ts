import { CONFIG } from '../config';
import { heroIdentity } from '../catalog';
import { byName } from '../store';
import type { Cat, Character } from '../validate';
import { charSwitcher, checkLine, noCharacterView, numberInput, resultCard, type Ctx } from './common';
import { h } from './dom';
import { icon } from './icons';

const BASE = import.meta.env.BASE_URL;
const TALENT_ORDER: Cat[] = ['handeln', 'soziales', 'wissen'];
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

function talentOverview(ctx: Ctx, c: Character): Node {
  const wrap = h('div', { class: 'talent-overview', 'aria-label': 'Begabungen' });
  for (const cat of TALENT_ORDER) {
    const label = CONFIG.talents.find((t) => t.key === cat)!.label;
    const talent = c.talents[cat];
    wrap.append(h('button', {
      type: 'button', class: `talent-bubble ${cat}`,
      'aria-label': `${label} öffnen, Wert ${talent.value}`,
      on: { click: () => { ctx.ui.talent = cat; ctx.render(); } },
    }, icon(cat), h('span', { class: 'bubble-name', text: label }), h('strong', { class: 'bubble-value', text: String(talent.value) }),
      h('span', { class: 'bubble-count', text: `${talent.gbp}/${talent.gbpMax} Geistesblitze` })));
  }
  return wrap;
}

interface Point { x: number; y: number }

function skillPositions(count: number): Point[] {
  if (count === 1) return [{ x: 83, y: 50 }];
  const offset = count === 2 ? 0 : count === 4 ? -Math.PI / 4 : -Math.PI / 2;
  return Array.from({ length: count }, (_, i) => {
    const angle = offset + i * 2 * Math.PI / count;
    return { x: 50 + 34 * Math.cos(angle), y: 50 + 34 * Math.sin(angle) };
  });
}

function branches(positions: Point[]): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'mindmap-branches');
  svg.setAttribute('viewBox', '0 0 100 100');
  svg.setAttribute('preserveAspectRatio', 'none');
  svg.setAttribute('aria-hidden', 'true');
  for (const point of positions) {
    const line = document.createElementNS(ns, 'line');
    for (const [key, value] of Object.entries({ x1: 50, y1: 50, x2: point.x, y2: point.y })) line.setAttribute(key, String(value));
    line.setAttribute('vector-effect', 'non-scaling-stroke');
    svg.append(line);
  }
  return svg;
}

function skillBubble(ctx: Ctx, c: Character, skill: Character['skills'][number], can: boolean, point?: Point): Node {
  const style = point ? `--x:${point.x}%;--y:${point.y}%` : undefined;
  if (ctx.ui.edit && can) {
    return h('div', { class: 'skill-bubble skill-editor', style },
      h('span', { class: 'skill-name', text: skill.name }),
      numberInput({ value: skill.value, min: CONFIG.skill.min, max: CONFIG.skill.max, label: `${skill.name} Wert`, onChange: (v) => { void ctx.store.setSkillValue(c.id, skill.name, v); } }),
      ctx.store.isGM ? h('button', { type: 'button', class: 'skill-remove', text: '×', 'aria-label': `${skill.name} entfernen`, on: { click: () => { void ctx.store.removeSkill(c.id, skill.name); } } }) : null);
  }
  return h('button', {
    type: 'button', class: 'skill-bubble', style, disabled: !can,
    'aria-label': `${skill.name} würfeln, Wert ${skill.value}`,
    on: { click: () => { void ctx.store.rollSkill(c.id, skill.name); } },
  }, h('span', { class: 'skill-name', text: skill.name }), h('strong', { class: 'bubble-value', text: String(skill.value) }), icon('dice'));
}

function mindmap(ctx: Ctx, c: Character, can: boolean, cat: Cat): Node {
  const { store, ui } = ctx;
  const label = CONFIG.talents.find((t) => t.key === cat)!.label;
  const talent = c.talents[cat];
  const skills = c.skills.filter((s) => s.cat === cat).sort((a, b) => byName(a.name, b.name));
  const positions = skillPositions(skills.length);
  const radial = skills.length > 0 && skills.length <= 6;
  const hubValue = ui.edit && store.isGM && can
    ? h('div', { class: 'hub-edit' }, icon(cat), h('span', { class: 'bubble-name', text: label }),
      numberInput({ value: talent.value, min: CONFIG.skill.min, max: CONFIG.skill.max, label: `Begabung ${label} Wert`, onChange: (v) => { void store.setTalentValue(c.id, cat, v); } }))
    : h('button', { type: 'button', class: 'hub-roll', disabled: !can, 'aria-label': `Begabung ${label} würfeln, Wert ${talent.value}`, on: { click: () => { void store.rollTalent(c.id, cat); } } },
      icon(cat), h('span', { class: 'bubble-name', text: label }), h('strong', { class: 'bubble-value', text: String(talent.value) }));
  const hub = h('div', { class: 'talent-hub' }, hubValue, pips(ctx, c, cat, can));
  const stage = h('div', { class: `mindmap-stage${radial ? ' radial' : ''}` }, radial ? branches(positions) : null, hub,
    ...skills.map((skill, i) => skillBubble(ctx, c, skill, can, radial ? positions[i] : undefined)));
  return h('section', { class: `mindmap ${cat}`, 'aria-label': `Fertigkeiten ${label}` },
    h('button', { type: 'button', class: 'map-back link', on: { click: () => { ui.talent = null; ctx.render(); } } }, icon('back'), 'Alle Begabungen'),
    stage, skills.length ? null : h('p', { class: 'empty', text: 'Keine Fertigkeiten.' }));
}

/** Nur GM im Bearbeiten-Modus: neue Fertigkeit anlegen. */
function addSkillRow(ctx: Ctx, c: Character): Node | null {
  if (!ctx.ui.edit || !ctx.store.isGM || c.skills.length >= CONFIG.limits.maxSkills) return null;
  const name = h('input', { type: 'text', class: 'text grow', placeholder: 'Neue Fertigkeit', maxlength: CONFIG.limits.skillNameLength, 'aria-label': 'Neue Fertigkeit' });
  const val = h('input', { type: 'number', class: 'num', min: CONFIG.skill.min, max: CONFIG.skill.max, step: 1, value: '30', 'aria-label': 'Startwert' });
  const cat = h('select', { class: 'select small', 'aria-label': 'Begabung' }, ...CONFIG.talents.map((t) => h('option', { value: t.key, text: t.label, selected: ctx.ui.talent === t.key })));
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
  const selected = ui.talent;
  const talents = selected ? mindmap(ctx, c, can, selected) : talentOverview(ctx, c);
  const add = selected ? addSkillRow(ctx, c) : null;
  const weap = weapons(ctx, c, can);

  return h('div', { class: 'page sheet' },
    h('aside', { class: 'sheet-sidebar' }, head, result),
    h('div', { class: 'sheet-values' }, toolbar, talents, add, weap));
}
