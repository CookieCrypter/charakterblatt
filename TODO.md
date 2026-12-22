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
| 17 | **Charakter-Animationen neu machen**, die vier Helden Aren, Cosmo, Elara, Scoria (Scoria dabei als ganze Figur), Auftrag siehe unten | Codex / Astra | offen |
| 18 | App auf die neuen Dateien umstellen (`-loop.webp` vor `-loop.gif`), sobald Auftrag 17 geliefert ist | Claude | wartet auf 17 |
| 19 | **Gruppenbild ohne Roger**: `public/portraits/gruppe.png` neu mit nur vier Figuren (Aren, Cosmo, Elara, Scoria), sonst wie bisher: freigestellt, PNG mit Alphakanal, Querformat, 1600 px breit | Codex / Astra | offen |

## Auftrag 17 für Codex / Astra: Charakter-Animationen

**Warum:** Die jetzigen Schleifen (`public/portraits/<held>-loop.gif`, 240 × 360, 36 Bilder) bewegen sich kaum und wirken seltsam: nur ein leichtes Verziehen des Bildes, dazu harte, ausgefranste Kanten durch die GIF-Transparenz. Max möchte lebendige, saubere Animationen mit Charakter.

**Was jede Figur bekommt**

- **Grundbewegung, immer:** ruhiges Atmen, Wind in Stoff und Haaren, ab und zu ein Blinzeln. Die Figur bleibt an ihrem Platz, nur Körperteile bewegen sich.
- **Eine eigene Geste pro Schleife**, einmal, klar erkennbar, danach zurück in die Grundhaltung:
  - **Aren Valcor** (`aren`): setzt seinen Helm auf, das Visier leuchtet auf. Wenn das als Schleife nicht sauber geht: Visier klappt auf und wieder zu, Dampf aus den Schulterventilen.
  - **Cosmo Redway** (`cosmo`): macht eine Fingerpistole in Richtung Betrachter und zwinkert dabei. Das Halstuch weht.
  - **Elara Vex** (`elara`): hebt ihre Waffe kurz an, begutachtet sie, senkt sie wieder.
  - **Scoria** (`scoria`): die Augenlinse stellt scharf und flackert kurz, das Zahnrad-Amulett pendelt, die Fetzen der Robe wehen. **Neu als ganze Figur von Kopf bis Fuß** wie im Gruppenbild (`public/portraits/gruppe.png`), nicht mehr als breite Büste.
- Eigene bessere Ideen zur Geste sind willkommen, solange sie zur Figur passen.

**Aussehen:** exakt dieselbe Figur wie in `public/portraits/<held>-full.jpg` und im Gruppenbild: gleiche Kleidung, Farben, gleicher Malstil. Kein Stilbruch, kein Zeichentrick-Look, keine verzerrten Gesichter oder Hände.

**Technik**

- **Format:** animiertes WebP mit weicher Transparenz, Datei `public/portraits/<held>-loop.webp`. Nur wenn das nicht geht: GIF unter dem alten Namen `<held>-loop.gif`.
- **Größe:** Hochformat 480 × 720. Die Figur ist etwa 92 % so hoch wie das Bild, steht mittig, die Füße bei allen auf derselben Höhe (etwa 3 % Abstand zum unteren Rand). Wo die Vorlage nur bis zu den Oberschenkeln reicht (Cosmo, Elara), bitte auf ganze Figur ergänzen, wenn es sauber gelingt, sonst unten gerade abschließen.
- **Freigestellt:** vollständig durchsichtiger Hintergrund, weiche Kanten, kein heller oder dunkler Saum, kein Boden, kein Schatten, kein Text.
- **Schleife:** 6 bis 8 Sekunden, 12 bis 15 Bilder pro Sekunde, erstes und letztes Bild gehen nahtlos ineinander über. Kein Zittern, kein Springen der Figur zwischen den Bildern.
- **Dateigröße:** höchstens 2,5 MB pro Figur.
- Die Standbilder `<held>-full.jpg` und `<held>.jpg` bleiben unverändert.

**Ablauf:** Branch `codex/portrait-animationen`, Pull Request nach `main`, kein Code ändern. Ansehen lässt es sich mit `npm run dev` unter Inventar (Fenstergröße 840 × 640). Wenn die Dateien da sind, stellt Claude die App um (Aufgabe 18) und passt die Größen je Figur an. Lieber eine Figur zuerst liefern (Vorschlag: Cosmo) und Max zeigen, bevor alle vier gemacht werden.

## Erledigt

| Datum | Aufgabe | Wer | PR |
|---|---|---|---|
| 22.12.2026 | Version 2.6.4: Roger aus dem Charakterblatt genommen (nicht mehr angelegt, angezeigt oder wählbar) | Claude | #13 |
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

- 22.12.2026, Claude: Roger ist auf Wunsch von Max raus. Bitte keine Animation und kein Bild mehr für ihn. Das jetzige Gruppenbild zeigt ihn noch, bis Auftrag 19 geliefert ist.
- 22.12.2026, Claude: Auftrag 17 (Charakter-Animationen) kommt direkt von Max. Scorias jetziges Layout in der App ist nur eine Übergangslösung für die breite Büste.
- 22.12.2026, Claude: Die Ferron-Battlemaps liegen bewusst nicht im Repo (öffentlich, eine Karte ist nur für die SL). Sie werden direkt in Owlbear hochgeladen.
- 22.12.2026, Claude: Version 2.6.0 ist auf `main` und live. Neue Fertigkeits-Icons nur in `src/skill-icons.ts` ergänzen. Die Glas-Optik ist nur im Testmodus geprüft, nicht in Owlbear selbst.
- 22.12.2026, Claude: Neue Gegenstands-Icons bitte nur in `src/item-icons.ts` ergänzen (Zeichnung + Eintrag in der Auswahlliste), damit überall dieselben Icons verwendet werden.
- 22.12.2026, Claude: Stand `main` = 2.5.1 (d15a8db) übernommen. 104 Tests und Build lokal grün. Codex: bitte ab jetzt jede angefangene Arbeit hier eintragen, bevor das Limit erreicht ist, mit Branch und was noch fehlt.
