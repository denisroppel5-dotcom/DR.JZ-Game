# Zuflucht – Regeln für Claude

Browser-3D-Zombie-Aufbauspiel (three.js, ES-Module, kein Build). Der Nutzer schreibt Deutsch → auf Deutsch antworten.
Überblick: `README.md` (Aufbau, Dateien), `PLAN.md` (Stand und was fehlt), `STORY.md` (Kapitel).

## Nach jeder größeren Änderung: Fehleranalyse
Nach jeder **größeren Änderung** (neues Kapitel oder Feature, Umbau an Grafik/Steuerung/Kampf/Speicherstand,
Änderungen an mehreren Dateien) **bevor** hochgeladen wird:

1. Den Agenten **`fehleranalyse`** (`.claude/agents/fehleranalyse.md`) starten und ihm sagen, was geändert wurde.
   Ist der Agent-Typ in der Sitzung nicht verfügbar: einen allgemeinen Agenten mit dem Inhalt dieser Datei als Anleitung starten.
2. Seine Funde prüfen, nachgewiesene Fehler beheben (oder ihn beheben lassen), `npm test` und `npm run smoke` müssen grün sein.
   Bei Änderungen an Grafik, Welt, Zombies oder Oberfläche zusätzlich **`leistungs-messer`** (bzw. `npm run measure`):
   keine ✗ gegenüber `perf/baseline.json`.
3. Dem Nutzer kurz berichten, was die Analyse gefunden und was behoben wurde.

Nicht nötig bei Kleinigkeiten (Texte, einzelne Zahlenwerte, reine Doku).

## Weitere Agenten (in `.claude/agents/`)
- **`kapitel-planer`**: vor jedem neuen Kapitel einen Plan schreiben lassen und dem Nutzer zur Freigabe zeigen, dann bauen.
- **`spieltester`**: nach einem neuen Kapitel oder Änderungen an Zahlen (Kosten, Kampf, Horde) – Balance und Spielspaß prüfen.
  Vorschläge dem Nutzer zeigen, nicht ungefragt umsetzen.
- **`leistungs-messer`**: misst FPS, Ruckler, Aufrufe, Dreiecke, CPU/GPU-Zeit mit echtem Chrome und vergleicht mit der Baseline.
  Baseline nur nach gewollter Änderung neu setzen (`npm run measure -- --save`, am Netzstrom).
- **`story-lektor`**: nach neuen Kapiteln oder vielen neuen Texten – Tippfehler, Figuren, Stimmigkeit der Handlung.
Ablauf für ein neues Kapitel: `kapitel-planer` → Freigabe durch den Nutzer → bauen → `fehleranalyse`, `spieltester`
und `story-lektor` (gleichzeitig) → Funde einarbeiten → hochladen.

## Nach jeder Änderung: Spiel auf GitHub aktualisieren
Commit → Push auf den Arbeitszweig → Pull Request nach `main` → mergen → warten, bis GitHub Pages fertig gebaut hat.
Spiel: https://denisroppel5-dotcom.github.io/DR.JZ-Game/

## Sonstiges
- Rauchtest: `npm run smoke` (startet das Spiel in Chrome, neu und mit Spielstand je Kapitel, meldet jeden Fehler).
- Leistung: `npm run measure` (Werkzeuge in `tools/`, Ergebnisse in `perf/`). Vorher einmal `npm install`.
- Tests: `npm test` (reine Logik in `src/base.js`, `story.js`, `combat.js`, `loot.js`, `gather.js`, `map.js`, `horde.js`, `quality.js`, `notes.js`, `bus.js`, `werk.js`, `bruecke.js`).
- Zum Testen im Browser: `index.html?debug` (stellt `window.zuflucht` bereit), `?neu` setzt den Spielstand zurück.
- Kommentare im Code kurz und auf Deutsch.
