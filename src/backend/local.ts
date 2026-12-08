/**
 * Testmodus außerhalb von Owlbear. Zwei Browser-Tabs verhalten sich wie zwei Spieler:
 * Room-Metadata liegt in localStorage, Änderungen/Broadcasts laufen über
 * BroadcastChannel (+ storage-Events).
 */
import { CONFIG } from '../config';
import type { Backend, NotifyVariant, PartyMember, Role, ThemeInfo } from './types';

const ROOM_KEY = `${CONFIG.namespace}.test.room`;
const PARTY_KEY = `${CONFIG.namespace}.test.party`;
const playerKey = (pid: string) => `${CONFIG.namespace}.test.player.${pid}`;

function readJson(key: string): Record<string, unknown> {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? '{}');
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch { return {}; }
}

function merge(cur: Record<string, unknown>, update: Record<string, unknown>) {
  const next = { ...cur };
  for (const [k, v] of Object.entries(update)) {
    if (v === undefined) delete next[k]; else next[k] = v;
  }
  return next;
}

const LIGHT: ThemeInfo = { mode: 'LIGHT', primary: '#5b4bd5', primaryContrast: '#ffffff', background: '#f5f5f7', paper: '#ffffff', text: '#1d1d1f', textSecondary: '#5f6368' };
const DARK: ThemeInfo = { mode: 'DARK', primary: '#a59bff', primaryContrast: '#14122b', background: '#1e2231', paper: '#2a3042', text: '#f2f3f7', textSecondary: '#aab0c0' };

export function createLocalBackend(): Backend {
  const params = new URLSearchParams(location.search);
  const role: Role = params.get('role')?.toUpperCase() === 'PLAYER' ? 'PLAYER' : 'GM';
  let pid = params.get('pid') ?? '';
  if (!pid) {
    try {
      pid = sessionStorage.getItem('charsheet-pid') ?? '';
      if (!pid) {
        pid = `p-${Math.random().toString(36).slice(2, 8)}`;
        sessionStorage.setItem('charsheet-pid', pid);
      }
    } catch { pid = `p-${Math.random().toString(36).slice(2, 8)}`; }
  }
  const name = (params.get('name') ?? '').slice(0, 40) || (role === 'GM' ? 'Spielleiter' : `Spieler ${pid}`);

  const channel = new BroadcastChannel(`${CONFIG.namespace}.test`);
  const metaListeners = new Set<(m: Record<string, unknown>) => void>();
  const bcListeners = new Map<string, Set<(d: unknown) => void>>();
  const partyListeners = new Set<(p: PartyMember[]) => void>();

  const fireMeta = () => { const m = readJson(ROOM_KEY); metaListeners.forEach((cb) => cb(m)); };
  const readParty = (): PartyMember[] => {
    const raw = readJson(PARTY_KEY);
    return Object.entries(raw)
      .filter(([id, n]) => id !== pid && typeof n === 'string')
      .map(([id, n]) => ({ id, name: n as string }));
  };
  const fireParty = () => { const p = readParty(); partyListeners.forEach((cb) => cb(p)); };
  const deliver = (ch: string, data: unknown) => bcListeners.get(ch)?.forEach((cb) => cb(data));

  channel.onmessage = (e) => {
    const msg = e.data as { type?: string; channel?: string; data?: unknown };
    if (msg.type === 'meta') fireMeta();
    else if (msg.type === 'party') fireParty();
    else if (msg.type === 'bc' && typeof msg.channel === 'string') deliver(msg.channel, msg.data);
  };
  window.addEventListener('storage', (e) => {
    if (e.key === ROOM_KEY) fireMeta();
    if (e.key === PARTY_KEY) fireParty();
  });

  // Tab im Test-"Raum" anmelden
  const registerSelf = () => {
    localStorage.setItem(PARTY_KEY, JSON.stringify({ ...readJson(PARTY_KEY), [pid]: name }));
    channel.postMessage({ type: 'party' });
  };
  registerSelf();

  const toastHost = () => {
    let host = document.getElementById('toast-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'toast-host';
      host.setAttribute('role', 'status');
      host.setAttribute('aria-live', 'polite');
      document.body.appendChild(host);
    }
    return host;
  };

  const mq = window.matchMedia('(prefers-color-scheme: dark)');
  const theme = () => (mq.matches ? DARK : LIGHT);

  return {
    kind: 'local',
    ready: () => Promise.resolve(),
    getRole: async () => role,
    getPlayerId: async () => pid,
    getPlayerName: async () => name,
    getPlayerMetadata: async () => readJson(playerKey(pid)),
    setPlayerMetadata: async (u) => {
      localStorage.setItem(playerKey(pid), JSON.stringify(merge(readJson(playerKey(pid)), u)));
    },

    getRoomMetadata: async () => readJson(ROOM_KEY),
    setRoomMetadata: async (u) => {
      localStorage.setItem(ROOM_KEY, JSON.stringify(merge(readJson(ROOM_KEY), u)));
      channel.postMessage({ type: 'meta' });
      fireMeta();
    },
    onRoomMetadataChange(cb) {
      metaListeners.add(cb);
      return () => metaListeners.delete(cb);
    },

    broadcast: async (ch, data) => {
      channel.postMessage({ type: 'bc', channel: ch, data });
      deliver(ch, data); // Sender bekommt die Nachricht ebenfalls
    },
    onBroadcast(ch, cb) {
      if (!bcListeners.has(ch)) bcListeners.set(ch, new Set());
      bcListeners.get(ch)!.add(cb);
      return () => bcListeners.get(ch)?.delete(cb);
    },

    async notify(message: string, variant: NotifyVariant = 'DEFAULT') {
      const el = document.createElement('div');
      el.className = `toast toast-${variant.toLowerCase()}`;
      el.textContent = message;
      toastHost().appendChild(el);
      setTimeout(() => el.remove(), 4000);
    },

    getTheme: async () => theme(),
    onThemeChange(cb) {
      const h = () => cb(theme());
      mq.addEventListener('change', h);
      return () => mq.removeEventListener('change', h);
    },

    getParty: async () => readParty(),
    onPartyChange(cb) {
      partyListeners.add(cb);
      return () => partyListeners.delete(cb);
    },
  };
}
