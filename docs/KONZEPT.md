# Spielkonzept (Entwurf)

> Arbeitstitel: **Zuflucht** – Name ist noch offen.
> Dieses Dokument ist unser gemeinsamer Plan. Änderungen bitte per Pull Request, damit beide sie sehen.

## In einem Satz

Ein 3D-Aufbau-Survival-Spiel fürs Handy: Du baust in einer verlassenen Stadt am Waldrand eine Zuflucht für Überlebende auf und verteidigst sie gegen Zombie-Horden – ohne Runden, die Welt läuft dauerhaft weiter.

## Grundidee

- **Kein Rundenende.** Der Spielstand bleibt für immer, man spielt über Wochen und Monate.
- **Kurz reinschauen reicht.** Ein paar Minuten öffnen, Aufträge vergeben, Gebäude starten – während man weg ist, läuft alles weiter (Ernte wächst, Bauten werden fertig).
- **Genre:** Aufbau-Strategie / Survival (wie viele Spiele in den Charts), aber mit **eigenem Thema, eigenem Stil und eigenen Grafiken**. Wir kopieren kein bestehendes Spiel.

## Welt

Die Zuflucht liegt dort, wo die **verlassene Stadt** in den **Wald** übergeht.

| Gebiet | Was man dort findet | Gefahr |
|---|---|---|
| **Stadt** | Schrott, Werkzeug, Medizin, Treibstoff | Viele Zombies, eingestürzte Häuser |
| **Wald** | Holz, Nahrung (Jagd, Beeren), Wasser | Weniger Zombies, aber wilde Tiere und Nebel |
| **Zuflucht** | Unsere Basis in der Mitte | Wird regelmäßig von Horden angegriffen |

**Tag und Nacht:** Tagsüber sammeln die Überlebenden sicherer, nachts sind mehr Zombies unterwegs.

## Kernablauf

1. **Sammeln** – Überlebende bringen Rohstoffe aus Stadt und Wald.
2. **Bauen & verbessern** – Gebäude kosten Rohstoffe und Zeit.
3. **Überlebende aufnehmen** – sie brauchen Essen und Wasser und bekommen Berufe.
4. **Verteidigen** – Mauern, Wachtürme und Kämpfer halten Horden ab.
5. **Erkunden** – Trupps säubern Gebiete auf der Karte und finden neue Rohstoffe und Überlebende.

## Rohstoffe

Holz · Schrott · Nahrung · Wasser · Medizin

## Gebäude (erste Ideen)

| Gebäude | Wofür |
|---|---|
| Hauptquartier | Bestimmt, wie weit andere Gebäude ausgebaut werden können |
| Holzfällerhütte | Holz aus dem Wald |
| Schrottplatz | Schrott aus der Stadt |
| Gemüsegarten / Jagdhütte | Nahrung |
| Brunnen | Wasser |
| Krankenstation | Verletzte heilen, Medizin herstellen |
| Werkstatt | Waffen und Werkzeug |
| Mauer & Wachtürme | Verteidigung gegen Horden |
| Unterkünfte | Platz für mehr Überlebende |
| Funkturm | Aufträge und neue Überlebende finden |

## Überlebende & Helden

- **Überlebende** haben Berufe: Sammler, Bauarbeiter, Wache, Arzt.
- **Helden** sind besondere Figuren mit Fähigkeiten (z. B. Späherin findet mehr Beute, Mechaniker baut schneller). Man schaltet sie nach und nach frei.

## Was wir am Anfang **nicht** machen

- Kein Multiplayer, keine Allianzen (braucht Server – später vielleicht).
- Keine Käufe im Spiel.
- Kein App-Store – erst einmal nur als Web-App fürs Handy.

## Technik (alles kostenlos)

- **Three.js** für 3D im Browser → läuft auf iPhone und Android über einen Link.
- **Spielstand** wird auf dem Handy gespeichert (im Browser). Achtung: Browserdaten löschen = Spielstand weg.
- **Veröffentlichen** über GitHub Pages (kostenlos, muss Denis einmal in den Repo-Einstellungen einschalten).
- **Als App-Symbol** auf den Home-Bildschirm legen („Zum Home-Bildschirm“ in Safari).
- **3D-Modelle & Animationen** aus kostenlosen Paketen mit freier Lizenz (CC0), z. B. Kenney und Quaternius. Quelle und Lizenz jedes Pakets tragen wir in `CREDITS.md` ein.

## Stil

Eigener, leicht vereinfachter 3D-Stil („Low Poly“), Blick schräg von oben auf die Zuflucht. Gedeckte Farben für Stadt und Wald, warme Lichter in der Zuflucht als Kontrast.

## Etappen

| # | Ziel | Fertig, wenn … |
|---|---|---|
| 1 | Zuflucht sichtbar | 3D-Gelände mit Stadt- und Waldrand, Kamera lässt sich mit dem Finger verschieben und zoomen |
| 2 | Bauen | Gebäude platzieren und verbessern, mit Bauzeit |
| 3 | Rohstoffe & Offline | Rohstoffe wachsen über Zeit, auch wenn das Spiel zu ist; Spielstand bleibt gespeichert |
| 4 | Überlebende | Figuren laufen herum, haben Berufe, brauchen Essen und Wasser |
| 5 | Horden | Zombies greifen an, Verteidigung entscheidet über Schaden |
| 6 | Karte & Erkundung | Gebiete säubern, neue Rohstoffe und Überlebende finden |
| 7 | Veröffentlichen | Läuft über GitHub Pages auf dem iPhone |

## Offene Fragen an uns beide

- Wie soll das Spiel heißen?
- Wer übernimmt welche Etappe?
- Soll es eine Geschichte geben (z. B. was ist passiert, warum Zombies)?
- Wie düster soll es sein – eher gruselig oder eher locker/comicartig?
