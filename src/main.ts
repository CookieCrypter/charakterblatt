import './style.css';
import { createBackend } from './backend';
import { ROLL_CHANNEL, Store } from './store';
import { decodeLogEntry } from './validate';
import { playDice } from './dice-animation';
import { mountApp } from './ui/app';

async function start() {
  const root = document.getElementById('app')!;
  const backend = createBackend();
  await backend.ready();
  const store = new Store(backend);
  await store.init();
  mountApp(root, store);
  if (backend.kind === 'local') {
    let close: (() => void) | undefined;
    backend.onBroadcast(ROLL_CHANNEL, (data) => {
      const entry = decodeLogEntry(data);
      if (!entry) return;
      close?.();
      close = playDice(entry);
    });
  }
}

start().catch((e) => {
  const el = document.getElementById('app');
  if (el) el.textContent = 'Konnte nicht gestartet werden.';
  console.error(e);
});
