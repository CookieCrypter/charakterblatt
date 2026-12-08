/** Minimaler DOM-Builder. Texte immer über textContent, nie über innerHTML. */
type Child = Node | string | null | undefined | false;
type Props = {
  class?: string;
  text?: string;
  on?: Partial<{ [K in keyof HTMLElementEventMap]: (e: HTMLElementEventMap[K]) => void }>;
  [attr: string]: unknown;
};

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className = String(v);
    else if (k === 'text') el.textContent = String(v);
    else if (k === 'on') {
      for (const [ev, fn] of Object.entries(v as Record<string, EventListener>)) el.addEventListener(ev, fn);
    } else if (k === 'value' || k === 'checked' || k === 'disabled' || k === 'hidden') {
      (el as unknown as Record<string, unknown>)[k] = v;
    } else el.setAttribute(k, v === true ? '' : String(v));
  }
  for (const c of children) {
    if (c === null || c === undefined || c === false) continue;
    el.append(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  return el;
}

/** Zweistufiger Button: erster Klick fragt nach, zweiter führt aus. */
export function confirmButton(label: string, confirmLabel: string, onConfirm: () => void, cls = 'btn danger'): HTMLButtonElement {
  let timer: number | undefined;
  const btn = h('button', { type: 'button', class: cls, text: label });
  btn.addEventListener('click', () => {
    if (btn.dataset.armed) { clearTimeout(timer); onConfirm(); return; }
    btn.dataset.armed = '1';
    btn.textContent = confirmLabel;
    btn.classList.add('armed');
    timer = window.setTimeout(() => {
      delete btn.dataset.armed;
      btn.textContent = label;
      btn.classList.remove('armed');
    }, 4000);
  });
  return btn;
}
