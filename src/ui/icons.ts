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
  handeln: [
    ['path', { d: 'M6 13V6a1.6 1.6 0 0 1 3.2 0v3.5-5a1.6 1.6 0 0 1 3.2 0v5-4a1.6 1.6 0 0 1 3.2 0v5-3a1.6 1.6 0 0 1 3.2 0v6c0 3-1.6 4.7-3 6V22H8v-3L4.5 15a2 2 0 0 1 1.5-3.1l3 2.8' }],
    ['path', { d: 'M8.8 12H15a1.8 1.8 0 0 1 0 3.6h-3' }],
  ],
  wissen: [
    ['path', { d: 'M12 5a3.5 3.5 0 0 0-6.7-1A3.8 3.8 0 0 0 3.5 10 4 4 0 0 0 5 17a3.7 3.7 0 0 0 7 1.5z' }],
    ['path', { d: 'M12 5a3.5 3.5 0 0 1 6.7-1A3.8 3.8 0 0 1 20.5 10 4 4 0 0 1 19 17a3.7 3.7 0 0 1-7 1.5' }],
    ['path', { d: 'M6 8a3.5 3.5 0 0 1 3.5 3.5M18 8a3.5 3.5 0 0 0-3.5 3.5M5 17a3 3 0 0 1 3-3M19 17a3 3 0 0 0-3-3' }],
  ],
  soziales: [
    ['circle', { cx: '9', cy: '7', r: '3' }],
    ['path', { d: 'M2.5 20v-2a6.5 6.5 0 0 1 13 0v2zM16 4.5a3 3 0 0 1 0 5.8M18 13a5 5 0 0 1 3.5 5v2H18' }],
  ],
  back: [
    ['path', { d: 'm14 5-7 7 7 7M7 12h14' }],
  ],
  bag: [
    ['path', { d: 'M6.5 8.5h11l1 11.5h-13z' }],
    ['path', { d: 'M9 8.5V7a3 3 0 0 1 6 0v1.5' }],
  ],
  kopf: [
    ['path', { d: 'M5.5 17v-4a6.5 6.5 0 0 1 13 0v4z' }],
    ['path', { d: 'M8.5 12.5h7' }],
    ['line', { x1: '12', y1: '6.5', x2: '12', y2: '9.5' }],
  ],
  oberkoerper: [
    ['path', { d: 'M8.5 4 4 7l2 4 2-1v10h8V10l2 1 2-4-4.5-3-1.2 1.3a3 3 0 0 1-4.6 0z' }],
  ],
  haende: [
    ['path', { d: 'M7.5 20v-5L5.3 11.6a1.4 1.4 0 0 1 2.3-1.5L9 12V5.5a1.4 1.4 0 0 1 2.8 0V11V4.5a1.4 1.4 0 0 1 2.8 0V11V6a1.4 1.4 0 0 1 2.8 0v8.5a5 5 0 0 1-1.6 3.6V20z' }],
  ],
  beine: [
    ['path', { d: 'M8 3.5h5v9.5l5.2 2.8a2 2 0 0 1 1 1.8v2.4H8z' }],
    ['line', { x1: '8', y1: '16.5', x2: '19', y2: '16.5' }],
  ],
  waffe: [
    ['path', { d: 'M20 4l-1.2 4.2-8.3 8.3-3-3L15.8 5.2z' }],
    ['line', { x1: '6', y1: '13.5', x2: '10.5', y2: '18' }],
    ['line', { x1: '8.2', y1: '15.8', x2: '4.5', y2: '19.5' }],
  ],
  close: [
    ['line', { x1: '6.5', y1: '6.5', x2: '17.5', y2: '17.5' }],
    ['line', { x1: '17.5', y1: '6.5', x2: '6.5', y2: '17.5' }],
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
