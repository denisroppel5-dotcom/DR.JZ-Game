# Zuflucht (Arbeitstitel)

3D-Aufbau-Survival fürs Handy: eine Zuflucht zwischen verlassener Stadt und Wald, Zombie-Horden, kein Rundenende.
Der Plan steht in [`docs/KONZEPT.md`](docs/KONZEPT.md), die Zusammenarbeit in [`CONTRIBUTING.md`](CONTRIBUTING.md).

## Lokal starten

Das Spiel braucht nur einen einfachen Webserver (direkt per Doppelklick geht es nicht, weil der Browser dann die 3D-Modelle blockiert):

```bash
python3 -m http.server 8000
```

Dann im Browser `http://localhost:8000` öffnen. Am Handy im selben WLAN: `http://<IP-des-PCs>:8000`.

## Steuerung

| Handy | PC |
|---|---|
| 1 Finger ziehen: laufen (Daumen-Stick) | WASD / Pfeiltasten oder Maus ziehen |
| 2 Finger auseinander/zusammen: zoomen | Mausrad |
| 2 Finger drehen: Kamera drehen | Q / E |
| 🔨-Knopf unten rechts: Bau-Menü | B |
| Vorschau drehen / bauen / abbrechen | R / Enter / Esc |
| Vor einem Gebäude stehen → „⬆ Stufe …“ | U (verbessern) |

## Bauen (Etappe 2)

- 🔨 antippen, Gebäude wählen. Die Vorschau steht vor der Spielfigur und wandert beim Laufen mit: **grün** = passt, **rot** = passt nicht.
- Bauen kostet Rohstoffe (🪵 Holz, 🔩 Schrott, 🥫 Nahrung, 💧 Wasser, 💊 Medizin) und dauert. Es gibt **2 Bautrupps**, also höchstens 2 Baustellen gleichzeitig.
- Steht man vor einem fertigen Gebäude, kann man es **verbessern** (bis Stufe 5). Kein Gebäude kann höher sein als das **Hauptquartier**; mit jeder HQ-Stufe darf man auch mehr Hütten, Gärten usw. bauen.
- Der Bau-Stand wird im Browser gespeichert und läuft mit echter Uhrzeit weiter.
- Rohstoffe gibt es vorerst nur als Startvorrat – Nachschub kommt mit Etappe 3.

Zum Testen: `?schnell` = zehnmal so schnell bauen, `?neu` = Spielstand löschen, `?debug` = Zeichenaufrufe/FPS anzeigen.

## Tests

```bash
npm test
```

Prüft, dass die Bau-Regeln stimmen (Kosten, Bauzeit, Platz, Stufen, Speichern), die Straßen nahtlos zusammenpassen, es alle Haustypen gibt, die Orte im Wald weit auseinanderliegen und die Karte für alle gleich aussieht.

Tipp: Mit `index.html?cam=14,14,8` startet die Spielfigur an einer bestimmten Stelle (x, z, Kamera-Abstand).

## Ordner

| Ordner | Inhalt |
|---|---|
| `src/main.js` | Szene, Licht, Zuflucht, Effekte |
| `src/buildings.js` | Hochhäuser, Wohnblocks, Einfamilienhäuser, Waldhütten, verlassene Camps |
| `src/assets.js` | Lädt die Quaternius-Modelle (Bäume, Requisiten, Autos, Figur) und ordnet die Texturen zu |
| `src/controls.js` | Steuerung: Daumen-Stick, Zoomen/Drehen, Tastatur; Kamera folgt der Figur |
| `src/player.js` | Spielfigur mit Laufanimation |
| `src/base.js` | Bau-Regeln: Gebäude, Kosten, Bauzeiten, Stufen, Platz, Speichern – ohne 3D, testbar |
| `src/base3d.js` | Aussehen der baubaren Gebäude, Gerüste, grüne/rote Vorschau |
| `src/building.js` | Bau-Menü, Platzieren, Verbessern, Bau-Timer im Spiel |
| `src/zombies.js` | Zombies: schlurfen umher, folgen dir, wenn du ihnen zu nahe kommst |
| `src/collision.js` | Hindernisse (Häuser, Bäume, Wracks, Palisade) – testbar |
| `src/map.js` | Kartenaufbau (Stadt, Wald, Straßen, Gebäude, Orte im Wald) – ohne 3D, testbar |
| `assets/models/` | 3D-Modelle (siehe `CREDITS.md`) |
| `vendor/` | Three.js (3D-Engine), lokal mitgeliefert |
