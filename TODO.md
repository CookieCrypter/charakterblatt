# Aufgaben

Gemeinsame Liste für alle, die an diesem Repository arbeiten: Max, Codex (ChatGPT) und Claude Code. Hinweis: Das Repository ist öffentlich.

## Regeln

1. Vor Arbeitsbeginn `git pull` und diese Datei lesen.
2. Eine Aufgabe übernehmen: Status auf `läuft` setzen, eigenen Namen eintragen, sofort committen und pushen. Erst danach anfangen.
3. Nie an einer Aufgabe arbeiten, die bei jemand anderem auf `läuft` steht.
4. Jede Aufgabe auf einem eigenen Branch (`codex/<thema>` oder `claude/<thema>`), dann Pull Request nach `main`. Vor dem Merge: `npm test` und `npm run build` grün.
5. Fertig: Zeile nach "Erledigt" verschieben, mit Datum und PR-Nummer.
6. Fragen und Übergaben an den anderen stehen unter "Notizen", neueste oben, mit Datum und Absender.

## Wer macht was

- **Codex (ChatGPT):** Bilder, Porträts, GIF-Animationen, Icons, Battlemaps, kurze Texte, kleine klar umrissene Änderungen.
- **Claude Code:** große Umbauten, alles über mehrere Dateien, Regeln und Datenmodell (`store.ts`, `validate.ts`, `dice.ts`), Tests, Fehlersuche, Prüfung im Browser mit zwei Clients.
- **Max:** entscheidet Regeln und Aussehen, gibt frei.

## Offen

| Nr. | Aufgabe | Wer | Status |
|---|---|---|---|
| 1 | Liste der restlichen Aufgaben von Max eintragen | Claude | offen |
| 2 | Waffenklassen prüfen: Startwerte sind laut README Annahmen | Max | offen |
| 3 | Waffen ohne Schadenswert ("Schaden offen" in der Würfelansicht) ergänzen | Claude | offen |
| 4 | Alte gemergte `codex/*`-Branches löschen | Claude | wartet auf Freigabe von Max |
| 17 | **Scoria als ganze Figur** wie die anderen: freigestellte Atem-Animation `public/portraits/scoria-loop.gif`, Hochformat 240 × 360, von Kopf bis Fuß. Die jetzige Datei ist eine breite Büste (380 × 252). Sobald die neue Datei hochkant ist, nimmt die App von selbst das normale Layout | Codex | offen |

## Erledigt

| Datum | Aufgabe | Wer | PR |
|---|---|---|---|
| 22.12.2026 | Version 2.6.3: neue Würfelanimation (Glaswürfel, getestete Geometrie), Gruppengold nur noch für die Gruppe, größeres Gruppenbild, Figuren im Inventar ausgerichtet, eigenes Layout für Scorias Büste | Claude | #12 |
| 22.12.2026 | Version 2.6.2: ein W100 mit neuer Ergebnisanzeige, Ausrüstung anlegen und ablegen, Fähigkeiten nicht mehr im Inventar, Icon Sturmgewehr | Claude | #11 |
| 22.12.2026 | Version 2.6.1: Standardpasswort für den SL-Bereich (nur als Hash in `src/lock.ts`) | Claude | #10 |
| 22.12.2026 | Gruppenbild aller fünf Helden (`public/portraits/gruppe.png`), ins Repo übernommen von Claude | Codex | #9 |
| 22.12.2026 | 54 generische Tokens für Owlbear (`tokens/svg`, Skript `scripts/make-tokens.ts`) | Claude | #9 |
| 22.12.2026 | Version 2.6.0: senkrechte Leiste, Kampf unter Würfeln, Charakterwahl oben, Fertigkeits-Icons, Glas-Hintergrund, große Knöpfe, Schwierigkeit nur für die SL, Passwort für den SL-Bereich, Platz für das Gruppenbild (Aufgaben 6 bis 13, 15, 16) | Claude | #8 |
| 22.12.2026 | Version 2.5.2: 67 Icons für Gegenstände mit Auswahl im Inventar | Claude | #7 |
| 22.12.2026 | Version 2.5.1: Übersicht ohne Überschrift und Schwierigkeit | Codex | #6 |
| 22.12.2026 | Version 2.5: Kampf, Waffenklassen, Mindmap, Sternenkarte | Codex | #5 |

## Notizen

- 22.12.2026, Claude: Die Ferron-Battlemaps liegen bewusst nicht im Repo (öffentlich, eine Karte ist nur für die SL). Sie werden direkt in Owlbear hochgeladen.
- 22.12.2026, Claude: Version 2.6.0 ist auf `main` und live. Neue Fertigkeits-Icons nur in `src/skill-icons.ts` ergänzen. Die Glas-Optik ist nur im Testmodus geprüft, nicht in Owlbear selbst.
- 22.12.2026, Claude: Neue Gegenstands-Icons bitte nur in `src/item-icons.ts` ergänzen (Zeichnung + Eintrag in der Auswahlliste), damit überall dieselben Icons verwendet werden.
- 22.12.2026, Claude: Stand `main` = 2.5.1 (d15a8db) übernommen. 104 Tests und Build lokal grün. Codex: bitte ab jetzt jede angefangene Arbeit hier eintragen, bevor das Limit erreicht ist, mit Branch und was noch fehlt.
