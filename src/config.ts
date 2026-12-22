/**
 * Zentrale Konfiguration. Hier werden Würfelregeln, Limits und Namen geändert.
 */
export const CONFIG = {
  /** Namespace für Room- und Player-Metadata */
  namespace: 'com.max.charsheet',

  /** Schwierigkeitsstufen (Zielwert für den Gesamtwurf). Reihenfolge = Anzeige. */
  difficulties: [
    { key: 'leicht', label: 'Leicht', target: 80 },
    { key: 'normal', label: 'Normal', target: 100 },
    { key: 'schwer', label: 'Schwer', target: 120 },
    { key: 'sehr-schwer', label: 'Sehr schwer', target: 140 },
    { key: 'fast-unmoeglich', label: 'Fast unmöglich', target: 150 },
  ],
  defaultDifficulty: 'normal',

  /** Rollenspiel-Bonus, vom Spielleiter gesetzt */
  bonuses: [-20, -15, -10, -5, 5, 10, 15, 20],

  /** Natürlicher Wurf (nur der W100) >= crit.min: kritischer Erfolg bei bestandener Probe */
  crit: { min: 96 },
  /** Natürlicher Wurf <= fumble.max: Patzer bei misslungener Probe */
  fumble: { max: 5 },

  /** Anzahl Einträge im Protokoll */
  logLength: 20,

  /** Owlbear-Limit für Room-Metadata in Bytes */
  metadataLimitBytes: 16384,
  /** Ab diesem Füllstand (0..1) erscheint die Warnung */
  warnThreshold: 0.8,

  skill: { min: 1, max: 100 },

  /** Die drei Begabungen (Reihenfolge = Anzeige und Index in der kompakten Kodierung) */
  talents: [
    { key: 'handeln', label: 'Handeln' },
    { key: 'wissen', label: 'Wissen' },
    { key: 'soziales', label: 'Soziales' },
  ],
  talentDefault: { value: 10, gbp: 1, gbpMax: 1 },
  lpDefault: 100,
  lpMax: { min: 1, max: 999 },
  gbpMaxMax: 9,

  /** Größe des Protokoll-Ausschnitts in der Würfeln-Ansicht */
  recentRolls: 8,

  limits: {
    nameLength: 40,
    playerLength: 40,
    skillNameLength: 30,
    /** Beschriftung eines Wurfs im Protokoll (Fertigkeit, Begabung, Waffe) */
    labelLength: 40,
    subtitleLength: 90,
    itemNameLength: 40,
    typeLength: 24,
    slotLength: 24,
    effectLength: 160,
    descLength: 700,
    damageLength: 20,
    diceMax: 100,
    maxSkills: 40,
    maxItems: 40,
    maxGroupItems: 60,
    goldMax: 9_999_999,
    qtyMin: 1,
    qtyMax: 999,
    idMaxLength: 24,
  },
} as const;

export type DifficultyKey = (typeof CONFIG.difficulties)[number]['key'];

export function difficultyByKey(key: string) {
  if (/^target-(0|[1-9]\d{0,2})$/.test(key)) {
    const target = Number(key.split('-')[1]);
    if (target <= 150) return { key, target, label: 'Probe' };
  }
  return CONFIG.difficulties.find((d) => d.key === key);
}
