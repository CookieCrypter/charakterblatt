/**
 * Zustand + alle Schreibwege. Jeder Schreibweg prüft Rolle/Besitz im Code,
 * validiert die Daten und prüft die Metadata-Größe. (Client-seitige Sperre,
 * Owlbear erzwingt das nicht serverseitig. Siehe README.)
 */
import { CONFIG, difficultyByKey } from './config';
import { canReroll, evaluate, isSuccess, damageText, OUTCOME_LABEL, rollDamage, rollD100, type Outcome } from './dice';
import { emptyCatalog, HERO_IDS, heroIdentity, isRetiredHero, isWearable, isWorn, loadCatalog, lookupItem, nameKey, reconcileInventory, setWorn, type Catalog } from './catalog';
import { sanitizeItemIcon } from './item-icons';
import { DEFAULT_GM_LOCK, hashPassword, LOCK_MIN_LENGTH, sanitizeLock, verifyPassword } from './lock';
import type { Backend, NotifyVariant, PartyMember, Role } from './backend';
import {
  CATS, KEY, applyUpdate, byteSize, checkSize, clampGold, clampInt, clampQty, clampSkillValue, decodeChar, isLegacyRecord, upgradeFromTemplate,
  decodeCheck, decodeGroup, decodeLog, decodeLogEntry, defaultCheck, defaultTalents, encodeChar, encodeCheck,
  encodeGroup, encodeLog, encodeLogEntry, makeId, sanitizeCat, sanitizeCharacter, sanitizeGroup, sanitizeSkills,
  sanitizeText,
  type Cat, type Item, type Character, type CatalogItem, type Check, type Group, type ImportResult, type LogEntry,
} from './validate';

export const ROLL_CHANNEL = `${CONFIG.namespace}/roll`;

const collator = new Intl.Collator('de', { sensitivity: 'base', numeric: true });
export const byName = (a: string, b: string) => collator.compare(a, b);

/** Was nötig ist, um einen Wurf zu wiederholen (Geistesblitz) und das Ergebnis zu zeigen. */
export interface LastRoll {
  charId: string;
  entry: LogEntry;
  cat: Cat;
  damage: string;
  reroll: boolean;
}

interface RollSpec { label: string; value: number; cat: Cat; damage?: string; weaponClass?: number; modifier?: number; attack?: boolean }

export interface Weapon { index: number; key: string; name: string; label: string; dice: number; skill: string; modifier: number; attack: boolean; weaponClass: number; cat: Cat; damage: string }

export class Store {
  role: Role = 'PLAYER';
  pid = '';
  pname = '';
  chars = new Map<string, Character>();
  check: Check = defaultCheck();
  log: LogEntry[] = [];
  size = 0;
  party: PartyMember[] = [];
  viewId = '';
  last: LastRoll | null = null;
  group: Group = { gold: 0, items: [] };
  groupExists = false;
  catalog: Catalog = emptyCatalog();
  ready = false;

  private listeners = new Set<() => void>();
  private lastMeta: Record<string, unknown> | null = null;
  /** Gespeicherter Passwortwert des SL-Bereichs, leer = kein Passwort. */
  gmLock = DEFAULT_GM_LOCK;
  /** Im Raum ist ein eigenes Passwort gesetzt (sonst gilt das Standardpasswort). */
  gmLockCustom = false;
  private gmUnlockedFor = Store.recallUnlock();
  private migrated = new Set<string>();

  constructor(private b: Backend) {}

  get backend() { return this.b; }
  get isGM() { return this.role === 'GM'; }
  get ratio() { return this.size / CONFIG.metadataLimitBytes; }

  subscribe(fn: () => void) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  private emit() { this.listeners.forEach((f) => f()); }

  async init() {
    await this.b.ready();
    [this.role, this.pid, this.pname] = await Promise.all([this.b.getRole(), this.b.getPlayerId(), this.b.getPlayerName()]);
    // Katalog parallel laden; Fehler ergeben einen leeren Katalog (nur Namen)
    const cat = loadCatalog(`${import.meta.env.BASE_URL}data/characters.json`).then((c) => { this.catalog = c; if (this.lastMeta) this.ingest(this.lastMeta); else this.emit(); });
    this.ingest(await this.b.getRoomMetadata());
    this.b.onRoomMetadataChange((m) => this.ingest(m));
    this.b.onBroadcast(ROLL_CHANNEL, (d) => this.onRollMessage(d));
    this.party = await this.b.getParty().catch(() => []);
    this.b.onPartyChange((p) => { this.party = p; this.emit(); });
    this.ready = true;
    this.emit();
    await cat;
    if (this.isGM) await this.ensureRoster().catch(() => this.say('Kampagnenhelden konnten nicht ergänzt werden.', 'WARNING'));
  }

  /** Gleicht die vier Kampagnenhelden und das Inventar einmalig mit dem dokumentierten Vault-Stand ab. */
  async ensureRoster(): Promise<void> {
    if (!this.isGM) return;
    const meta = await this.b.getRoomMetadata();
    if (meta[KEY.roster]) return;
    // Never refill items removed during play after the 2.3 import.
    const delta = meta[CONFIG.namespace + '/roster.2.3'];
    const additions = new Set(['schatulle', 'metzgermesser', 'sauerstofftank', 'funkhupe']);
    const missing = (items: Item[]) => delta ? items.filter(i => additions.has(i.key)) : items;
    const templates = HERO_IDS.map((id) => this.catalog.chars.get(id)?.template);
    const groupTemplate = this.catalog.group;
    if (templates.some((template) => !template) || !groupTemplate) return;
    const existing = Object.entries(meta).filter(([key]) => key.startsWith(KEY.charPrefix))
      .map(([key, raw]) => this.decode(key.slice(KEY.charPrefix.length), raw))
      .filter((c): c is Character => c !== null);
    const update: Record<string, unknown> = { [KEY.roster]: true };
    for (const template of templates) {
      if (!template) continue;
      const current = existing.find((c) => c.id === template.id)
        ?? existing.find((c) => heroIdentity(c) === template.id);
      if (!current) {
        update[KEY.char(template.id)] = encodeChar({ ...template, owner: '', ownerName: '' });
        continue;
      }
      const items = reconcileInventory(this.catalog, current.items, missing(template.items), CONFIG.limits.maxItems);
      if (JSON.stringify(items) !== JSON.stringify(current.items)) {
        update[KEY.char(current.id)] = encodeChar({ ...current, items });
      }
    }
    const group = KEY.group in meta ? decodeGroup(meta[KEY.group]) : groupTemplate;
    const items = reconcileInventory(this.catalog, group.items, missing(groupTemplate.items), CONFIG.limits.maxGroupItems, true);
    if (!(KEY.group in meta) || JSON.stringify(items) !== JSON.stringify(group.items)) {
      update[KEY.group] = encodeGroup({ ...group, items });
    }
    await this.write(update);
  }

  // ---------- Lesen ----------

  /** Liest einen Charakter; alte Raumdaten (Version 1) werden aus der Vorlage der Datendatei ergänzt. */
  private decode(id: string, raw: unknown): Character | null {
    const c = decodeChar(id, raw);
    const tpl = this.catalog.chars.get(id)?.template;
    return c && tpl && isLegacyRecord(raw) ? upgradeFromTemplate(c, tpl) : c;
  }

  /** Der Spielleiter schreibt alte Charaktere einmalig im neuen Format zurück. */
  private async migrateLegacy() {
    if (!this.isGM || !this.lastMeta) return;
    for (const [k, v] of Object.entries(this.lastMeta)) {
      if (!k.startsWith(KEY.charPrefix) || !isLegacyRecord(v)) continue;
      const id = k.slice(KEY.charPrefix.length);
      if (this.migrated.has(id) || !this.catalog.chars.get(id)?.template) continue;
      this.migrated.add(id);
      const c = this.decode(id, v);
      if (c) await this.write({ [KEY.char(id)]: encodeChar(c) });
    }
  }

  private ingest(meta: Record<string, unknown>) {
    this.lastMeta = meta;
    const chars = new Map<string, Character>();
    for (const [k, v] of Object.entries(meta)) {
      if (!k.startsWith(KEY.charPrefix)) continue;
      const c = this.decode(k.slice(KEY.charPrefix.length), v);
      if (c && !isRetiredHero(c)) chars.set(c.id, c);
    }
    this.chars = chars;
    this.group = decodeGroup(meta[KEY.group]);
    const roomLock = sanitizeLock(meta[KEY.gmLock]);
    this.gmLockCustom = !!roomLock;
    this.gmLock = roomLock || DEFAULT_GM_LOCK;
    this.groupExists = KEY.group in meta;
    this.check = decodeCheck(meta[KEY.check]);
    this.log = decodeLog(meta[KEY.log]);
    this.size = byteSize(meta);
    if (!this.chars.has(this.viewId)) this.viewId = this.sortedChars()[0]?.id ?? '';
    void this.syncMirror();
    this.emit();
    void this.migrateLegacy();
  }

  sortedChars(): Character[] {
    return [...this.chars.values()].sort((a, b) => byName(a.name, b.name));
  }

  get owned(): Character | undefined {
    return [...this.chars.values()].find((c) => c.owner === this.pid);
  }

  /** Charakter, der im Blatt angezeigt wird. */
  get current(): Character | undefined {
    return this.isGM ? this.chars.get(this.viewId) : this.owned;
  }

  /** Untertitel/Porträt: gespeicherter Wert, sonst aus dem Katalog. */
  subtitleOf(c: Character): string { return c.subtitle || this.catalog.chars.get(c.id)?.subtitle || ''; }
  portraitOf(c: Character): string { return c.portrait || this.catalog.chars.get(c.id)?.portrait || ''; }

  itemInfo(key: string): CatalogItem | null { return lookupItem(this.catalog, key); }

  async setWeapon(id: string, field: 'weaponClass' | 'modifier', raw: unknown): Promise<boolean> {
    if (!this.isGM) return this.deny();
    const item = this.itemInfo(id);
    if (!item?.attack) return false;
    const value = field === 'weaponClass' ? clampInt(raw, 1, 5) : clampInt(raw, -100, 100);
    if (value === null) return false;
    const key = KEY.weapon(item.id);
    const previous = (await this.b.getRoomMetadata())[key];
    const settings = Array.isArray(previous) ? previous.slice(0, 2) : [item.weaponClass, item.modifier];
    settings[field === 'weaponClass' ? 0 : 1] = value;
    return this.write({ [key]: settings });
  }

  /** Waffen = gehaltene Gegenstände mit Würfelwert im Katalog. */
  weapons(c: Character): Weapon[] {
    const out: Weapon[] = [];

    c.items.forEach((it, index) => {
      const info = this.itemInfo(it.key);
      if (!info) return;
      if (!info.skill && !info.dice) return;
      // Abgelegte Waffen stehen im Kampf nicht zur Wahl.
      if (isWearable(info) && !isWorn(it, info)) return;
      const linked = c.skills.find(s => byName(s.name, info.skill) === 0);
      const fallback = !linked && info.id === 'schrotflinte';
      const dice = linked?.value ?? (fallback ? c.talents.handeln.value : info.dice);
      const skill = linked?.name ?? (fallback ? 'Handeln' : info.skill);
      if (dice <= 0) return;
      const label = info.id === 'patient-213' ? 'Patient 213 · Auskundschaften' : info.name;
      const settings = this.lastMeta?.[KEY.weapon(info.id)];
      const weaponClass = (Array.isArray(settings) ? clampInt(settings[0], 1, 5) : null) ?? info.weaponClass;
      const modifier = (Array.isArray(settings) ? clampInt(settings[1], -100, 100) : null) ?? info.modifier;
      out.push({ index, key: it.key, name: info.name, label, dice, skill, cat: linked?.cat ?? 'handeln', modifier, attack: info.attack, weaponClass, damage: info.attack ? '1W10 + ' + weaponClass : '' });
    });
    return out;
  }

  get canEditGroup(): boolean { return this.isGM || !!this.owned; }

  unclaimed(): Character[] {
    return this.sortedChars().filter((c) => !c.owner);
  }

  canEdit(id: string): boolean {
    const c = this.chars.get(id);
    return !!c && (this.isGM || (c.owner !== '' && c.owner === this.pid));
  }

  setView(id: string) {
    if (this.chars.has(id)) { this.viewId = id; this.emit(); }
  }

  private lastMirror: string | null = null;
  /** Spiegelt den Besitz (Quelle: Room-Metadata) in die Player-Metadata. */
  private async syncMirror() {
    if (this.isGM || !this.pid) return;
    const want = this.owned?.id ?? '';
    if (want === this.lastMirror) return;
    this.lastMirror = want;
    try { await this.b.setPlayerMetadata({ [KEY.playerChar]: want }); } catch { this.lastMirror = null; }
  }

  async refreshParty() {
    this.party = await this.b.getParty().catch(() => []);
    this.emit();
  }

  say(msg: string, variant: NotifyVariant = 'DEFAULT') {
    void this.b.notify(msg, variant).catch(() => {});
  }

  // ---------- Schreiben ----------

  /** Einziger Weg zu setRoomMetadata: prüft Größe, schreibt Teil-Update, aktualisiert den Zustand. */
  private async write(update: Record<string, unknown>): Promise<boolean> {
    const cur = await this.b.getRoomMetadata();
    const c = checkSize(cur, update);
    if (!c.ok) {
      this.say(`Speicher voll (${c.size} von ${c.limit} Byte). Änderung abgelehnt.`, 'ERROR');
      return false;
    }
    try {
      await this.b.setRoomMetadata(update);
    } catch {
      this.say('Speichern fehlgeschlagen.', 'ERROR');
      return false;
    }
    this.ingest(applyUpdate(cur, update));
    return true;
  }

  private async fresh(id: string): Promise<Character | null> {
    const meta = await this.b.getRoomMetadata();
    return this.decode(id, meta[KEY.char(id)]);
  }

  private deny(msg = 'Keine Berechtigung.') { this.say(msg, 'ERROR'); return false; }

  /**
   * Ändert einen Charakter. Spieler nur den eigenen, und nur LP, Credits, Geistesblitzpunkte,
   * Fertigkeitswerte und Gegenstände (nicht Name, Porträt, Fertigkeitsliste, Begabungswerte, LP-Maximum).
   */
  async editChar(id: string, mutate: (c: Character) => void): Promise<boolean> {
    if (!this.canEdit(id)) return this.deny();
    const cur = await this.fresh(id);
    if (!cur) return this.deny('Charakter nicht gefunden.');
    if (!this.isGM && cur.owner !== this.pid) return this.deny();
    const draft: Character = structuredClone(cur);
    mutate(draft);
    const next = sanitizeCharacter({ ...draft, id });
    if (!next) return this.deny('Ungültige Daten.');
    if (!this.isGM) {
      const talents = defaultTalents();
      for (const k of CATS) {
        const t = cur.talents[k];
        talents[k] = { value: t.value, gbpMax: t.gbpMax, gbp: Math.min(t.gbpMax, Math.max(0, next.talents[k].gbp)) };
      }
      const allowed: Character = {
        ...cur,
        lp: Math.min(cur.lpMax, next.lp),
        gold: next.gold,
        talents,
        skills: cur.skills.map((s) => ({ ...s, value: next.skills.find((x) => x.name === s.name)?.value ?? s.value })),
        items: next.items,
      };
      return this.write({ [KEY.char(id)]: encodeChar(allowed) });
    }
    return this.write({ [KEY.char(id)]: encodeChar(next) });
  }

  setSkillValue(id: string, skill: string, value: unknown) {
    const v = clampSkillValue(value);
    if (v === null) { this.emit(); return Promise.resolve(false); }
    return this.editChar(id, (c) => { const s = c.skills.find((x) => x.name === skill); if (s) s.value = v; });
  }
  addSkill(id: string, name: string, value: unknown, cat: unknown = 'handeln') {
    if (!this.isGM) return Promise.resolve(this.deny());
    const n = sanitizeText(name, CONFIG.limits.skillNameLength);
    const v = clampSkillValue(value);
    if (!n || v === null) return Promise.resolve(false);
    return this.editChar(id, (c) => { c.skills = sanitizeSkills([...c.skills, { name: n, value: v, cat: sanitizeCat(cat) }]); });
  }
  removeSkill(id: string, name: string) {
    if (!this.isGM) return Promise.resolve(this.deny());
    return this.editChar(id, (c) => { c.skills = c.skills.filter((s) => s.name !== name); });
  }
  /** Nur GM */
  setTalentValue(id: string, cat: Cat, value: unknown) {
    if (!this.isGM) return Promise.resolve(this.deny());
    const v = clampSkillValue(value);
    if (v === null) { this.emit(); return Promise.resolve(false); }
    return this.editChar(id, (c) => { c.talents[cat].value = v; });
  }
  setLp(id: string, lp: unknown) {
    const v = clampInt(lp, 0, 1_000_000);
    if (v === null) { this.emit(); return Promise.resolve(false); }
    return this.editChar(id, (c) => { c.lp = Math.min(c.lpMax, v); });
  }
  /** Geistesblitzpunkt ausgeben (-1) oder zurückholen (+1). */
  adjustGbp(id: string, cat: Cat, delta: number) {
    return this.editChar(id, (c) => { c.talents[cat].gbp = Math.min(c.talents[cat].gbpMax, Math.max(0, c.talents[cat].gbp + delta)); });
  }
  setGold(id: string, gold: unknown) { return this.editChar(id, (c) => { c.gold = clampGold(gold); }); }

  private static addTo(items: Item[], name: string, qty: unknown, max: number, iconRaw?: unknown) {
    const icon = sanitizeItemIcon(iconRaw);
    const n = sanitizeText(name, CONFIG.limits.itemNameLength);
    if (!n) return;
    const q = clampQty(qty);
    const same = items.find((i) => nameKey(i.key) === nameKey(n));
    if (same) { same.qty = clampQty(same.qty + q); if (icon) same.icon = icon; }
    else if (items.length < max) items.push({ key: n, qty: q, ...(icon ? { icon } : {}) });
  }

  addItem(id: string, name: string, qty: unknown, icon?: unknown) {
    return this.editChar(id, (c) => Store.addTo(c.items, name, qty, CONFIG.limits.maxItems, icon));
  }
  /** Eigenes Icon setzen; ohne gültigen Namen gilt wieder das Icon des Gegenstandstyps. */
  private static setIcon(items: Item[], key: string, iconRaw: unknown) {
    const target = items.find((i) => i.key === key);
    if (!target) return;
    const icon = sanitizeItemIcon(iconRaw);
    if (icon) target.icon = icon; else delete target.icon;
  }
  /** Ausrüstung anlegen oder ablegen. */
  setItemWorn(id: string, key: string, worn: boolean) {
    return this.editChar(id, (c) => setWorn(this.catalog, c.items, key, worn));
  }
  setItemIcon(id: string, key: string, icon: unknown) {
    return this.editChar(id, (c) => Store.setIcon(c.items, key, icon));
  }
  setItemQty(id: string, item: number | string, qty: unknown) {
    return this.editChar(id, (c) => {
      const target = typeof item === 'number' ? c.items[item] : c.items.find((i) => i.key === item);
      if (target) target.qty = clampQty(qty);
    });
  }
  removeItem(id: string, item: number | string) {
    return this.editChar(id, (c) => {
      const index = typeof item === 'number' ? item : c.items.findIndex((i) => i.key === item);
      if (index >= 0) c.items.splice(index, 1);
    });
  }

  /** Nur GM (editChar erzwingt das für Name/Spieler nicht, daher hier explizit). */
  async rename(id: string, name: string, player: string) {
    if (!this.isGM) return this.deny();
    const n = sanitizeText(name, CONFIG.limits.nameLength);
    if (!n) return false;
    return this.editChar(id, (c) => { c.name = n; c.player = sanitizeText(player, CONFIG.limits.playerLength); });
  }

  // ---------- Gruppe ----------

  /** Gruppeninventar: GM und jeder Spieler mit Charakter. */
  async editGroup(mutate: (g: Group) => void): Promise<boolean> {
    if (!this.canEditGroup) return this.deny();
    const meta = await this.b.getRoomMetadata();
    const draft = decodeGroup(meta[KEY.group]);
    mutate(draft);
    return this.write({ [KEY.group]: encodeGroup(sanitizeGroup(draft)) });
  }
  setGroupGold(gold: unknown) { return this.editGroup((g) => { g.gold = clampGold(gold); }); }
  addGroupItem(name: string, qty: unknown, icon?: unknown) {
    return this.editGroup((g) => Store.addTo(g.items, name, qty, CONFIG.limits.maxGroupItems, icon));
  }
  setGroupItemIcon(key: string, icon: unknown) {
    return this.editGroup((g) => Store.setIcon(g.items, key, icon));
  }
  setGroupItemQty(item: number | string, qty: unknown) {
    return this.editGroup((g) => {
      const target = typeof item === 'number' ? g.items[item] : g.items.find((i) => i.key === item);
      if (target) target.qty = clampQty(qty);
    });
  }
  removeGroupItem(item: number | string) {
    return this.editGroup((g) => {
      const index = typeof item === 'number' ? item : g.items.findIndex((i) => i.key === item);
      if (index >= 0) g.items.splice(index, 1);
    });
  }

  // ---------- Besitz ----------

  async claim(id: string): Promise<boolean> {
    if (this.isGM) return this.deny();
    if (this.owned) return this.deny('Du hast schon einen Charakter.');
    const cur = await this.fresh(id);
    if (!cur) return this.deny('Charakter nicht gefunden.');
    if (cur.owner && cur.owner !== this.pid) return this.deny('Schon vergeben.');
    const ok = await this.write({ [KEY.char(id)]: encodeChar({ ...cur, owner: this.pid, ownerName: sanitizeText(this.pname, CONFIG.limits.playerLength) }) });
    if (!ok) return false;
    const check = await this.fresh(id); // Wer zuletzt schrieb, gewinnt: prüfen
    if (check?.owner !== this.pid) return this.deny('Schon vergeben.');
    return true;
  }

  async release(): Promise<boolean> {
    const mine = this.owned;
    if (!mine) return false;
    const cur = await this.fresh(mine.id);
    if (!cur || cur.owner !== this.pid) return this.deny();
    return this.write({ [KEY.char(mine.id)]: encodeChar({ ...cur, owner: '', ownerName: '' }) });
  }

  async setOwner(id: string, ownerId: string, ownerName: string): Promise<boolean> {
    if (!this.isGM) return this.deny();
    const cur = await this.fresh(id);
    if (!cur) return this.deny('Charakter nicht gefunden.');
    // Spieler besitzt höchstens einen Charakter
    const update: Record<string, unknown> = {};
    if (ownerId) {
      for (const c of this.chars.values()) {
        if (c.id !== id && c.owner === ownerId) update[KEY.char(c.id)] = encodeChar({ ...c, owner: '', ownerName: '' });
      }
    }
    update[KEY.char(id)] = encodeChar({ ...cur, owner: sanitizeText(ownerId, 64), ownerName: sanitizeText(ownerName, CONFIG.limits.playerLength) });
    return this.write(update);
  }

  // ---------- GM ----------

  async createChar(name: string): Promise<boolean> {
    if (!this.isGM) return this.deny();
    const n = sanitizeText(name, CONFIG.limits.nameLength);
    if (!n) return false;
    const id = makeId(n, new Set(this.chars.keys()));
    const fresh = sanitizeCharacter({ id, name: n });
    if (!fresh) return false;
    const ok = await this.write({ [KEY.char(id)]: encodeChar(fresh) });
    if (ok) this.viewId = id;
    this.emit();
    return ok;
  }

  async deleteChar(id: string): Promise<boolean> {
    if (!this.isGM) return this.deny();
    return this.write({ [KEY.char(id)]: undefined });
  }

  // ---------- Passwort für den SL-Bereich ----------

  private static readonly UNLOCK_KEY = `${CONFIG.namespace}/gm-unlocked`;
  private static recallUnlock(): string {
    try { return sessionStorage.getItem(Store.UNLOCK_KEY) ?? ''; } catch { return ''; }
  }
  private rememberUnlock(lock: string) {
    this.gmUnlockedFor = lock;
    try { sessionStorage.setItem(Store.UNLOCK_KEY, lock); } catch { /* ohne Speicher gilt es bis zum Neuladen */ }
  }
  /** SL-Bereich offen: kein Passwort gesetzt oder in dieser Sitzung für genau dieses Passwort entsperrt. */
  get gmOpen(): boolean { return this.isGM && (!this.gmLock || this.gmUnlockedFor === this.gmLock); }

  async unlockGm(password: string): Promise<boolean> {
    if (!this.isGM || !(await verifyPassword(password, this.gmLock))) return false;
    this.rememberUnlock(this.gmLock);
    this.emit();
    return true;
  }
  lockGm() { this.rememberUnlock(''); this.emit(); }

  /** Passwort festlegen oder ändern. Leer entfernt es. Nur im offenen SL-Bereich. */
  async setGmPassword(password: string): Promise<boolean> {
    if (!this.gmOpen) return this.deny();
    if (password && password.length < LOCK_MIN_LENGTH) { this.say(`Mindestens ${LOCK_MIN_LENGTH} Zeichen.`, 'ERROR'); return false; }
    const lock = password ? await hashPassword(password) : '';
    this.rememberUnlock(lock || DEFAULT_GM_LOCK);
    return this.write({ [KEY.gmLock]: lock || undefined });
  }

  async setCheck(patch: Partial<Check>): Promise<boolean> {
    if (!this.isGM) return this.deny();
    const next = decodeCheck(encodeCheck({ ...this.check, ...patch }));
    return this.write({ [KEY.check]: encodeCheck(next) });
  }

  /** "Neuer Abend": alle Geistesblitzpunkte aller Charaktere auf das Maximum. */
  async newEvening(): Promise<boolean> {
    if (!this.isGM) return this.deny();
    const meta = await this.b.getRoomMetadata();
    const update: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(meta)) {
      if (!k.startsWith(KEY.charPrefix)) continue;
      const c = decodeChar(k.slice(KEY.charPrefix.length), v);
      if (!c) continue;
      for (const cat of CATS) c.talents[cat].gbp = c.talents[cat].gbpMax;
      update[k] = encodeChar(c);
    }
    if (Object.keys(update).length === 0) return false;
    return this.write(update);
  }

  /** Namen der Einträge, die beim Import vorhandene überschreiben würden. */
  importConflicts(res: ImportResult): string[] {
    const names = res.characters.filter((c) => this.chars.has(c.id)).map((c) => c.name);
    if (res.group && this.groupExists) names.push('Gruppe');
    return names;
  }

  /** Gegenstände, die der Katalog nicht kennt, werden als eigene (Name) gespeichert, damit nie eine rohe ID erscheint. */
  private resolveImportKeys(items: Item[], res: ImportResult) {
    const byId = new Map(res.items.map((i) => [i.id, i]));
    return items.map((it) => {
      const info = byId.get(it.key);
      return info && !this.catalog.byId.has(info.id) ? { ...it, key: info.name } : it;
    });
  }

  async importChars(res: ImportResult): Promise<boolean> {
    if (!this.isGM) return this.deny();
    const update: Record<string, unknown> = {};
    for (const raw of res.characters) {
      const c = sanitizeCharacter(raw);
      if (!c) continue;
      const old = this.chars.get(c.id);
      update[KEY.char(c.id)] = encodeChar({ ...c, items: this.resolveImportKeys(c.items, res), owner: old?.owner ?? '', ownerName: old?.ownerName ?? '' });
    }
    if (res.group) {
      const g = sanitizeGroup(res.group);
      update[KEY.group] = encodeGroup({ ...g, items: this.resolveImportKeys(g.items, res) });
    }
    if (Object.keys(update).length === 0) return false;
    return this.write(update);
  }

  // ---------- Würfeln ----------

  rollSkill(id: string, skillName: string): Promise<LogEntry | null> {
    const s = this.chars.get(id)?.skills.find((x) => x.name === skillName);
    return s ? this.perform(id, { label: s.name, value: s.value, cat: s.cat }) : Promise.resolve(null);
  }

  rollTalent(id: string, cat: Cat): Promise<LogEntry | null> {
    const c = this.chars.get(id);
    if (!c) return Promise.resolve(null);
    const label = CONFIG.talents.find((t) => t.key === cat)?.label ?? cat;
    return this.perform(id, { label: `Begabung: ${label}`, value: c.talents[cat].value, cat });
  }

  rollWeapon(id: string, key: string): Promise<LogEntry | null> {
    const c = this.chars.get(id);
    const action = c && this.weapons(c).find((w) => w.key === key);
    if (!action) return Promise.resolve(null);
    return this.perform(id, { label: action.label, value: action.dice, cat: action.cat, damage: action.damage, weaponClass: action.weaponClass, modifier: action.modifier, attack: action.attack });
  }

  private async perform(id: string, spec: RollSpec, opts: { bonus?: number; target?: number; reroll?: boolean } = {}): Promise<LogEntry | null> {
    if (!this.canEdit(id)) { this.deny(); return null; }
    const c = this.chars.get(id);
    if (!c) return null;
    const diff = difficultyByKey(this.check.difficulty) ?? difficultyByKey(CONFIG.defaultDifficulty)!;
    const bonus = opts.bonus ?? this.check.bonus;
    const target = opts.target ?? diff.target;
    const natural = rollD100();
    const { total, outcome } = evaluate({ natural, skill: spec.value + (spec.modifier ?? 0), bonus, target });
    const entry: LogEntry = { ts: Date.now(), char: c.name, skill: sanitizeText(spec.label, CONFIG.limits.labelLength), natural, value: spec.value, bonus, total, target, outcome };
    if (spec.modifier) entry.modifier = spec.modifier;
    if (spec.attack) {
      entry.attack = true;
      entry.weaponClass = spec.weaponClass ?? 1;
      entry.damage = isSuccess(outcome) ? rollDamage(entry.weaponClass) : 0;
    }
    if (opts.reroll) entry.reroll = true;
    this.last = { charId: id, entry, cat: spec.cat, damage: spec.damage ?? '', reroll: !!opts.reroll };
    this.emit();
    await this.b.broadcast(ROLL_CHANNEL, encodeLogEntry(entry)).catch(() => {});
    await this.appendLog(entry);
    // Ein Neuwurf behält den Bonus des ersten Wurfs; zurückgesetzt wird nur nach dem ersten Wurf
    if (!opts.reroll && entry.bonus !== 0) await this.resetBonus();
    return entry;
  }

  /** Darf der letzte eigene Wurf per Geistesblitz wiederholt werden? */
  get canRerollLast(): boolean {
    const l = this.last;
    const c = l && this.chars.get(l.charId);
    return !!l && !!c && this.canEdit(l.charId) && canReroll(l.entry.outcome, c.talents[l.cat].gbp, l.reroll);
  }

  /** Geistesblitz: 1 Punkt der passenden Begabung ausgeben, gleicher Zielwert und Bonus noch einmal würfeln. */
  async reroll(): Promise<LogEntry | null> {
    const l = this.last;
    if (!l || !this.canEdit(l.charId)) { this.deny(); return null; }
    const cur = await this.fresh(l.charId);
    if (!cur || !canReroll(l.entry.outcome, cur.talents[l.cat].gbp, l.reroll)) return null;
    if (!(await this.adjustGbp(l.charId, l.cat, -1))) return null;
    const e = l.entry;
    return this.perform(l.charId, { label: e.skill, value: e.value, cat: l.cat, damage: l.damage, weaponClass: e.weaponClass, modifier: e.modifier, attack: e.attack }, { bonus: e.bonus, target: e.target, reroll: true });
  }

  private async appendLog(entry: LogEntry) {
    const meta = await this.b.getRoomMetadata();
    const log = [...decodeLog(meta[KEY.log]), entry];
    // Bei Platzmangel zuerst die ältesten Einträge verwerfen
    while (log.length > 0) {
      const update = { [KEY.log]: encodeLog(log) };
      if (checkSize(meta, update).ok) {
        await this.write(update);
        return;
      }
      log.shift();
    }
    this.say('Speicher voll: Wurf nicht protokolliert.', 'WARNING');
  }

  /** Automatischer Bonus-Reset nach einem Wurf (einziger Schreibweg für Nicht-GMs auf den Check). */
  private async resetBonus() {
    const meta = await this.b.getRoomMetadata();
    const cur = decodeCheck(meta[KEY.check]);
    if (cur.bonus === 0) return;
    await this.write({ [KEY.check]: encodeCheck({ difficulty: cur.difficulty, bonus: 0 }) });
  }

  private onRollMessage(data: unknown) {
    const e = decodeLogEntry(data);
    if (!e) return;
    const variant: Record<Outcome, NotifyVariant> = { crit: 'SUCCESS', success: 'SUCCESS', fail: 'WARNING', fumble: 'ERROR' };
    this.say(`${e.char}: ${e.skill} ${e.total}${this.gmOpen ? ' / ' + e.target : ''}. ${OUTCOME_LABEL[e.outcome]}${e.attack ? ' · ' + damageText(e) : ''}${e.reroll ? ' (Geistesblitz)' : ''}`, variant[e.outcome]);
  }
}
