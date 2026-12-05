# 📚 Meine Wissensbank – Zuflucht

Mein persönliches Nachschlagewerk zum Spiel: alles Wichtige auf einen Blick, plus Platz für eigene Notizen.
Ausführlich steht es in [README.md](README.md) (Bedienung, Dateien), [PLAN.md](PLAN.md) (Stand) und [STORY.md](STORY.md) (Geschichte).

**Spielen:** https://denisroppel5-dotcom.github.io/DR.JZ-Game/ · **Stand:** Dezember 2026, Kapitel 1–10 spielbar

---

## 1. Das Spiel in 30 Sekunden

- **Was:** 3D-Aufbau-Survival im Browser, gemacht fürs Handy. Eine Zuflucht zwischen der Stadt Velden und dem Wald aufbauen, Zombie-Horden überstehen.
- **Technik:** three.js, ES-Module, **kein Build** – einfach Dateien im Browser. Gespeichert wird im Browser (localStorage).
- **Kern-Schleife:** sammeln → bauen → produzieren (auch offline) → erkunden → verteidigen → nächstes Kapitel.

## 2. Spickzettel: Schnell-Links & Befehle

| Was | Wie |
|---|---|
| Lokal starten | `python3 -m http.server 8000` → `http://localhost:8000` |
| Am Handy im WLAN | `http://<IP-des-PCs>:8000` |
| Tests | `npm test` |
| Spielstand löschen | `index.html?neu` |
| Zehnmal schneller bauen | `index.html?schnell` |
| Debug (FPS, `window.zuflucht`) | `index.html?debug` |
| An bestimmter Stelle starten | `index.html?cam=14,14,8` (x, z, Kamera-Abstand) |
| 3D-Modell packen | `npx @gltf-transform/cli meshopt neu.glb assets/q/neu.glb --level medium` (nicht für `assets/q/nature/`) |

## 3. Steuerung

| Aktion | Handy | PC |
|---|---|---|
| Laufen | 1 Finger ziehen | WASD / Pfeile |
| Zoomen | 2 Finger auseinander/zusammen | Mausrad |
| Kamera drehen | 2 Finger drehen | Q / E |
| Angreifen / Sammeln | automatisch: stehen bleiben | genauso |
| Bau-Menü | 🔨 | B |
| Vorschau drehen / bauen / abbrechen | Knöpfe | R / Enter / Esc |
| Gebäude verbessern | davor stehen → „⬆ Stufe …“ | U |

## 4. Rohstoffe & Gebäude

**Rohstoffe:** 🪵 Holz · 🪨 Stein · 🔩 Schrott · 🥫 Nahrung · 💧 Wasser · 💊 Medizin
Lager anfangs: 1000 Holz/Stein/Schrott, 600 Nahrung/Wasser, 150 Medizin – wächst mit dem Hauptquartier.

| Gebäude | Kosten (Stufe 1) | Bauzeit | Liefert / Zweck |
|---|---|---|---|
| 🏚️ Hauptquartier (1×) | 🪵120 🪨60 🔩30 | 40 s | begrenzt Stufe und Anzahl aller anderen |
| 🪓 Holzfällerhütte | 🪵30 🪨10 | 15 s | 🪵 6/min |
| ⛏️ Steinbruch | 🪵50 🪨15 | 20 s | 🪨 4/min |
| 🔧 Schrottplatz | 🪵40 🪨20 | 20 s | 🔩 4/min |
| 🥕 Gemüsegarten | 🪵25 💧10 | 15 s | 🥫 4/min |
| 🪣 Brunnen (1×) | 🪵30 🪨20 | 20 s | 💧 6/min |
| ⛑️ Krankenstation (1×) | 🪵60 🪨30 🔩30 💊10 | 30 s | 💊 1/min, versorgt Wunden (5 💊) |
| 🛠️ Werkstatt (1×) | 🪵70 🪨40 🔩50 | 30 s | später Waffen / Bus |
| 🛏️ Unterkunft | 🪵60 🪨20 🔩10 | 20 s | 3 Betten pro Stufe |
| 🗼 Wachturm | 🪵50 🪨30 🔩20 | 25 s | schießt in der Horden-Nacht |
| 📡 Funkturm (1×) | 🪵40 🪨20 🔩90 | 45 s | Funk zu Mara |

**Faustregeln**
- Jede Stufe produziert **1,5×** so viel, höchstens **Stufe 5**, nie höher als das HQ.
- **2 Bautrupps** = höchstens 2 Baustellen gleichzeitig.
- Jeder Arbeiter: **+25 %**, höchstens 2 pro Gebäude. Jeder Mensch isst/trinkt **0,5 🥫 + 0,5 💧 pro Minute**.
- Nahrung oder Wasser leer → **niemand arbeitet** mehr.
- Von Hand: Bäume, Felsen, Beerensträucher – wachsen nach **4–10 Minuten** nach. Kisten füllen sich nach **40 Minuten**.

## 5. Kampf

- Waffe: **Nagel-Baseballschläger**, schlägt automatisch, wenn ein Zombie im Kreis ist.
- Schlag **24–34** Schaden (krit. = doppelt), Zombie **55–85** Leben → 2–4 Treffer.
- Zombie holt ~0,5 s aus, trifft mit **6–11**. Ich habe **100** Leben, heile nach 6 s ohne Treffer.
- Bei 0 Leben: zurück in die Zuflucht mit 60 Leben.
- **Wunden 🩸** (ab Kap. 9): −20 höchstes Leben, max. 3, nur die Krankenstation heilt.
- **Horden-Nacht** (Kap. 8): 3 Wellen (5, 7, 9), Palisade 🛡️ hält stand oder es wird geplündert (30 % 🥫💧, 15 % 🪵🪨).
- Zahlen ändern: `src/combat.js`, `src/horde.js`.

## 6. Figuren

| Figur | Kurz |
|---|---|
| **Ich** | Überlebende*r aus Velden, baut die Zuflucht auf |
| **Lena** | junge Sanitäterin, Tutorial, Medizin |
| **Kurt** | alter Förster, mürrisch, Holz & Verteidigung |
| **Emil** | Elektriker (ab Kap. 3), Technik, Funk, bald der Bus |
| **Familie Petrov** | Olga, Vater Viktor (Schichtleiter im Wasserwerk, hatte den Schlüssel zu Halle 3), Tochter Sascha |
| **Dr. H. Albrecht** | Arzt am Gesundheitsamt, sein Notizbuch erzählt die Vorgeschichte – jetzt infiziert |
| **Mara** | Stimme im Funk, Leuchtturm Nordkap (200 km entfernt) |

## 7. Geschichte im Überblick

| Kap. | Titel | Kern |
|---|---|---|
| 1 | Die erste Nacht | Tutorial mit Lena |
| 2 | Wurzeln schlagen | Essen, HQ Stufe 2, erste Kämpfe |
| 3 | Stimmen im Wald | Emil kommt |
| 4 | Augen in der Dunkelheit | SOS-Licht am Wasserturm |
| 5 | Das Signal | Funkspruch von Mara |
| 6 | Der Wasserturm | Familie Petrov retten |
| 7 | Mehr Mäuler | Betten, Arbeiter, Essen für alle |
| 8 | Die lange Nacht | Horde in 3 Wellen |
| 9 | Die Apotheke | Innenstadt, Wunden |
| 10 | Notizen eines Arztes | Notizbuch, Viktors Geständnis |
| 11 | Der Bus | 🔨 **als Nächstes** – Akt III beginnt |
| 12–14 | Wasserwerk · Brücke an der B7 · Bleiben oder gehen | geplant, zwei Enden |

**Das Geheimnis bisher:** Das Fieber begann vor 41 Tagen. Alle ersten Kranken kamen vom **Wasserwerk** – in **„Halle 3“** geschah vier Tage vorher etwas. In Kap. 12 kommt heraus: kein Unfall.

## 8. Wo steht was im Code?

| Ich will … | Datei |
|---|---|
| Gebäude, Kosten, Produktion, Speichern | `src/base.js` |
| Kapitel, Ziele, Belohnungen, Story-Texte | `src/story.js` |
| Kampfwerte, Wunden | `src/combat.js` |
| Horde, Wellen, Palisade | `src/horde.js` |
| Kisten, Apotheke, Wasserturm | `src/loot.js` |
| Sammeln (Bäume, Felsen, Beeren) | `src/gather.js` |
| Zombie-Aussehen, Outfits | `src/zombies.js` |
| Notizseiten (Kap. 10) | `src/notes.js` |
| Karte (Stadt, Wald, Straßen) | `src/map.js` |
| Grafikqualität / FPS | `src/quality.js` |

## 9. So arbeite ich mit Claude

**Ablauf für ein neues Kapitel**
1. `kapitel-planer` schreibt einen Plan → **ich gebe frei**.
2. Claude baut.
3. Gleichzeitig prüfen: `fehleranalyse` (Fehler, Leistung), `spieltester` (Balance, Spaß), `story-lektor` (Texte).
4. Funde einarbeiten, `npm test` grün.
5. Commit → Push → Pull Request nach `main` → mergen → GitHub Pages baut → online.

**Gute Sätze für Claude**
- „Plane Kapitel 11“ – startet den Kapitel-Planer.
- „Mach eine Fehleranalyse“ – sucht Fehler und Ruckler.
- „Ist das zu schwer?“ – Spieltest mit Zahlen-Vorschlägen.
- „Prüf die Texte“ – Lektorat.

## 10. Häufige Fragen

- **Spielstand weg?** Browserdaten gelöscht oder `?neu` benutzt – gespeichert wird nur im Browser.
- **Alter Spielstand hat 0 Stein?** Stein gab es früher nicht → erst Felsen abschlagen.
- **Doppelklick auf `index.html` geht nicht?** Der Browser blockiert dann die 3D-Modelle – Webserver nötig (siehe oben).
- **Ruckelt am Handy?** ⚙️ → „Leistung“ (30 FPS). Im iPhone-Stromsparmodus sind ohnehin nur 30 FPS möglich.
- **Änderung nicht online?** GitHub Pages braucht nach dem Mergen ein paar Minuten.

## 11. Begriffe

| Begriff | Bedeutung |
|---|---|
| Commit | ein gespeicherter Schritt in Git |
| Push | Commits zu GitHub hochladen |
| Branch / Zweig | eigene Arbeitskopie neben `main` |
| Pull Request (PR) | Antrag, einen Zweig in `main` zu übernehmen |
| Merge | Zweig in `main` übernehmen |
| GitHub Pages | macht aus `main` die Spiel-Webseite |
| FPS | Bilder pro Sekunde (Ziel: 60) |
| Meshopt | Packverfahren für kleinere 3D-Modelle |

---

## ✍️ Meine Notizen

### 💡 Ideen
- Feuerwehrmann (sehr stark) und Läuferin (schnell) als besondere Zombies
- Töne und Musik
- Tag-und-Nacht-Wechsel, Jahreszeiten (im Winter wächst nichts)
-

### 🐞 Fehler, die mir aufgefallen sind
| Datum | Was | Wo (Handy/PC) | Erledigt? |
|---|---|---|---|
| | | | |

### ⚖️ Balance-Eindrücke
- 

### 📅 Tagebuch
| Datum | Was ich gemacht / entschieden habe |
|---|---|
| 2026-12 | Kapitel 10 fertig, Wissensbank angelegt |
| | |

### ❓ Offene Fragen
- Endgültiger Name des Spiels? („Zuflucht“ ist noch Arbeitstitel)
- Wie düster soll es werden – gruselig oder eher locker?
-
