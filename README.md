# Zuflucht (Arbeitstitel)

3D-Aufbau-Survival fürs Handy: eine Zuflucht zwischen verlassener Stadt und Wald, Zombie-Horden, kein Rundenende.
Der Plan steht in [`docs/KONZEPT.md`](docs/KONZEPT.md), die Zusammenarbeit in [`CONTRIBUTING.md`](CONTRIBUTING.md).
Mein Nachschlagewerk mit allen wichtigen Zahlen, Befehlen und Platz für Notizen: [`WISSENSBANK.md`](WISSENSBANK.md).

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
| Zombie kommt in den Kreis um die Figur → automatischer Schlag | (genauso) |
| 🔨-Knopf unten rechts: Bau-Menü | B |
| Vorschau drehen / bauen / abbrechen | R / Enter / Esc |
| Vor einem Gebäude stehen → „⬆ Stufe …“ | U (verbessern) |

## Bauen (Etappe 2)

- 🔨 antippen, Gebäude wählen. Die Vorschau steht vor der Spielfigur und wandert beim Laufen mit: **grün** = passt, **rot** = passt nicht.
- Bauen kostet Rohstoffe (🪵 Holz, 🪨 Stein, 🔩 Schrott, 🥫 Nahrung, 💧 Wasser, 💊 Medizin) und dauert. Es gibt **2 Bautrupps**, also höchstens 2 Baustellen gleichzeitig.
- Steht man vor einem fertigen Gebäude, kann man es **verbessern** (bis Stufe 5). Kein Gebäude kann höher sein als das **Hauptquartier**; mit jeder HQ-Stufe darf man auch mehr Hütten, Gärten usw. bauen.

## Rohstoffe & Offline (Etappe 3)

- Fertige Gebäude **produzieren** jede Minute Rohstoffe – auch wenn das Spiel zu ist:
  Holzfällerhütte 🪵, Steinbruch 🪨, Schrottplatz 🔩, Gemüsegarten 🥫, Brunnen 💧, Krankenstation 💊. Jede Stufe liefert 1,5× so viel.
- Oben rechts steht unter jedem Rohstoff, wie viel pro Minute dazukommt. Über den Gebäuden steigt ab und zu „+4 🪵“ auf.
- Das **Lager** ist begrenzt (anfangs 1000 Holz/Stein/Schrott, 600 Nahrung/Wasser, 150 Medizin) und wächst mit dem Hauptquartier. Ist ein Rohstoff voll, wird er orange und es kommt nichts mehr dazu. Antippen zeigt alle Lager-Grenzen.
- Beim nächsten Öffnen zeigt **„Willkommen zurück!“**, wie lange man weg war, was dazugekommen ist und was fertig gebaut wurde – auch wenn die App am Handy nur im Hintergrund war.
- Gespeichert wird im Browser (alle 5 Sekunden und beim Schließen). Achtung: Browserdaten löschen = Spielstand weg.

## Story & Tutorial (Etappe 4)

- Beim ersten Start erzählt ein Fenster, wie alles begann. Danach führt **Lena** Schritt für Schritt durch das Spiel: laufen, Bau-Menü öffnen, Holzfällerhütte bauen, Brunnen bauen. Der Knopf, den man als Nächstes drücken soll, leuchtet.
- Oben links steht das aktuelle **Kapitel** mit seinen Zielen. Antippen klappt die Liste zu oder auf.
- Ist ein Kapitel geschafft, geht die Geschichte weiter und es gibt Rohstoffe als **Belohnung**. Spielbar sind Kapitel 1–10; die ganze Geschichte (auch was noch kommt) steht in [STORY.md](STORY.md).
- Der Story-Fortschritt wird wie der Spielstand im Browser gespeichert. `?neu` startet beides von vorn.

## Kampf (Etappe 5)

- Du startest mit einem **Baseballschläger voller Nägel**. Du schlägst **automatisch** zu: Um die Figur liegt ein Kreis am Boden (der Angriffsradius). Kommt ein Zombie hinein, wird der Kreis rot, die Figur dreht sich zu ihm und schlägt zu – so lange, bis er umfällt oder den Kreis verlässt. Zombies außerhalb des Kreises werden nicht angegriffen.
- Ein Schlag macht 24–34 Schaden, manchmal einen **kritischen Treffer** (doppelter Schaden, Zahl mit „!“). Ein Zombie hat 55–85 Leben, braucht also 2–4 Treffer. Getroffene Zombies taumeln zurück, werden kurz rot und zeigen einen Lebensbalken.
- **Zombies greifen an:** Sie holen erst aus (gut eine halbe Sekunde) und schlagen dann zu (6–11 Schaden). Wer vorher wegläuft oder zuerst trifft, wird nicht verletzt. Wer einen Zombie schlägt, wird von ihm verfolgt.
- **Leben** oben links (100). In der Zuflucht heilst du schnell, draußen langsam – aber erst, wenn dich 6 Sekunden lang kein Zombie getroffen hat.
- Bei 0 Leben stürzt du: Lena und Kurt bringen dich zurück in die Zuflucht, du stehst mit 60 Leben wieder auf.
- Besiegte Zombies bleiben liegen und kommen nach etwa einer Minute wieder (nur, wenn du nicht in der Nähe bist).
- Die Werte (Schaden, Angriffsradius `reach`, Ausholzeit …) stehen oben in `src/combat.js`.

## Sammeln von Hand

- Man startet mit **leerem Lager**. Alles muss erst draußen gesammelt werden – gleich vor dem Tor gibt es genug für den Anfang.
- **Bäume** 🪵, **Felsen** 🪨 und **Beerensträucher** 🥫 mit einem hellen Kreis am Boden kann man ernten: daneben stellen und **stehen bleiben**, die Figur schlägt von selbst zu (wie beim Kampf; ist ein Zombie nah, kämpft sie zuerst).
- Jeder Schlag bringt etwas ins Lager. Nach ein paar Schlägen fällt der Baum (der Stumpf bleibt), der Felsen zerfällt zu Geröll, der Strauch ist leer. Nach **4–10 Minuten** wächst alles nach.
- Später übernehmen Gebäude das Sammeln: Holzfällerhütte, **Steinbruch** ⛏️ (neu, ab Kapitel 3) und Gemüsegarten.
- Ertrag, Schläge und Nachwachszeit stehen oben in `src/gather.js`.

## Überlebende & Arbeiter (Etappe 7)

- Ab **Kapitel 7 – Mehr Mäuler** leben neun Menschen in der Zuflucht. Jeder **isst und trinkt** pro Minute 0,5 🥫 und 0,5 💧. Oben in der Leiste steht, was pro Minute übrig bleibt – **rot**, wenn mehr verbraucht wird, als nachkommt.
- **Betten:** 3 am Lagerfeuer, jede Unterkunft 3 pro Stufe. Nur wer ein Bett hat, kann arbeiten. Unten rechts steht, wie viele frei sind (Antippen zeigt Details).
- **Arbeiter einteilen:** vor eine Holzfällerhütte, einen Steinbruch, Garten, Brunnen … stellen und auf **＋** tippen. Jeder Arbeiter macht das Gebäude **25 % schneller**, höchstens 2 pro Gebäude.
- **Hunger:** Sind Nahrung oder Wasser leer, arbeitet niemand mehr (auch während das Spiel zu ist, ab genau diesem Moment). Dann helfen Beeren pflücken, Gärten bauen oder den Brunnen ausbauen.
- Die Werte stehen oben in `src/base.js` (`EAT`, `WORK`, `MAX_WORKERS`, Betten).

## Die Brücke an der B7 (Etappe 13)

- Kapitel 13: Erst den **Funkturm auf Stufe 2**, dann gibt **Emil** dir vor der **Werkstatt** drei **Lärmköder 📢** (🔩 120). Die B7 führt ganz im Nordosten aus der Stadt über die Wiese zur halb eingestürzten **Brücke** über den Fluss am Ostrand. Auf der Fahrbahn steht **die Masse**: 48 Infizierte, die man nicht bekämpfen kann. Wer hineinläuft, wird zurückgeschoben und verliert Leben (8/s).
- **Köder:** Auf dem leuchtenden Ring (Autowrack, Notrufsäule, Treppe am Pfeiler) 2 s stehen bleiben, dann Abstand nehmen – Emil zündet per Funk, sobald du 4 Einheiten weg bist (spätestens nach 10 s). Die Sirene heult 40 s; jeder Köder zieht 16 Figuren der Masse und alle normalen Infizierten in 7 Einheiten Umkreis zu sich. Wer auf den Köder einschlägt, kostet ihn 2 s. Die Angelockten bleiben danach dort stehen.
- **Straßenwärter** (orange Warnjacke, rote Ohrenschützer) hören keinen Köder: die drei am Brückenkopf musst du selbst erledigen. Danach den **Sperrposten** (Container mit Schlagbaum) durchsuchen: Das **Dienstbuch** landet im Notizbuch 📓 („Dienstbuch Sperrposten B7“).
- Die Werte stehen oben in `src/bruecke.js` (`BRUECKE`, Lage `SITE`, Masse, Köder), das Spiel in `src/brueckeplay.js`.

## Das Wasserwerk (Etappe 12)

- Kapitel 12: Erst die **Krankenstation auf Stufe 3**, dann gibt Lena dir **3 Atemfilter 😷** (vor der Krankenstation stehen bleiben). **Viktor** folgt dir zum **Wasserwerk** ganz im Norden (hinter dem Wasserturm). Am Tor steht der **Werkschutz** (6 Infizierte in Uniform), im Hof die Arbeiter aus Halle 3.
- **Giftnebel:** Über dem Werkhof hängt grüner Dunst. Darin sinkt die Luft (20 s pro Filter, oben „😷 Filter N · m:ss“). Ist ein Filter leer, wird er gewechselt (1,5 s Husten, −3 Leben/s); ohne Filter −6 Leben/s. Nachschub: an der Krankenstation auf 3 auffüllen für 💊 10. Der Werkschutz kommt nicht wieder, solange das Kapitel läuft.
- Ziele: Tor freiräumen (Viktor öffnet), **Schichtbuch** im Leitstand holen (landet im Notizbuch 📓, Teil „Schichtbuch Halle 3“), am **roten Hauptschieber** 6 s stehen bleiben (ein Infizierter in der Nähe hält auf) – der Nebel zieht ab –, mit Viktor **Halle 3** aufschließen und ihn heimbringen.
- Zwei **Spinde des Werkschutzes** am Tor geben Schrott und Medizin; im ersten liegt eine Dienstpistole (noch ohne Munition).
- Die Werte stehen oben in `src/werk.js` (`WERK`, Lage `worksSite`, Nebel `fogAt`, Maske `breathe`), das Spiel in `src/werkplay.js`.

## Der Bus (Etappe 11)

- Kapitel 11 (Beginn von Akt III): Erst die **Werkstatt auf Stufe 3**, dann folgt **Emil** (blaue Jacke) dir zum **Schulhof** im Westen der Stadt. Der gelbe Bus steht dort auf Holzklötzen, auf dem Hof warten einige Infizierte.
- **Reparieren:** Neben dem Bus kurz stehen bleiben – Emil zieht die Kosten ab und schraubt. Oben stehen Abschnitt, Fortschritt und wie viele Infizierte noch kommen. Drei Abschnitte: Räder und Bremsen (🔩 60, 40 s), Motor (🔩 110 + 💧 40, 50 s), Batterie und Licht (🔩 90, 40 s).
- Während der Arbeit kommen **Wellen** (3, 4, 5 Infizierte) aus der Innenstadt und schlagen auf den Bus ein: jeder Treffer kostet 2 s. Steht ein Infizierter am Bus, kann Emil nicht arbeiten. Gehst du zu weit weg oder fällst du, bricht er ab und beginnt den Abschnitt neu (bezahlt bleibt bezahlt).
- Zwei **Hausmeisterkisten** hinter dem Bus geben Schrott.
- Ist alles fertig, an der Tür stehen bleiben: Der Bus fährt **sichtbar** heim und überfährt Infizierte auf dem Weg; danach parkt er vor dem Tor.
- Die Werte stehen oben in `src/bus.js` (`PARTS`, `BUS`, Route `busRoute`, Parkplatz `PARK`), die Anzeige in `src/busfix.js`.

## Notizen eines Arztes (Etappe 10)

- Kapitel 10: Aus Dr. Albrechts Notizbuch fehlen Seiten. Sie liegen im Gesundheitsamt, in seinem Auto (bewacht von 4 Infizierten) und bei Albrecht selbst – er wandert als Infizierter im weißen Kittel im Norden herum (helles Licht über ihm).
- **Notizbuch 📓** (unten rechts, links neben ⚙️): alle gefundenen Seiten zum Nachlesen, fehlende stehen grau da. Gefundene Seiten werden als Story-Ereignisse gespeichert (keine neuen Speicherdaten).
- Danach: Seiten zu Viktor ans Feuer bringen, vor dem Funkturm 📡 stehen bleiben → Funkkontakt zu Mara.
- Texte und Fundorte: `src/notes.js` (`NOTES`, `noteSites`), Anzeige `src/notebook.js`, Fundorte im Spiel `src/explore.js`.
- Steht man vor einem Gebäude, rückt die Arbeiter-Anzeige 👷 über das Fenster und ⚙️/📓 werden ausgeblendet (am Handy lagen sie darunter).

## Die Apotheke (Etappe 9)

- Kapitel 9: Die Apotheke steht tief in der Innenstadt (grünes Leuchtkreuz, Pfeil am Boden), davor drängen sich rund zehn Infizierte.
- **Wunden 🩸:** Ab Kapitel 9 reißt ein Biss draußen manchmal eine Wunde. Jede senkt das höchste Leben um 20 (höchstens 3) und heilt nicht von selbst.
- **Krankenstation:** Davor stehen bleiben – Lena versorgt jede Wunde für 5 💊.
- Die Werte stehen in `src/combat.js` (`WOUND`), der Ort der Apotheke in `src/loot.js` (`pharmacySite`).
- **Einstellungen ⚙️** (unten rechts): Grafik „Qualität“ (hohe Auflösung bis 2×, 60 FPS, senkt bei Bedarf automatisch) oder „Leistung“ (niedrige Auflösung, 30 FPS, schont den Akku). Wird gespeichert.

## Die lange Nacht (Etappe 8)

- In **Kapitel 8** greift eine **Horde** die Zuflucht an. Erst einen zweiten **Wachturm** bauen, dann unten auf **🌙 Nacht beginnen** tippen.
- Es wird dunkel, nur Lagerfeuer und Lampen leuchten. Die Infizierten kommen in **3 Wellen** (5, 7, 9) aus Richtung Stadt aufs Tor zu und **schlagen auf die Palisade** ein.
- **Wachtürme schießen** von selbst auf Infizierte in ihrer Nähe (Leuchtspur) – je höher die Stufe, desto mehr Schaden. Du kämpfst an der Palisade mit.
- Oben steht die Welle und wie viel die **Palisade 🛡️** noch aushält. **Bricht sie**, plündern die Infizierten einen Teil der Vorräte (30 % Nahrung/Wasser, 15 % Holz/Stein) und die Nacht kann wiederholt werden.
- Die Werte stehen oben in `src/horde.js` (`WAVES`, `WALL`, `TOWER`, `LOSS`).

## Erkundung (Etappe 6)

- In der Stadt (in Gassen und neben Autowracks), an jeder Hütte und jedem Camp im Wald stehen **Kisten**. Über vollen Kisten schwebt ein leuchtender Funke.
- **Durchsuchen:** einfach neben die Kiste stellen. Ein Kreis füllt sich (gut eine Sekunde), dann landet der Inhalt im Lager (nie mehr, als hineinpasst). Steht ein Zombie in der Nähe, wird nicht gesucht.
- Wald-Kisten haben Holz und Nahrung, Stadt-Kisten Schrott, Nahrung und Wasser. Je weiter im Stadtzentrum, desto mehr ist drin. Nach **40 Minuten** ist eine Kiste wieder voll.
- **Kapitel 6 – Der Wasserturm:** Im Norden von Velden steht ein hoher Wasserturm, auf dem ein Licht SOS blinkt (auch von der Zuflucht aus sichtbar). Ein **Pfeil am Boden** neben der Figur zeigt den Weg. Am Turm warten Infizierte. Sind sie weg, kommt die Familie Petrov heraus und **folgt dir** zur Zuflucht, wo sie danach am Lagerfeuer bleibt.
- Die Werte (Inhalt, Suchzeit, Nachfüllzeit) stehen oben in `src/loot.js`.

## Kamera, Bildrate & Zombies

- **Kamera weicht aus:** Steht ein Gebäude zwischen Kamera und Spielfigur (oder dem Weg vor ihr), dreht sich die Kamera von selbst ein Stück zur Seite oder schaut steiler von oben. Die Bewegung läuft wie an einer gedämpften Feder (`src/smooth.js`): sanft anfahren, sanft bremsen, kein Hin-und-her. Kurzes Verdecken (Laterne, Hausecke) wird ignoriert. Wer selbst dreht (2 Finger / Q, E), hat kurz Vorrang.
- **Schatten:** Der Schattenbereich wird auf ganze Schatten-Pixel gerastert (im Licht-Raum), damit Kanten beim Laufen nicht flackern; Blätter wiegen sich auch im Schatten mit; die Schattenart bleibt in allen Grafikstufen gleich.
- **FPS-Anzeige** oben links unter dem Titel (grün ≥ 55, gelb ≥ 40, rot darunter). Ziel sind **60 FPS**: Schafft das Gerät das nicht, senkt das Spiel Schritt für Schritt Auflösung und Schatten (Hoch → Mittel → Normal → Niedrig → Minimal) und geht wieder hoch, wenn es lange flüssig läuft. Die Stufe wird gespeichert. Im **Stromsparmodus** begrenzt das iPhone Browser auf 30 FPS – dann senkt das Spiel die Grafik nicht unnötig.
- **Zombies:** alle sind infizierte Menschen mit demselben Körper wie die Spielfigur. Sie unterscheiden sich nur in Farbe und Kleidung: 14 Outfits (Bauarbeiter, Polizist, Ärztin, Jogger, Soldat, Häftling, Koch …), dazu blasse Haut in mehreren Tönen, verschiedene Haarfarben, manche mit Glatze. Alle haben milchige Augen und schlurfen mit nach vorn gestreckten Armen und schiefem Kopf. Welches Farbfeld welches Kleidungsstück färbt, steht oben in `src/zombies.js` – so lassen sich leicht neue Outfits ergänzen.

Zum Testen: `?schnell` = zehnmal so schnell bauen, `?neu` = Spielstand löschen, `?debug` = Zeichenaufrufe/FPS anzeigen.

## Tests

```bash
npm test
```

Prüft, dass die Bau-Regeln stimmen (Kosten, Bauzeit, Platz, Stufen, Speichern), Rohstoffe richtig wachsen (auch offline, mit Lager-Grenze), die Straßen nahtlos zusammenpassen, es alle Haustypen gibt, die Orte im Wald weit auseinanderliegen und die Karte für alle gleich aussieht.

Tipp: Mit `index.html?cam=14,14,8` startet die Spielfigur an einer bestimmten Stelle (x, z, Kamera-Abstand).

## Neue 3D-Modelle hinzufügen

Modelle in `assets/q/` und `assets/q/bld/` sind mit **Meshopt** gepackt (halb so groß, lädt schneller am Handy). Neue Modelle dort am besten auch packen:

```bash
npx @gltf-transform/cli meshopt neu.glb assets/q/neu.glb --level medium
```

**Nicht** packen: `assets/q/nature/` (Bäume, Gras, Blumen) – der Wind-Effekt braucht die ungepackten Koordinaten.

## Ordner

| Ordner | Inhalt |
|---|---|
| `src/main.js` | Szene, Licht, Zuflucht, Effekte |
| `src/buildings.js` | Hochhäuser, Wohnblocks, Einfamilienhäuser, Waldhütten, verlassene Camps |
| `src/assets.js` | Lädt die Quaternius-Modelle (Bäume, Requisiten, Autos, Figur) und ordnet die Texturen zu |
| `src/controls.js` | Steuerung: Daumen-Stick, Zoomen/Drehen, Tastatur; Kamera folgt der Figur und weicht Gebäuden aus |
| `src/player.js` | Spielfigur mit Lauf-, Schlag-, Treffer- und Sturzanimation |
| `src/weapon.js` | Nagelschläger (Baseballschläger mit Nägeln statt Säge) |
| `src/combat.js` | Kampfregeln: Schaden, Reichweite, Zombie-Angriff, Heilen – testbar |
| `src/fight.js` | Kampf im Spiel: automatischer Angriff, Radius-Kreis, Lebensbalken, Schadenszahlen, Niederlage |
| `src/base.js` | Regeln: Gebäude, Kosten, Bauzeiten, Stufen, Platz, Produktion, Lager, Speichern – ohne 3D, testbar |
| `src/base3d.js` | Aussehen der baubaren Gebäude, Gerüste, grüne/rote Vorschau |
| `src/building.js` | Bau-Menü, Platzieren, Verbessern, Bau-Timer, Rohstoffleiste, „Willkommen zurück“ |
| `src/zombies.js` | Zombies (infizierte Menschen, 14 Outfits): Aussehen, Haltung, schlurfen umher, folgen dir |
| `src/gather.js` | Sammeln von Hand: Orte der Bäume/Felsen/Sträucher, Ertrag, Nachwachsen – testbar |
| `src/harvest.js` | Sammeln im Spiel: zuschlagen, Baum fällt, Felsen zerfällt, Beeren verschwinden, Nachwachsen |
| `src/horde.js` | Horden-Nacht: Wellen, Palisade, Wachturm-Ziele, Verluste, Dunkelheit – testbar |
| `src/siege.js` | Die Nacht im Spiel: Knopf, Horde rufen, Wachtürme schießen, Anzeige, Durchbruch |
| `src/hud.js` | Kleine Helfer für Anzeigen (Element bauen, aufsteigende „+5 🪵“) |
| `src/loot.js` | Kisten: wo sie stehen, was drin ist, wann sie wieder voll sind; Ort des Wasserturms – testbar |
| `src/explore.js` | Erkundung im Spiel: Kisten durchsuchen, SOS-Licht, Pfeil zum Ziel, Familie Petrov |
| `src/story.js` | Story: Kapitel, Ziele, Belohnungen – testbar |
| `src/storyui.js` | Story-Fenster, Ziel-Liste, Lenas Tipps, leuchtende Knöpfe |
| `src/smooth.js` | Weiche Bewegung ohne Ruck (Kamera) – testbar |
| `src/notes.js` | Dr. Albrechts Notizseiten und ihre Fundorte (Kapitel 10) – testbar |
| `src/bus.js` | Kapitel 11: Bus-Abschnitte, Kosten, Reparatur-Zustand, Fahrtroute – testbar |
| `src/busfix.js` | Kapitel 11 im Spiel: Bus-Modell, Reparatur mit Wellen, Emil als Begleiter, Fahrt nach Hause, Anzeige |
| `src/werk.js` | Kapitel 12: Lage des Wasserwerks, Giftnebel, Atemfilter und Luft, Hauptschieber, Speichern – testbar |
| `src/bruecke.js` | Kapitel 13: Lage der B7 und der Brücke, die Masse (Plätze, Schritte, Gedränge), Lärmköder – testbar |
| `src/brueckeplay.js` | Kapitel 13 im Spiel: Straße, Brücke, Fluss, Sperrposten, die Masse (InstancedMesh), Köder, Straßenwärter, Ziele, Anzeige |
| `src/werkplay.js` | Kapitel 12 im Spiel: Zaun und Tor, Nebel, Filter an der Krankenstation, Schichtbuch, Schieber, Halle 3, Viktor als Begleiter, Anzeige |
| `src/notebook.js` | Notizbuch 📓: Knopf und Fenster zum Lesen der gefundenen Seiten |
| `src/settings.js` | Einstellungen ⚙️: Grafik Qualität (60 FPS) oder Leistung (30 FPS) |
| `src/quality.js` | FPS-Anzeige und automatische Grafikqualität (Ziel 60 FPS) – testbar |
| `src/collision.js` | Hindernisse (Häuser, Bäume, Wracks, Palisade) – testbar |
| `src/map.js` | Kartenaufbau (Stadt, Wald, Straßen, Gebäude, Orte im Wald) – ohne 3D, testbar |
| `assets/models/` | 3D-Modelle (siehe `CREDITS.md`) |
| `vendor/` | Three.js (3D-Engine), lokal mitgeliefert |
