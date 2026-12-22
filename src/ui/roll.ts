import { CONFIG } from '../config';
import { byName } from '../store';
import type { Cat, Character } from '../validate';
import { checkLine, noCharacterView, numberInput, resultCard, sign, type Ctx } from './common';
import { skillIcon } from '../skill-icons';
import { h } from './dom';
import { icon } from './icons';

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

function skillEditor(ctx: Ctx, c: Character, skill: Character['skills'][number]): Node {
  return h('li', { class: 'skill-tile skill-editor' },
    h('span', { class: 'skill-glyph' }, icon(skillIcon(skill.name, skill.cat))),
    h('span', { class: 'skill-name', text: skill.name }),
    numberInput({ value: skill.value, min: CONFIG.skill.min, max: CONFIG.skill.max, label: `${skill.name} Wert`, onChange: v => void ctx.store.setSkillValue(c.id, skill.name, v) }),
    ctx.store.isGM ? h('button', { type: 'button', class: 'skill-remove', text: '×', 'aria-label': `${skill.name} entfernen`, on: { click: () => void ctx.store.removeSkill(c.id, skill.name) } }) : null);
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
      h('ul', { class: 'skill-list' }, ...skills.map((s) => skillEditor(ctx, c, s)))));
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

// Position equal-size satellites on an ellipse around a rollable hub.
function constellation(hub: Node, nodes: HTMLElement[]): HTMLElement {
  const map = h('div', { class: 'constellation', 'data-count': nodes.length }, hub);
  if (nodes.length > 6) {
    map.classList.add('many');
    map.append(...nodes);
    return map;
  }
  const lines = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  lines.setAttribute('viewBox', '0 0 100 100');
  lines.setAttribute('preserveAspectRatio', 'none');
  lines.setAttribute('aria-hidden', 'true');
  const draw = (tag: string, attrs: Record<string, string | number>) => {
    const el = document.createElementNS(lines.namespaceURI, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
    lines.append(el);
  };
  // Ringe durch die Satelliten und Flügelbögen wie in der Übersicht
  draw('ellipse', { class: 'ring', cx: 50, cy: 50, rx: 34, ry: 34 });
  draw('ellipse', { class: 'ring dotted', cx: 50, cy: 50, rx: 37, ry: 38.5 });
  draw('ellipse', { class: 'ring faint', cx: 50, cy: 50, rx: 15, ry: 19 });
  draw('path', { class: 'ring faint', d: 'M50 3Q84 6 97 50Q84 94 50 97M50 3Q16 6 3 50Q16 94 50 97' });
  draw('path', { class: 'ring faint', d: 'M93 44L97 50L93 56M7 44L3 50L7 56M97 50H100M0 50H3' });
  map.prepend(lines);
  nodes.forEach((node, i) => {
    const angle = (2 * i / nodes.length + (nodes.length === 4 ? .25 : nodes.length % 2 ? -.5 : 0)) * Math.PI;
    const x = 50 + 34 * Math.cos(angle), y = 50 + 34 * Math.sin(angle);
    draw('line', { x1: 50, y1: 50, x2: x, y2: y });
    node.style.cssText = `left:${x}%;top:${y}%;--i:${i}`;
    map.append(node);
  });
  return map;
}

function changeBranch(ctx: Ctx, branch?: Cat | 'combat') {
  const update = () => {
    ctx.ui.tab = branch === 'combat' ? 'combat' : 'roll';
    ctx.ui.panel = branch === 'combat' ? undefined : branch;
    ctx.render();
  };
  if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.startViewTransition(update);
  } else update();
}

function overview(ctx: Ctx, c: Character): HTMLElement {
  const title = h('strong', { text: 'Würfeln' });
  const detail = h('span', { text: 'Bereich wählen' });
  const reset = () => { title.textContent = 'Würfeln'; detail.textContent = 'Bereich wählen'; };
  const wheel = h('div', { class: 'wheel' },
    h('img', { class: 'orbit-lines', alt: '', src: import.meta.env.BASE_URL + 'orbit.svg' }),
    h('div', { class: 'wheel-center' }, title, detail));
  for (const {key, label} of [...CONFIG.talents, {key:'combat', label:'Kampf'} as const]) {
    const combatMode = key === 'combat';
    const count = combatMode ? ctx.store.weapons(c).length : c.skills.filter(s => s.cat === key).length;
    const show = () => {
      title.textContent = label;
      detail.textContent = count + (combatMode ? ' Aktionen' : ' Fertigkeiten');
    };
    wheel.append(h('button', { type:'button', class: 'branch orb root-orb mode-' + key,
      'aria-label': label + ' öffnen',
      on: { mouseenter: show, mouseleave: reset, focus: show, blur: reset, click: () => changeBranch(ctx, key) } },
      icon(combatMode ? 'target' : key), h('strong', { text: label }),
      h('span', { text: combatMode ? count + ' Aktionen' : String(c.talents[key].value) })));
  }
  return h('div', { class: 'branches' }, wheel);
}

function mindMap(ctx: Ctx, c: Character, can: boolean): HTMLElement {
  const { ui, store } = ctx;
  const cat = ui.panel;
  if (!cat) return overview(ctx, c);
  const label = CONFIG.talents.find(t => t.key === cat)!.label;
  const hub = h('div', { class: 'hub' },
    h('button', { class: 'orb roll-tile', disabled: !can, 'aria-label': label + ' würfeln',
      on: { click: () => void store.rollTalent(c.id, cat) } },
      icon(cat), label, h('strong', { text: String(c.talents[cat].value) })),
    pips(ctx, c, cat, can));
  const skills = c.skills.filter(s => s.cat === cat).sort((a,b) => byName(a.name,b.name));
  return constellation(hub, skills.map(s =>
    h('button', { class: 'orb satellite roll-tile', disabled: !can, 'aria-label': s.name + ' würfeln, Wert ' + s.value,
      on: { click: () => void store.rollSkill(c.id, s.name) } },
      icon(skillIcon(s.name, cat)), h('span', { text: s.name }), h('strong', { text: String(s.value) }))));
}

function combat(ctx: Ctx, c: Character, can: boolean): HTMLElement {
  const athletics = c.skills.find(s => /^Athletik\b/i.test(s.name));
  const hub = h('div', { class: 'hub' }, athletics
    ? h('button', { class: 'orb roll-tile', disabled: !can,
      on: { click: () => void ctx.store.rollSkill(c.id, athletics.name) } },
      icon(skillIcon(athletics.name, 'handeln')), athletics.name, h('strong', { text: String(athletics.value) }))
    : h('div', { class: 'orb' }, icon('target'), 'Kampf'),
    pips(ctx, c, 'handeln', can));
  const actions = ctx.store.weapons(c).map(w => {
    const skill = w.skill.replace('Waffenkunst-NK', 'Waffenkunst Nahkampf').replace('Servitor Kontrolle', 'Servitor-Kontrolle');
    const mod = w.modifier ? ' ' + sign(w.modifier) : '';
    return h('button', { class: 'orb satellite action roll-tile', disabled: !can,
      title: `${w.label} · ${skill} · W100 + ${w.dice}${mod}`,
      on: { click: () => void ctx.store.rollWeapon(c.id, w.key) } },
      icon(skillIcon(w.skill, 'handeln')), h('span', { text: w.label }), h('small', { text: skill }),
      h('strong', { text: String(w.dice) + mod }),
      w.attack ? h('small', { text: w.damage || 'Schaden offen' }) : null);
  });
  return constellation(hub, actions);
}

function combatEditor(ctx: Ctx, c: Character): HTMLElement {
  const rows = ctx.store.weapons(c).filter(w => w.attack).map(w =>
    h('div', { class: 'weapon-row' }, h('span', { text: w.name }),
      numberInput({ label: w.name + ' Waffenklasse', value: w.weaponClass, min: 1, max: 5,
        onChange: v => void ctx.store.setWeapon(w.key, 'weaponClass', v) }),
      numberInput({ label: w.name + ' Trefferbonus', value: w.modifier, min: -100, max: 100,
        onChange: v => void ctx.store.setWeapon(w.key, 'modifier', v) })));
  return h('section', { class: 'armory' },
    h('div', { class: 'weapon-row muted' }, 'Waffe', h('span', { text: 'Klasse' }), h('span', { text: 'Treffer ±' })),
    ...rows, h('p', { class: 'muted', text: 'Schaden bei Treffer · 1W10 + Waffenklasse (1–5)' }));
}

export function rollView(ctx: Ctx): Node {
  const empty = noCharacterView(ctx);
  if (empty) return empty;
  const { store, ui } = ctx;
  const c = store.current!;
  const can = store.canEdit(c.id);
  const fighting = ui.tab === 'combat';
  const editing = ui.edit && (!fighting || store.isGM) && can;
  const home = !(ui.panel || fighting) && !editing;
  const result = home ? null : resultCard(ctx, c);
  const toolbar = h('div', { class: 'toolbar' },
    home ? null : !editing
      ? h('button', { type: 'button', class: 'tool-btn', 'aria-label': 'Zurück zur Übersicht', on: { click: () => changeBranch(ctx) } }, h('span', { class: 'chev', text: '‹' }), 'Übersicht')
      : h('h2', { text: fighting ? 'Kampfhandlungen' : 'Begabungen' }),
    // Die Schwierigkeit der Probe sieht nur die Spielleitung.
    !home && store.gmOpen ? h('p', { class: 'checkline', text: checkLine(store) }) : null,
    (!fighting || store.isGM) && can ? h('button', { type: 'button', class: 'tool-btn', 'aria-pressed': String(editing), text: editing ? 'Fertig' : 'Bearbeiten',
      on: { click: () => { ui.edit = !editing; ctx.render(); } } }) : null);
  return h('div', { class: home ? 'page sheet overview' : 'page sheet' },
    toolbar, result ? h('div', { class: 'sheet-top has-result' }, result) : null,
    editing ? (fighting ? combatEditor(ctx, c) : talentColumns(ctx, c, can)) : fighting ? combat(ctx, c, can) : mindMap(ctx, c, can),
    editing && !fighting ? addSkillRow(ctx, c) : null);
}
