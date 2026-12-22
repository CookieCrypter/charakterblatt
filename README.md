# Charakterblatt

Owlbear-Rodeo-2.0-Erweiterung: Charakterblatt mit eingebautem Würfeln (W100 mit Fertigkeit und Modifikator), animierten Porträts im Inventar, 3D-Würfeln und gemeinsamem Inventar im monochromen Raumschiff-Interface.

Die Leiste steht senkrecht am linken Rand: oben der gespielte Charakter (die SL wechselt dort zwischen allen), darunter Würfeln, Inventar, Karte und für die SL der Bereich SL. **Würfeln** öffnet die vier Bereiche Handeln, Wissen, Soziales und Kampf als Mindmap. Ein Klick öffnet den Zweig, ein weiterer auf die Mitte würfelt die Begabung. **Kampf** ist ein Bereich unter Würfeln und gruppiert die Aktionen um Athletik. **Inventar** zeigt Ausrüstung und gemeinsame Gegenstände. **Karte** öffnet die integrierte Proxus-Karte aus CookieCrypter/sternenkarte (Stand e13fc58). Freischaltungen bleiben lokal unter `sternenkarte.frei`. Die **SL** steuert die Proben und sieht das Protokoll. Schwierigkeit und Zielwert einer Probe sieht nur die SL, auch in der Ergebniskarte, der Meldung und der Würfelanimation.

Jede Fertigkeit hat ein eigenes Icon. Die Zuordnung steht nur in `src/skill-icons.ts` (`skillIcon`), Fertigkeiten ohne Treffer zeigen das Icon ihrer Begabung.

## Setup

```sh
npm install
npm run dev      # http://localhost:5173/charakterblatt/
npm test         # Vitest
npm run build    # erzeugt dist/
```

## Testmodus (außerhalb von Owlbear)

Ohne Owlbear läuft die App automatisch mit lokalem Backend (Room-Daten in `localStorage`, Sync zwischen Tabs per `BroadcastChannel`). Zwei Tabs verhalten sich wie zwei Spieler:

- Tab 1 (Spielleiter): `http://localhost:5173/charakterblatt/?role=GM&pid=gm&name=Spielleiter`
- Tab 2 (Spieler): `http://localhost:5173/charakterblatt/?role=PLAYER&pid=anna&name=Anna`

Ohne Parameter: Rolle GM, zufällige Player-ID (pro Tab in `sessionStorage`). Zurücksetzen: `localStorage` der Seite leeren.

## Deploy

Push auf `main` startet `.github/workflows/deploy.yml` (npm ci, Tests, Build, GitHub Pages). In den Repo-Einstellungen unter Pages die Quelle "GitHub Actions" wählen. Erreichbar unter https://cookiecrypter.github.io/charakterblatt/. In Owlbear die Erweiterung über `https://cookiecrypter.github.io/charakterblatt/manifest.json` hinzufügen.

## JSON-Import (nur GM)

Beim ersten Aufruf von Version 2.4 durch den SL werden alle vier im Vault als Helden geführten Charaktere ergänzt: Aren, Cosmo, Elara Vex und Scoria. Roger ist seit Version 2.6.4 aus dem Charakterblatt genommen: er wird nicht mehr angelegt, angezeigt oder angeboten, sein Blatt bleibt in bestehenden Räumen aber gespeichert (`RETIRED_HERO_IDS` in `src/catalog.ts`). Vorhandene Blätter, Spielerzuweisungen und Mengen bleiben erhalten. Belegte fehlende Inventargegenstände werden ergänzt, dokumentiert verbrauchte Einträge entfernt. Die Gruppenliste wird ebenfalls einmalig abgeglichen. Danach werden normale Inventaränderungen live gespeichert.

Bereich "SL" → "Verwaltung" → "Import":

- "Aus Repo laden" liest `data/characters.json` aus dem Deployment.
- "Datei wählen" liest eine lokale JSON-Datei.

Schema (`version` 2; Version 1 wird weiter gelesen, fehlende Felder bekommen Standardwerte):

```
{ "version": 2,
  "characters": [ { "id", "name", "subtitle", "portrait", "player", "lp", "lpMax", "gold",
      "talents": { "handeln": { "value", "gbp", "gbpMax" }, "wissen": {…}, "soziales": {…} },
      "skills": [ { "name", "value", "cat" } ],
      "items": [ { "id", "name", "type", "slot", "qty", "effect", "desc", "dice", "damage" } ] } ],
  "group": { "gold", "note", "items": [ …wie oben… ] } }
```

Vorhandene Charaktere mit gleicher ID (und die Gruppe) werden nach Rückfrage überschrieben, der Besitzer bleibt erhalten. Alle Werte werden bereinigt und geklemmt.

## Katalog und Porträts

- In der Room-Metadata (Limit 16 KB) liegen nur Name, Besitzer, Porträt-Dateiname, LP, Credits, Begabungen, Fertigkeiten und Gegenstände als `[ID oder Name, Menge]`. Die Gruppe liegt unter `com.max.charsheet/group`.
- Gegenstandsdetails (Typ, Slot, Effekt, Beschreibung, Würfelwert, Schaden) und der Untertitel kommen aus dem Katalog: jeder Client lädt beim Start `data/characters.json` und schlägt Gegenstände per ID, ersatzweise per Name nach. Was dort fehlt, ist ein eigener Gegenstand (nur Name und Menge). Schlägt das Laden fehl, zeigt die App nur Namen.
- Porträts liegen in `public/portraits/<datei>` (nur `[a-z0-9._-]`). Die vier mitgelieferten Charaktere haben eine animierte Ganzfigur als WebP mit weicher Transparenz (`<held>-loop.webp`, 480 × 720, 80 Bilder, 6,4 Sekunden, je eine eigene Geste). Das Inventar lädt sie zuerst, danach die ältere `<held>-loop.gif`, dann die Standbilder.

## Gold

Das eigene Inventar zeigt über der Liste das Gold des Charakters (änderbar) und das der Gruppe (nur zum Ablesen). Das Gruppeninventar zeigt oben rechts in der Zeile des Umschalters nur das Gold der Gruppe, dort ist es änderbar.

## Ausrüstung anlegen und ablegen

- Angelegte Ausrüstung (Waffen, Rüstung, Kleidung, Artefakte, Schmuck) steht links unter Ausrüstung und erscheint nicht im Inventar. Abgelegte Teile stehen im Inventar mit dem Knopf "Anlegen".
- Je Körperstelle wird nur ein Teil getragen: Wer Kleidung oder Rüstung anlegt, legt das bisherige Teil derselben Stelle ab, es erscheint dann wieder im Inventar. Waffen und Schmuck lassen sich einzeln ablegen. Abgelegte Waffen stehen im Kampf nicht zur Wahl.
- Ohne eigene Angabe gilt der Slot aus dem Katalog (`inventar` = abgelegt). Gespeichert wird die Angabe als viertes Feld des Gegenstands: `[ID oder Name, Menge, Icon oder '', 1 = angelegt | 0 = abgelegt]`.
- Fähigkeiten (Typ `Fähigkeit`) gehören zum Charakter und stehen nicht im Inventar, nur unter Kampf.

## Icons für Gegenstände

- Beim Hinzufügen eines Gegenstands öffnet der Knopf links neben dem Namen die Icon-Auswahl (Waffen, Rüstung, Schmuck, Tiere, Sonstiges). Ein Klick auf das Icon eines vorhandenen Gegenstands ändert es. "Automatisch" nimmt wieder das Icon des Gegenstandstyps.
- Die Zeichnungen und die Auswahlliste stehen in `src/item-icons.ts` (24er Raster, Linien). Neues Icon: Zeichnung in `ITEM_SHAPES` und Eintrag in `ITEM_ICON_GROUPS` ergänzen.
- Gespeichert wird nur der Icon-Name als drittes Feld des Gegenstands: `[ID oder Name, Menge, Icon]`. Unbekannte Namen werden verworfen.

## Inventarstand der Kampagne

Die Inventare berücksichtigen die Heldenblätter, die Spieler-App, die Sitzungsprotokolle 1–11 und vier ergänzende Mitschriften bis 08.12.2026. In Räumen mit Version 2.3 werden die Rüstungsteile zusammengefasst und nur die neuen Funde nachgetragen. Entfernte Altbestände bleiben entfernt.

- Aren hat die leere Schatulle, Cosmo das Metzgermesser. Seine Schrotflinte verwendet Fernkampf oder ersatzweise Handeln. Scorias Gehstock verwendet Waffenkunst-NK, Patient 213 die Servitor-Kontrolle. Schaden wird aus der Waffenklasse berechnet.
- Vier Sauerstofftanks und die Funkhupe gehören zum Gruppenbestand. Das Schiff der Hupe ist ungeklärt. Der Gleiter ist bei der C-2 vermerkt und wird wegen der möglichen Überschneidung mit der F-1 nicht doppelt gezählt.
- Die T-1-Karosse und die Handelswaren wurden verkauft. Das erbeutete MG blieb auf der Plattform. Bereits verabreichte oder verarbeitete Mittel zählen nicht zum Bestand.

## Kampf

- Die Aktion verwendet den aktuellen Wert von `skill`. Zum W100 kommen der Skill, `modifier` der Waffe und der einmalige SL-Modifikator. Ab dem Zielwert trifft der Angriff. Erst dann fällt ein einzelner W10 für den Schaden plus `weaponClass`. Aufklärung und Spinnennetz sind Proben ohne Schaden.
- Unter **Kampf → Bearbeiten** kann die SL Waffenklassen (1–5) und Trefferboni im Raum festlegen. Diese Einstellungen gelten pro Gegenstands-ID. Ein Geistesblitz behält die ursprünglichen Werte. Der auslösende Client würfelt und sendet das Ergebnis einschließlich Schaden.
- Startwerte für nicht eindeutig klassifizierte Waffen sind Annahmen. Klasse 1 umfasst Exoskelett-Fäuste, Toasty, Schwester und Klauen. Klasse 2 gilt für Messer und Stoßklinge, Klasse 3 für das Kurzschwert, Klasse 4 für Laser, Flammenwerfer und Patient 106 sowie Klasse 5 für Raketen und Schrotflinte.

## Würfeln, Geistesblitz, Neuer Abend

- Die SL stellt die Schwierigkeit von 0 bis 150 am Schieberegler ein. Rechts ist schwer. Eine Probe gelingt, wenn W100 + Fertigkeit + SL-Modifikator die Schwierigkeit erreicht oder übertrifft. Eine natürliche 96–100 kennzeichnet einen Erfolg als Krit, eine 1–5 einen Fehlschlag als Patzer. Die Position früherer Regler bleibt erhalten.
- Modifikatoren sind einmalig. Erneutes Antippen deaktiviert eine Vorgabe. Eigene Werte sind zwischen −150 und +150 möglich.
- Geistesblitz: Nach einem eigenen normalen Misserfolg (kein Patzer) bietet die Ergebniskarte "Geistesblitz · neu würfeln", sofern die zugehörige Begabung (Fertigkeit: ihre Kategorie, Waffe: Handeln) noch einen Punkt hat. Verbraucht 1 Punkt, gleiches Ziel und gleicher Bonus, im Protokoll mit Marke "Geistesblitz". Ein Neuwurf kann nicht erneut gewürfelt werden. Regel: `canReroll` in `src/dice.ts`.
- "Neuer Abend" (SL) setzt die Geistesblitzpunkte aller Charaktere auf ihr Maximum.
- Spieler ändern bei ihrem Charakter Geistesblitzpunkte, Fertigkeitswerte (über "Bearbeiten") und Gegenstände. GM und Spieler mit Charakter pflegen gemeinsam die Gruppe. Änderungen werden über `OBR.room.onMetadataChange` empfangen.
- Jeder Wurf wird für alle Clients als ein geworfener W100 über der Karte angezeigt: ein zehnflächiger Glaswürfel, der hineinfliegt, mehrmals aufsetzt und mit dem gewürfelten Wert oben liegen bleibt. Die Ergebnisfläche leuchtet in der Farbe des Ergebnisses. Danach erscheint die Ergebnisanzeige: groß das Gesamtergebnis, darunter Würfel-Icon mit Würfelwert plus Fertigkeits-Icon mit Fertigkeitswert, dazu Erfolg oder Misserfolg. Die Würfelmathematik steht in `src/dice-geometry.ts` und ist getestet (für jeden Wert von 1 bis 100 liegt am Ende die richtige Fläche zur Kamera), das Zeichnen in `src/dice-animation.ts`. Eine Hintergrundseite empfängt die Würfe per Broadcast und öffnet kurz einen transparenten Vollbild-Modal.

## Konfiguration ändern

Alles in `src/config.ts`: Schwierigkeitsstufen und Zielwerte, Bonus-Stufen, Krit-/Patzerbereich, Länge des Protokolls, Begabungen, Metadata-Limit, Warnschwelle, Skill-Grenzen, Längen- und Mengenlimits. Die Würfelregeln selbst stehen in `src/dice.ts`.

## Passwort für den SL-Bereich

- Unter **SL → Verwaltung** legt die SL ein Passwort fest (mindestens 4 Zeichen). Danach fragt der Reiter SL in jeder neuen Sitzung danach. Solange er gesperrt ist, zeigt auch die SL-Ansicht keine Schwierigkeit und keine Zielwerte.
- Ohne eigenes Passwort gilt das Standardpasswort. Sein gesalzener PBKDF2-Wert steht in `src/lock.ts` (`DEFAULT_GM_LOCK`), das Passwort selbst nicht. Ein eigenes Passwort gilt nur für den jeweiligen Raum; wird es entfernt, gilt wieder das Standardpasswort.
- Gespeichert wird nur ein gesalzener PBKDF2-Wert unter `com.max.charsheet/gmlock` in der Room-Metadata, nie das Passwort. Der Wert ist für alle im Raum lesbar: ein kurzes Passwort lässt sich durch Ausprobieren finden.
- Passwort vergessen: den Schlüssel `com.max.charsheet/gmlock` aus der Room-Metadata entfernen (als SL in der Browser-Konsole von Owlbear), danach gilt wieder das Standardpasswort.

## Charakterbilder im Inventar

Die Figuren stehen knapp über der Linie unter "Ausrüstung". Die Größe je Figur regelt `--fig` in `src/style.css` (`.avatar[data-hero=…]`). Breite Bilder (zum Beispiel eine Büste als Ersatzbild) bekommen von selbst ein eigenes Layout: Reiter als Zeile oben, Bild darunter über die ganze Breite.

## Gruppenbild

Das Gruppeninventar zeigt `public/portraits/gruppe.png` (freigestellt, transparenter Hintergrund), sobald die Datei vorhanden ist. Ohne Datei bleibt der Platz leer.

## Tokens für Owlbear

`tokens/svg` enthält 54 generische Tokens (18 Motive, jeweils Freund, Gegner, Neutral) aus dem Icon-Satz der App. Neu erzeugen: `node --experimental-strip-types scripts/make-tokens.ts`. Für Owlbear als PNG mit 512 px und transparentem Hintergrund exportieren (Ordner `tokens/png`, nicht im Repo).

## Sicherheitshinweis

Owlbear erzwingt Rechte nicht serverseitig. Die Prüfung von Rolle und Besitz (Spieler dürfen nur ihren eigenen Charakter ändern, nur der GM setzt Schwierigkeit und Bonus) passiert im Client-Code. Das schützt vor Versehen, nicht vor jemandem, der den eigenen Browser manipuliert. Eingaben aus Metadata und Import gelten als unvertrauenswürdig und werden beim Lesen und vor dem Schreiben bereinigt.
