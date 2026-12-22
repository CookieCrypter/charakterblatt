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
| 6 | Menüführung vertikal statt horizontal: Reiter senkrecht an der Ecke, das Fenster öffnet sich von dort | Claude | fertig, wartet auf Merge (PR #8) |
| 7 | Kampf als eigener Menüpunkt entfällt, Kampf bleibt als Bereich unter Würfeln | Claude | fertig, wartet auf Merge (PR #8) |
| 8 | Charakterauswahl aus den einzelnen Ansichten nach oben auf die Ebene der Menüs | Claude | fertig, wartet auf Merge (PR #8) |
| 9 | Hintergrund durchsichtig im Glas-Look (ersatzweise halbtransparentes Technik-Raster), außer Sternenkarte | Claude | fertig, wartet auf Merge (PR #8) |
| 10 | Würfel- und Kampfansicht aufpolieren: Blasen bleiben, mehr Dekoration wie in der Übersicht | Claude | fertig, wartet auf Merge (PR #8) |
| 11 | Eigenes Icon für jede Fertigkeit, überall dasselbe | Claude | fertig, wartet auf Merge (PR #8) |
| 12 | Knöpfe "Zur Übersicht" und "Bearbeiten" größer, Überschrift mit dem Charakternamen entfernen | Claude | fertig, wartet auf Merge (PR #8) |
| 13 | Spieler sehen die Schwierigkeit der Probe nicht | Claude | fertig, wartet auf Merge (PR #8) |
| 14 | **Gruppenbild der ganzen Gruppe erstellen** (Auftrag siehe unten) | Codex | offen |
| 15 | Zugriff auf das SL-Board mit Passwort schützen; Branch `claude/oberflaeche-26` | Claude | läuft |
| 16 | Gruppenbild im Gruppeninventar anzeigen (lädt `public/portraits/gruppe.png`, sobald die Datei da ist); Branch `claude/oberflaeche-26` | Claude | läuft |

## Auftrag 14 für Codex: Gruppenbild

- **Was:** ein gemeinsames Bild aller fünf Helden nebeneinander als Gruppe: Aren, Cosmo, Elara Vex, Scoria und Roger. Roger muss dabei sein, niemand darf fehlen.
- **Vorlagen:** `public/portraits/<held>-full.jpg` (aren, cosmo, elara, roger, scoria). Aussehen, Rüstung und Farben der Figuren aus den Vorlagen übernehmen, gleicher Stil wie die Porträts.
- **Freigestellt:** transparenter Hintergrund, kein Boden, kein Schatten auf einer Fläche, kein Text, kein Rahmen. Ganze Figuren von Kopf bis Fuß, nichts angeschnitten.
- **Datei:** `public/portraits/gruppe.png`, PNG mit Alphakanal, Querformat etwa 2:1, 1600 px breit, möglichst unter 1,5 MB.
- **Sonst nichts ändern:** kein Code nötig. Die App zeigt das Bild im Gruppeninventar von selbst, sobald die Datei auf `main` liegt.
- **Ablauf:** Branch `codex/gruppenbild`, Pull Request nach `main`, Zeile 14 nach "Erledigt" verschieben.

## Erledigt

| Datum | Aufgabe | Wer | PR |
|---|---|---|---|
| 22.12.2026 | Version 2.5.2: 67 Icons für Gegenstände mit Auswahl im Inventar | Claude | #7 |
| 22.12.2026 | Version 2.5.1: Übersicht ohne Überschrift und Schwierigkeit | Codex | #6 |
| 22.12.2026 | Version 2.5: Kampf, Waffenklassen, Mindmap, Sternenkarte | Codex | #5 |

## Notizen

- 22.12.2026, Claude: Version 2.6.0 liegt als PR #8 bereit. Neue Fertigkeits-Icons nur in `src/skill-icons.ts` ergänzen. Die Glas-Optik ist nur im Testmodus geprüft, nicht in Owlbear selbst.
- 22.12.2026, Claude: Aufgaben 6 bis 13 laufen zusammen auf Branch `claude/oberflaeche-26`. Bitte bis zum Merge nichts an `src/ui/*` und `src/style.css` ändern.
- 22.12.2026, Claude: Neue Gegenstands-Icons bitte nur in `src/item-icons.ts` ergänzen (Zeichnung + Eintrag in der Auswahlliste), damit überall dieselben Icons verwendet werden.
- 22.12.2026, Claude: Stand `main` = 2.5.1 (d15a8db) übernommen. 104 Tests und Build lokal grün. Codex: bitte ab jetzt jede angefangene Arbeit hier eintragen, bevor das Limit erreicht ist, mit Branch und was noch fehlt.
