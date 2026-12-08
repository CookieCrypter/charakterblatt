export type Role = 'GM' | 'PLAYER';
export type NotifyVariant = 'DEFAULT' | 'ERROR' | 'INFO' | 'SUCCESS' | 'WARNING';

export interface ThemeInfo {
  mode: 'DARK' | 'LIGHT';
  primary: string;
  primaryContrast: string;
  background: string;
  paper: string;
  text: string;
  textSecondary: string;
}

export interface PartyMember { id: string; name: string }

/** Einziger Zugang zu Owlbear. Alles andere in der App kennt nur dieses Interface. */
export interface Backend {
  readonly kind: 'obr' | 'local';
  ready(): Promise<void>;

  getRole(): Promise<Role>;
  getPlayerId(): Promise<string>;
  getPlayerName(): Promise<string>;
  getPlayerMetadata(): Promise<Record<string, unknown>>;
  /** Teil-Update; Wert undefined löscht den Key. */
  setPlayerMetadata(update: Record<string, unknown>): Promise<void>;

  getRoomMetadata(): Promise<Record<string, unknown>>;
  /** Teil-Update; Wert undefined löscht den Key. */
  setRoomMetadata(update: Record<string, unknown>): Promise<void>;
  onRoomMetadataChange(cb: (meta: Record<string, unknown>) => void): () => void;

  /** Sendet an alle, einschließlich des Senders. */
  broadcast(channel: string, data: unknown): Promise<void>;
  onBroadcast(channel: string, cb: (data: unknown) => void): () => void;

  notify(message: string, variant?: NotifyVariant): Promise<void>;

  getTheme(): Promise<ThemeInfo>;
  onThemeChange(cb: (t: ThemeInfo) => void): () => void;

  /** Andere Spieler im Raum (ohne einen selbst, wo das Backend das so liefert). */
  getParty(): Promise<PartyMember[]>;
  onPartyChange(cb: (p: PartyMember[]) => void): () => void;
}
