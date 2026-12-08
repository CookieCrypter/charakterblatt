import './style.css';
import { createBackend } from './backend';
import { Store } from './store';
import { applyTheme, mountApp } from './ui/app';

async function start() {
  const root = document.getElementById('app')!;
  const backend = createBackend();
  await backend.ready();
  applyTheme(await backend.getTheme());
  backend.onThemeChange(applyTheme);
  const store = new Store(backend);
  await store.init();
  mountApp(root, store);
}

start().catch((e) => {
  const el = document.getElementById('app');
  if (el) el.textContent = 'Konnte nicht gestartet werden.';
  console.error(e);
});
