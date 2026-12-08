import OBR from '@owlbear-rodeo/sdk';
import type { Backend, NotifyVariant, ThemeInfo } from './types';

function toTheme(t: Awaited<ReturnType<typeof OBR.theme.getTheme>>): ThemeInfo {
  return {
    mode: t.mode,
    primary: t.primary.main,
    primaryContrast: t.primary.contrastText,
    background: t.background.default,
    paper: t.background.paper,
    text: t.text.primary,
    textSecondary: t.text.secondary,
  };
}

export function createObrBackend(): Backend {
  return {
    kind: 'obr',
    ready: () => new Promise<void>((res) => (OBR.isReady ? res() : OBR.onReady(res))),

    getRole: () => OBR.player.getRole(),
    getPlayerId: () => OBR.player.getId(),
    getPlayerName: () => OBR.player.getName(),
    getPlayerMetadata: () => OBR.player.getMetadata(),
    setPlayerMetadata: (u) => OBR.player.setMetadata(u),

    getRoomMetadata: () => OBR.room.getMetadata(),
    /**
     * Partial update. Keys mit Wert undefined werden gelöscht; zur Sicherheit
     * prüfen wir danach, ob der Key wirklich weg ist, und überschreiben ihn sonst
     * mit null (der Reader behandelt null wie "nicht vorhanden").
     */
    async setRoomMetadata(update) {
      await OBR.room.setMetadata(update);
      const deleted = Object.keys(update).filter((k) => update[k] === undefined);
      if (deleted.length === 0) return;
      const after = await OBR.room.getMetadata();
      const stuck = deleted.filter((k) => k in after && after[k] !== undefined);
      if (stuck.length > 0) {
        await OBR.room.setMetadata(Object.fromEntries(stuck.map((k) => [k, null])));
      }
    },
    onRoomMetadataChange: (cb) => OBR.room.onMetadataChange(cb),

    broadcast: (channel, data) => OBR.broadcast.sendMessage(channel, data, { destination: 'ALL' }),
    onBroadcast: (channel, cb) => OBR.broadcast.onMessage(channel, (e) => cb(e.data)),

    async notify(message: string, variant: NotifyVariant = 'DEFAULT') {
      await OBR.notification.show(message, variant);
    },

    async getTheme() { return toTheme(await OBR.theme.getTheme()); },
    onThemeChange: (cb) => OBR.theme.onChange((t) => cb(toTheme(t))),

    async getParty() {
      return (await OBR.party.getPlayers()).map((p) => ({ id: p.id, name: p.name }));
    },
    onPartyChange: (cb) => OBR.party.onChange((ps) => cb(ps.map((p) => ({ id: p.id, name: p.name })))),
  };
}
