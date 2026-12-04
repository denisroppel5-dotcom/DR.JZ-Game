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

## Tests

```bash
npm test
```

Prüft, dass die Straßen nahtlos zusammenpassen, es alle Haustypen gibt, die Orte im Wald weit auseinanderliegen und die Karte für alle gleich aussieht.

Tipp: Mit `index.html?cam=14,14,8` startet die Spielfigur an einer bestimmten Stelle (x, z, Kamera-Abstand).

## Ordner

| Ordner | Inhalt |
|---|---|
| `src/main.js` | Szene, Licht, Zuflucht, Effekte |
| `src/buildings.js` | Hochhäuser, Wohnblocks, Einfamilienhäuser, Waldhütten, verlassene Camps |
| `src/assets.js` | Lädt die Quaternius-Modelle (Bäume, Requisiten, Autos, Figur) und ordnet die Texturen zu |
| `src/controls.js` | Steuerung: Daumen-Stick, Zoomen/Drehen, Tastatur; Kamera folgt der Figur |
| `src/player.js` | Spielfigur mit Laufanimation |
| `src/zombies.js` | Zombies: schlurfen umher, folgen dir, wenn du ihnen zu nahe kommst |
| `src/collision.js` | Hindernisse (Häuser, Bäume, Wracks, Palisade) – testbar |
| `src/map.js` | Kartenaufbau (Stadt, Wald, Straßen, Gebäude, Orte im Wald) – ohne 3D, testbar |
| `assets/models/` | 3D-Modelle (siehe `CREDITS.md`) |
| `vendor/` | Three.js (3D-Engine), lokal mitgeliefert |
