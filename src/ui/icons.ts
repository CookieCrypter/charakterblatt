/** Inline-SVG-Icons (24er Raster, Linien). Gebaut per DOM, nie per innerHTML. */
const NS = 'http://www.w3.org/2000/svg';

type Shape = [tag: 'path' | 'rect' | 'circle' | 'line', attrs: Record<string, string>];

const SHAPES: Record<string, Shape[]> = {
  dice: [
    ['rect', { x: '3.5', y: '3.5', width: '17', height: '17', rx: '4' }],
    ['circle', { cx: '8.5', cy: '8.5', r: '1.1', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '15.5', cy: '15.5', r: '1.1', fill: 'currentColor', stroke: 'none' }],
    ['circle', { cx: '12', cy: '12', r: '1.1', fill: 'currentColor', stroke: 'none' }],
  ],
  bag: [
    ['path', { d: 'M6.5 8.5h11l1 11.5h-13z' }],
    ['path', { d: 'M9 8.5V7a3 3 0 0 1 6 0v1.5' }],
  ],
  gm: [
    ['line', { x1: '4', y1: '7', x2: '20', y2: '7' }],
    ['line', { x1: '4', y1: '17', x2: '20', y2: '17' }],
    ['circle', { cx: '9', cy: '7', r: '2.2', fill: 'var(--paper)' }],
    ['circle', { cx: '15', cy: '17', r: '2.2', fill: 'var(--paper)' }],
  ],
};

export function icon(name: keyof typeof SHAPES): SVGSVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', '22');
  svg.setAttribute('height', '22');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.7');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  for (const [tag, attrs] of SHAPES[name]) {
    const el = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    svg.append(el);
  }
  return svg;
}
