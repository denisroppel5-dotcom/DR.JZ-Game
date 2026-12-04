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
- [x] Automatische Tests (`npm test`, 65 Tests)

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

### Geschichte (Kapitel 1–7 spielbar)
- [x] Kapitel 1 – Die erste Nacht (Tutorial mit Lena)
- [x] Kapitel 2 – Wurzeln schlagen
- [x] Kapitel 3 – Stimmen im Wald (Emil kommt)
- [x] Kapitel 4 – Augen in der Dunkelheit (SOS-Licht)
- [x] Kapitel 5 – Das Signal (Funkspruch von Mara)
- [x] Kapitel 6 – Der Wasserturm (Familie Petrov retten)
- [x] Kapitel 7 – Mehr Mäuler (Betten, Arbeiter, Essen für alle)

## 🔨 Als Nächstes

### Kapitel 8 – Die lange Nacht *(in Arbeit)*
- [ ] Nacht: Licht wird dunkel, Lagerfeuer und Fackeln leuchten
- [ ] Horde: mehrere Wellen Infizierter kommen aus der Stadt auf die Zuflucht zu
- [ ] Palisade hat Lebenspunkte, Zombies schlagen auf sie ein; bricht sie, geht etwas verloren
- [ ] Wachtürme schießen auf Infizierte in ihrer Nähe (höhere Stufe = mehr Schaden)
- [ ] Anzeige: Welle 1/3, Palisade 🛡️ 100 %

### Kapitel 9 – Die Apotheke
- [ ] Gefährliche Erkundung mitten in der Innenstadt (viele Zombies)
- [ ] Verletzungen, Krankenstation heilt, Medizin wird gebraucht

### Kapitel 10 – Notizen eines Arztes
- [ ] Story-Fund: Notizbuch, das Fieber begann im Wasserwerk → öffnet Akt III

## 📋 Später (Akt III und Ideen)
- [ ] Kapitel 11 – Der Bus (Emil repariert einen Schulbus)
- [ ] Kapitel 12 – Das Wasserwerk (das Fieber war kein Unfall)
- [ ] Kapitel 13 – Die Brücke an der B7 (riesige Horde)
- [ ] Kapitel 14 – Bleiben oder gehen (zwei Enden)
- [ ] Endlos-Modus: freies Bauen mit immer größeren Horden
- [ ] Werkstatt baut Waffen (z. B. Axt, Speer), weitere Gegnerarten („Feuerwehrmann“, „Läuferin“)
- [ ] Tag-und-Nacht-Wechsel im normalen Spiel
- [ ] Tagebuch-Seiten in der Stadt, Nebenaufträge per Funkturm, Jahreszeiten
- [ ] Töne und Musik (bisher ist das Spiel stumm)
- [ ] Überlebende sichtbar bei der Arbeit (laufen zu ihrem Gebäude)

## 🐞 Bekannte Kleinigkeiten
- [ ] Alte Spielstände haben 0 Stein (Stein gab es vorher nicht) – müssen erst Felsen abschlagen
- [ ] Rohstoffleiste bricht am Handy in zwei Zeilen um (funktioniert, könnte schöner sein)
