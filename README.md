# Charakterblatt

Owlbear-Rodeo-2.0-Erweiterung: Charakterblatt mit eingebautem Würfeln (W100 mit Fertigkeit und Modifikator), animierten Porträts im Inventar, 3D-Würfeln und gemeinsamem Inventar im monochromen Raumschiff-Interface.

Bereiche: **Würfeln** (drei Begabungsspalten mit Würfel-Kacheln, Fertigkeiten, Kampfaktionen und eigenes Ergebnis), **Inventar** (eigene Gegenstände und animiertes Porträt, gemeinsame Gegenstände live im Raum), **SL** (nur Spielleiter, inklusive Würfelprotokoll). Das Fenster ist 840 × 640 px groß (`public/manifest.json`, `action.width/height`) und funktioniert bis ca. 380 px Breite herunter (Leiste unten, umschaltbare Kategorien).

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

Beim ersten Aufruf von Version 2.4 durch den SL werden alle fünf im Vault als Helden geführten Charaktere ergänzt: Aren, Cosmo, Elara Vex, Scoria und Roger. Vorhandene Blätter, Spielerzuweisungen und Mengen bleiben erhalten. Belegte fehlende Inventargegenstände werden ergänzt, dokumentiert verbrauchte Einträge entfernt. Die Gruppenliste wird ebenfalls einmalig abgeglichen. Danach werden normale Inventaränderungen live gespeichert.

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
- Porträts liegen in `public/portraits/<datei>` (nur `[a-z0-9._-]`). Die fünf mitgelieferten Charaktere haben GIF-Loops (`*-loop.gif`) und statische Ersatzbilder. Die fünf transparenten Atemanimationen wurden aus freigestellten Varianten der Vorlagen neu erstellt.

## Inventarstand der Kampagne

Die Inventare berücksichtigen die Heldenblätter, die Spieler-App, die Sitzungsprotokolle 1–11 und vier ergänzende Mitschriften bis 08.12.2026. In Räumen mit Version 2.3 werden die Rüstungsteile zusammengefasst und nur die neuen Funde nachgetragen. Entfernte Altbestände bleiben entfernt.

- Aren hat die leere Schatulle, Cosmo das Metzgermesser. Seine Schrotflinte verwendet Fernkampf oder ersatzweise Handeln. Scorias Gehstock verwendet Waffenkunst-NK, Patient 213 die Servitor-Kontrolle. Für die Schrotflinte und den Gehstock ist kein Schaden belegt.
- Vier Sauerstofftanks und die Funkhupe gehören zum Gruppenbestand. Das Schiff der Hupe ist ungeklärt. Der Gleiter ist bei der C-2 vermerkt und wird wegen der möglichen Überschneidung mit der F-1 nicht doppelt gezählt.
- Die T-1-Karosse und die Handelswaren wurden verkauft. Das erbeutete MG blieb auf der Plattform. Bereits verabreichte oder verarbeitete Mittel zählen nicht zum Bestand.

## Würfeln, Geistesblitz, Neuer Abend

- Die SL stellt die Probe per Schieberegler ein. Rechts ist schwer. Beim Unterwürfeln gilt W100 − Fertigkeit − Bonus ≤ Ziel (150 bis 0). Ziel 0 entspricht der klassischen Fertigkeitsprobe. Beim Überwürfeln gilt W100 + Fertigkeit + Bonus ≥ Ziel (0 bis 150). Alte Schwierigkeitsstufen bleiben im bisherigen Modus. Die besten und schlechtesten fünf natürlichen Würfe je Richtung sind Krit bzw. Patzer.
- Modifikatoren sind einmalig. Erneutes Antippen deaktiviert eine Vorgabe. Eigene Werte sind zwischen −150 und +150 möglich.
- Geistesblitz: Nach einem eigenen normalen Misserfolg (kein Patzer) bietet die Ergebniskarte "Geistesblitz · neu würfeln", sofern die zugehörige Begabung (Fertigkeit: ihre Kategorie, Waffe: Handeln) noch einen Punkt hat. Verbraucht 1 Punkt, gleiches Ziel und gleicher Bonus, im Protokoll mit Marke "Geistesblitz". Ein Neuwurf kann nicht erneut gewürfelt werden. Regel: `canReroll` in `src/dice.ts`.
- "Neuer Abend" (SL) setzt die Geistesblitzpunkte aller Charaktere auf ihr Maximum.
- Spieler ändern bei ihrem Charakter Geistesblitzpunkte, Fertigkeitswerte (über "Bearbeiten") und Gegenstände. GM und Spieler mit Charakter pflegen gemeinsam die Gruppe. Änderungen werden über `OBR.room.onMetadataChange` empfangen.
- W100-Würfe werden für alle Clients zusätzlich als zwei rollende 3D-Zehnseiter über der Karte angezeigt (00 + 0 = 100). Die Animation zeigt den bereits berechneten W100-Wert. Eine Hintergrundseite empfängt die Würfe per Broadcast und öffnet kurz einen transparenten Vollbild-Modal.

## Konfiguration ändern

Alles in `src/config.ts`: Schwierigkeitsstufen und Zielwerte, Bonus-Stufen, Krit-/Patzerbereich, Länge des Protokolls, Begabungen, Metadata-Limit, Warnschwelle, Skill-Grenzen, Längen- und Mengenlimits. Die Würfelregeln selbst stehen in `src/dice.ts`.

## Sicherheitshinweis

Owlbear erzwingt Rechte nicht serverseitig. Die Prüfung von Rolle und Besitz (Spieler dürfen nur ihren eigenen Charakter ändern, nur der GM setzt Schwierigkeit und Bonus) passiert im Client-Code. Das schützt vor Versehen, nicht vor jemandem, der den eigenen Browser manipuliert. Eingaben aus Metadata und Import gelten als unvertrauenswürdig und werden beim Lesen und vor dem Schreiben bereinigt.
