# Plan: Was fertig ist und was noch fehlt

Stand: Dezember 2026 · Spielen: https://denisroppel5-dotcom.github.io/DR.JZ-Game/
Die Geschichte im Detail steht in [STORY.md](STORY.md), die Bedienung in [README.md](README.md).

## ✅ Fertig

### Grundlagen
- [x] 3D-Welt im Browser (three.js, ohne Installation): Zuflucht im Wald, verlassene Stadt Velden, Wald mit Hütten und Camps
- [x] Steuerung am Handy (Finger ziehen) und am PC (WASD), Kamera folgt und weicht Gebäuden aus
- [x] Schöne, ruhige Schatten, Wind in den Bäumen, Lagerfeuer, Asche in der Luft
- [x] Bildrate: Grafikstufe passt sich automatisch an, nur Sichtbares wird gezeichnet
- [x] Speichern im Browser, „Willkommen zurück“ mit allem, was offline passiert ist
- [x] Aufgaben als Knopf oben links (antippen klappt auf/zu)
- [x] Einstellungen ⚙️: Grafik „Qualität“ (hohe Auflösung, 60 FPS) oder „Leistung“ (niedrige Auflösung, 30 FPS)
- [x] Handy-Leistung (Dez. 2026): Schatten nur im Bildausschnitt und mit groben Formen (~¼ der Dreiecke), Grafik-Automatik bleibt nicht mehr auf Ultra hängen und schaltet Schatten nicht ständig an/aus, Shader und Texturen werden hinter dem Ladebildschirm vorbereitet
- [x] Automatische Tests (`npm test`, 85 Tests)

### Aufbau
- [x] Bauen: Bau-Menü, Vorschau, 2 Bautrupps, Bauzeiten
- [x] 11 Gebäude: Hauptquartier, Holzfällerhütte, Steinbruch, Schrottplatz, Gemüsegarten, Brunnen, Krankenstation, Werkstatt, Unterkunft, Wachturm, Funkturm
- [x] Verbessern bis Stufe 5, Hauptquartier begrenzt alles andere
- [x] Rohstoffe: 🪵 Holz, 🪨 Stein, 🔩 Schrott, 🥫 Nahrung, 💧 Wasser, 💊 Medizin – Produktion auch offline, begrenztes Lager
- [x] Start mit leerem Lager: Bäume fällen, Stein schlagen, Beeren pflücken (wächst nach)
- [x] Überlebende essen und trinken, brauchen Betten, arbeiten in Gebäuden (+25 %), Hunger stoppt die Arbeit

### Kampf & Erkundung
- [x] Nagel-Baseballschläger, automatischer Angriff, Lebensbalken, Heilen in der Zuflucht, Niederlage
- [x] Zombies in Stadt und Wald mit verschiedenen Kleidern, Animationen (Laufen, Zuschlagen, Getroffen, Tod)
- [x] Kisten durchsuchen (Wald und Stadt, füllen sich wieder)
- [x] Pfeil am Boden zum nächsten Ziel, Begleiter folgen der Figur

### Geschichte (Kapitel 1–12 spielbar)
- [x] Kapitel 1 – Die erste Nacht (Tutorial mit Lena)
- [x] Kapitel 2 – Wurzeln schlagen
- [x] Kapitel 3 – Stimmen im Wald (Emil kommt)
- [x] Kapitel 4 – Augen in der Dunkelheit (SOS-Licht)
- [x] Kapitel 5 – Das Signal (Funkspruch von Mara)
- [x] Kapitel 6 – Der Wasserturm (Familie Petrov retten)
- [x] Kapitel 7 – Mehr Mäuler (Betten, Arbeiter, Essen für alle)
- [x] Kapitel 8 – Die lange Nacht (Horde in 3 Wellen, Palisade verteidigen, Wachtürme schießen)
- [x] Kapitel 9 – Die Apotheke (Innenstadt voller Zombies, Wunden 🩸, Krankenstation versorgt gegen Medizin)
- [x] Kapitel 10 – Notizen eines Arztes (Notizseiten finden, Notizbuch 📓, Dr. Albrecht, Viktors Geständnis, Funkkontakt zu Mara)
- [x] Kapitel 11 – Der Bus (Emil zum Schulhof bringen, 3 Reparatur-Abschnitte gegen Wellen verteidigen, Heimfahrt im Bus) – Beginn von Akt III
- [x] Kapitel 12 – Das Wasserwerk (Atemfilter, Giftnebel mit Luftvorrat, Werkschutz am Tor, Schichtbuch, Hauptschieber, Halle 3 mit Viktor)
- [x] Kapitel 13 – Die Brücke an der B7 (Lärmköder mit Fernzündung, die Masse, Straßenwärter, Sperrposten mit Dienstbuch, Kanal 7)

## 🔨 Als Nächstes

### Kapitel 14 – Bleiben oder gehen *(als Nächstes)*
- [ ] Die große Entscheidung (zwei Enden: mit dem Bus über die Brücke zur Küste oder Velden zurückerobern); Maras Rolle (Kanal 7) klären

## 📋 Später (Akt III und Ideen)
- [ ] Endlos-Modus: freies Bauen mit immer größeren Horden
- [ ] Werkstatt baut Waffen (z. B. Axt, Speer), weitere Gegnerarten („Feuerwehrmann“, „Läuferin“)
- [ ] Tag-und-Nacht-Wechsel im normalen Spiel
- [ ] Nebenaufträge per Funkturm, Jahreszeiten
- [ ] Töne und Musik (bisher ist das Spiel stumm)
- [ ] Überlebende sichtbar bei der Arbeit (laufen zu ihrem Gebäude)

## 🐞 Bekannte Kleinigkeiten
- [ ] Alte Spielstände haben 0 Stein (Stein gab es vorher nicht) – müssen erst Felsen abschlagen
- [ ] Rohstoffleiste bricht am Handy in zwei Zeilen um (funktioniert, könnte schöner sein)
