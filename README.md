# Charakterblatt

Owlbear-Rodeo-2.0-Erweiterung: Charakterblatt mit eingebautem Würfeln (W100 + Skill + Rollenspiel-Bonus), animierten Porträts im Inventar, 3D-Würfeln und gemeinsamem Inventar im monochromen Raumschiff-Interface.

Bereiche: **Würfeln** (drei Begabungsspalten mit Würfel-Kacheln, Fertigkeiten, Kampfaktionen und eigenes Ergebnis), **Inventar** (eigene Gegenstände und animiertes Porträt, gemeinsame Gegenstände live im Raum), **SL** (nur Spielleiter, inklusive Würfelprotokoll). Das Fenster ist 960 × 640 px groß (`public/manifest.json`, `action.width/height`) und funktioniert bis ca. 380 px Breite herunter (Leiste unten, eine Spalte).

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

Beim ersten Aufruf von Version 2.3 durch den SL werden alle fünf im Vault als Helden geführten Charaktere ergänzt: Aren, Cosmo, Elara Vex, Scoria und Roger. Vorhandene Blätter, Spielerzuweisungen und Mengen bleiben erhalten. Belegte fehlende Inventargegenstände werden ergänzt, dokumentiert verbrauchte Einträge entfernt. Die Gruppenliste wird ebenfalls einmalig abgeglichen. Danach werden normale Inventaränderungen live gespeichert.

Bereich "SL", Abschnitt "Import":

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
- Porträts liegen in `public/portraits/<datei>` (nur `[a-z0-9._-]`). Die fünf mitgelieferten Charaktere haben GIF-Loops (`*-loop.gif`) und statische Ersatzbilder. Scorias Loop stammt aus der bereitgestellten GIF-Datei. Aren, Cosmo, Elara und Roger nutzen animierte Ausschnitte der bestehenden Illustrationen.

## Inventarstand der Kampagne

Abgleich mit `01 Atlas/Helden`, `01 Atlas/Figuren/Roger.md`, `01 Atlas/Gegenstände`, den Spieler-App-Beständen sowie den gespielten Sitzungsprotokollen 1–11 im Vault. Nicht bezifferte Funde werden ohne erfundene Einzelmengen geführt. Die Schiffe C-2 und F-1, eingelagerten T-2 / T-1-Teile und das MG stammen aus Session 11. Die Echse liegt noch am T-1-Wrack, der Hund wurde in Session 6 erworben, sein späterer Verbleib ist offen. Der Servoschädel von Scoria wird entsprechend der neueren Bezeichnung als Patient 213 geführt. Cosmos Schrotflinte und Scorias Gehstock sind ohne erfundenen Angriffswert erfasst.

Die verwendeten Verbrauchsgüter Chronostein, Betäubungsmittel, Abführmittel sowie die abgegebenen Heilmittel werden nicht als verfügbar hinzugefügt. Die Gruppe besitzt laut C-2-Notiz keine losen Schiffsbomben mehr. Nicht belegte Käufe, nur geliehene Ausrüstung, ungespielte Beutelisten und bisher nicht geborgene Schiffe bzw. unbekannte Restmengen werden nicht als gesicherter Bestand geführt. Die Fußsalbe und Kräuter sind wegen ihres unklaren Restbestands nicht neu erfasst. Der Abgleich basiert auf den im Vault abgelegten Sitzungsprotokollen.

## Würfeln, Geistesblitz, Neuer Abend

- Fertigkeiten, Begabungen und Kampfaktionen (Gegenstände mit Würfelwert) sind antippbar. Die Kampfaktionen zeigen Würfelwert und Schaden mit kurzen allgemeinen Bezeichnungen. Würfelregeln wie bisher (W100 + Wert + Bonus gegen Ziel, Crit 96–100, Patzer 1–5).
- Geistesblitz: Nach einem eigenen normalen Misserfolg (kein Patzer) bietet die Ergebniskarte "Geistesblitz · neu würfeln", sofern die zugehörige Begabung (Fertigkeit: ihre Kategorie, Waffe: Handeln) noch einen Punkt hat. Verbraucht 1 Punkt, gleiches Ziel und gleicher Bonus, im Protokoll mit Marke "Geistesblitz". Ein Neuwurf kann nicht erneut gewürfelt werden. Regel: `canReroll` in `src/dice.ts`.
- "Neuer Abend" (SL) setzt die Geistesblitzpunkte aller Charaktere auf ihr Maximum.
- Spieler ändern bei ihrem Charakter Geistesblitzpunkte, Fertigkeitswerte (über "Bearbeiten") und Gegenstände. GM und Spieler mit Charakter pflegen gemeinsam die Gruppe. Änderungen werden über `OBR.room.onMetadataChange` empfangen.
- W100-Würfe werden für alle Clients zusätzlich als zwei rollende 3D-Zehnseiter über der Karte angezeigt (00 + 0 = 100). Die Animation zeigt den bereits berechneten W100-Wert. Eine Hintergrundseite empfängt die Würfe per Broadcast und öffnet kurz einen transparenten Vollbild-Modal.

## Konfiguration ändern

Alles in `src/config.ts`: Schwierigkeitsstufen und Zielwerte, Bonus-Stufen, Krit-/Patzerbereich, Länge des Protokolls, Begabungen, Metadata-Limit, Warnschwelle, Skill-Grenzen, Längen- und Mengenlimits. Die Würfelregeln selbst stehen in `src/dice.ts`.

## Sicherheitshinweis

Owlbear erzwingt Rechte nicht serverseitig. Die Prüfung von Rolle und Besitz (Spieler dürfen nur ihren eigenen Charakter ändern, nur der GM setzt Schwierigkeit und Bonus) passiert im Client-Code. Das schützt vor Versehen, nicht vor jemandem, der den eigenen Browser manipuliert. Eingaben aus Metadata und Import gelten als unvertrauenswürdig und werden beim Lesen und vor dem Schreiben bereinigt.
