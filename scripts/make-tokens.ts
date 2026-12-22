/**
 * Erzeugt generische Tokens für Owlbear als SVG in `tokens/svg`.
 * Aufruf: node --experimental-strip-types scripts/make-tokens.ts
 * PNG (512 px, transparent) entstehen danach mit einem Headless-Browser, siehe README.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { ITEM_SHAPES } from '../src/item-icons.ts';
import { SKILL_SHAPES } from '../src/skill-icons.ts';

const shapes = { ...ITEM_SHAPES, ...SKILL_SHAPES };
const icons: [id: string, name: string][] = [
  ['kapuze', 'Person'], ['klingen', 'Kaempfer'], ['pistole', 'Schuetze'], ['schild', 'Wache'], ['krone', 'Anfuehrer'], ['totenkopf', 'Gefahr'],
  ['wolf', 'Wolf'], ['hund', 'Hund'], ['spinne', 'Spinne'], ['kaefer', 'Kaefer'], ['drache', 'Drache'], ['schlange', 'Schlange'],
  ['drohne', 'Drohne'], ['zahnrad', 'Maschine'], ['kiste', 'Kiste'], ['schluessel', 'Ziel'], ['auge', 'Beobachter'], ['flamme', 'Feuer'],
];
const sides: [name: string, ring: string, fill: string][] = [
  ['Freund', '#7fd0ff', '#12324a'], ['Gegner', '#ff7a6b', '#4a1614'], ['Neutral', '#e6edf2', '#27323c'],
];

mkdirSync('tokens/svg', { recursive: true });
for (const [id, name] of icons) {
  const body = shapes[id].map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');
  for (const [side, ring, fill] of sides) {
    writeFileSync(`tokens/svg/Token-${name}-${side}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
<defs><radialGradient id="g" cx="35%" cy="25%" r="85%"><stop offset="0" stop-color="${ring}" stop-opacity=".55"/><stop offset=".55" stop-color="${fill}"/><stop offset="1" stop-color="#060b12"/></radialGradient></defs>
<circle cx="256" cy="256" r="244" fill="url(#g)" stroke="${ring}" stroke-width="14"/>
<circle cx="256" cy="256" r="214" fill="none" stroke="${ring}" stroke-width="5" stroke-dasharray="2 16" stroke-linecap="round" opacity=".7"/>
<g transform="translate(112 112) scale(12)" fill="none" stroke="#f6fbff" color="#f6fbff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${body}</g>
</svg>`);
  }
}
console.log(icons.length * sides.length, 'Tokens');
