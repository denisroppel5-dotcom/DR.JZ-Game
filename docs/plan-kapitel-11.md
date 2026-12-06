# Plan: Kapitel 11 – Der Bus

Stand: Dezember 2026 · Status: **Entwurf zur Freigabe** (noch kein Spielcode)

## 1. Worum es geht

Kapitel 10 endet mit Maras Funkspruch („Bringt die Notizen … Die Brücke an der B7 hält noch. Aber nicht mehr lange.“), Kurts „Zweihundert Kilometer. Zu Fuß schaffen wir das nie.“ und Emils Grinsen: „Am Schulhof steht ein alter Bus …“. Kapitel 11 löst genau das ein: Emil will den Schulbus der **Grundschule Velden** wieder fahrtüchtig machen. Erst braucht er richtiges Werkzeug (**Werkstatt Stufe 3**), dann begleitest du ihn zum Schulhof im Westen der Stadt und **hältst ihm die Infizierten vom Leib, während er in drei Abschnitten schraubt** – der Lärm lockt sie an. Am Ende springt der Motor an, du steigst ein, und Emil fährt den Bus zur Zuflucht. Damit beginnt **Akt III – Das Leuchtfeuer**.

So steht es in `STORY.md` („Kapitel 11 – Der Bus: Emil will einen alten Schulbus reparieren (viel Schrott, Werkstatt Stufe 3+)“). Das Kapitel öffnet am Ende Kapitel 12 (Das Wasserwerk), ohne etwas über Halle 3 zu verraten.

## 2. Die neue Idee: Reparatur unter Druck („Stellung halten“ draußen)

**Eine neue Sache:** Ein Ort draußen in der Stadt, an dem eine Arbeit läuft, die **nur vorankommt, solange kein Infizierter in der Nähe ist**. Emil arbeitet am Bus, ein Balken oben zeigt den Fortschritt. Jeder Abschnitt kostet Schrott (und einmal Wasser) aus dem Lager und lockt eine kleine Welle Infizierter aus der Innenstadt an, die **auf den Bus zumarschieren**. Erreichen sie ihn und schlagen auf ihn ein, wirft das Emil ein paar Sekunden zurück. Du bist diesmal die Palisade.

Alles andere ist schon da und wird wiederverwendet:

| Teil | Woher |
|---|---|
| Ausbau-Ziel „Werkstatt Stufe 3“ | Ziel-Art `build` mit `level` (wie „Krankenstation Stufe 2“ in Kapitel 9) |
| Pfeil am Boden zum Schulhof | `explore.js` `PLACES` + Ziel `to:` |
| Emil folgt dir zum Schulhof | Begleiter-Code der Familie Petrov (`explore.js` `makeFamily`, `moveFamily`), hier mit einer Person |
| Infizierte am Schulhof, erst ab Kapitel 11 | `zSpots` mit `{ group: 'bus' }` + `zombies.wake('bus')` (wie Kapitel 10) |
| Welle läuft auf den Bus zu und schlägt zu | Horden-Zombies aus Kapitel 8: `zombies.summon`, Marschieren, `wallHit` (`horde.js`, `siege.js`) – Ziel ist der Bus statt der Palisade |
| „Nicht arbeiten, solange ein Zombie nah ist“ | `danger()` aus `loot.js` (wie beim Kistensuchen) |
| Davor stehen bleiben löst etwas aus, kostet Rohstoffe | wie `treat()` an der Krankenstation und `radio()` am Funkturm |
| Fortschritts-Anzeige oben in der Mitte | Stil der Horden-Anzeige `.siege` |
| Kisten im Hausmeisterkeller | `lootSpots` / `LOOT` (neue Kistenart `schule`) |
| Schulhof statt eines Wohnblocks | wie der Wasserturm: `towerSite()` sucht einen Block, `main.js` zeichnet ihn nicht |

**Warum das Spaß macht:**
- Zum ersten Mal **verteidigt man draußen** etwas, das wächst: Man sieht den Balken steigen, hört (liest) Emil fluchen, wenn einer durchkommt, und rennt hin. Das ist die Horden-Nacht im Kleinen, aber mitten in der Stadt und ohne Wachtürme.
- Die Spannung steigt von Abschnitt zu Abschnitt (3 → 4 → 5 Infizierte), und jeder Abschnitt verändert den Bus sichtbar: erst Räder, dann Motor (Rauch), dann Licht. **Man sieht, wofür der Schrott ausgegeben wird.**
- Die Belohnung ist ein Bild: Der Bus fährt mit dir los, mäht unterwegs einen Infizierten um („💥 Rumms!“) und steht danach **dauerhaft vor dem Tor der Zuflucht** – das Ziel von Akt III ist ab jetzt sichtbar.
- Kein Scheitern mit Verlust (anders als die Palisade in Kapitel 8): Wer stürzt, fängt nur den laufenden Abschnitt neu an. Das passt zu kurzen Sitzungen am iPhone.

### Zahlen

| Was | Wert | Bemerkung |
|---|---|---|
| Werkstatt Stufe 1 → 3 | 🪵 320 · 🪨 185 · 🔩 230, Bauzeit 0:54 + 1:37 | aus `base.js` (`cost`, `buildSeconds`) |
| Schulhof | ganzer Wohnblock nahe Punkt (−16, 4) → mit dem echten Kartengenerator: **(−15,5 \| 2,5)**, ca. **16 Einheiten** von der Zuflucht im Westen | neuer Stadtteil; Amt (−10 \| −13), Auto (−23 \| −7), Apotheke (−24 \| −21), Wasserturm (5,5 \| −24,5) liegen alle weit genug weg |
| Infizierte auf dem Schulhof (`group: 'bus'`) | **5**, normale Werte (55–85 Leben, 6–11 Schaden) | erst ab Kapitel 11 |
| Kisten im Hausmeisterkeller (`schule`) | **2**, je 🔩 30–45 · 🪵 5–15, nach 40 min wieder voll | ca. 75 🔩 – Hilfe gegen Warten |
| Abschnitt 1 – Räder und Bremsen | 🔩 **60**, Arbeit **40 s**, Welle **3** Infizierte (alle 8 s einer) | |
| Abschnitt 2 – Motor | 🔩 **110** · 💧 **40**, Arbeit **50 s**, Welle **4** (alle 8 s) | Kühler braucht Wasser |
| Abschnitt 3 – Batterie und Licht | 🔩 **90**, Arbeit **40 s**, Welle **5** (alle 7 s) | Emils Fach |
| Summe Reparatur | **🔩 260 · 💧 40** | liegt unter der Vorgabe 300–400 🔩 |
| Start eines Abschnitts | 1,5 s neben dem Bus stehen (Abstand < 1,0), Werkstatt mindestens Stufe 3, Rohstoffe reichen | wie Krankenstation |
| Arbeit pausiert, wenn … | ein lebender Infizierter näher als **1,5** am Bus ist **oder** du weiter als **6** weg bist | `danger(bus, 1,5)` |
| Schlag auf den Bus | alle 1,5 s, je **−2 s** Fortschritt (nie unter den Anfang des Abschnitts) | wie Palisade `WALL.every` |
| Wellen erscheinen | 7–9 Einheiten vom Bus Richtung Innenstadt, mindestens 4 von dir entfernt | `world.resolve` |
| Du stürzt / gehst heim (> 15 weg) | laufender Abschnitt fängt von vorn an, **ohne neu zu bezahlen**; Wellen-Zombies verschwinden (`dismiss`) | |
| Heimfahrt | ca. **8 s**, feste Strecke Schulhof → Parkplatz vor der Zuflucht (−7,5 \| 3), Infizierte auf dem Weg werden umgefahren | Kamera folgt dem Bus |
| Belohnung Kapitel 11 | 🪵 150 · 🥫 100 · 💊 20 | Vorräte „für die Fahrt“; Holz für HQ Stufe 4 |

### Entscheidung: Belohnung von Kapitel 10 anheben

**Neu: 🔩 250 · 🪨 150 · 💊 15** (bisher 🔩 200 · 🪨 120 · 💊 15), **kein Holz dazu.**

Begründung: Der Ausbau der Werkstatt von Stufe 1 auf 3 kostet 🔩 230 · 🪨 185 · 🪵 320. Mit 🔩 250 ist der Schrott-Teil ganz bezahlt (+20 Rest), der Stein zu gut 80 %. Holz ist zu diesem Zeitpunkt kein Engpass: zwei oder mehr Holzfällerhütten (Stufe 2+) und Bäume von Hand liefern es schnell. Stein (Steinbruch 4/min auf Stufe 1) und Schrott sind die knappen Rohstoffe – dort hilft die Belohnung am meisten. So kann man Kapitel 11 sofort mit dem Ausbau beginnen, und der eigene Schrott-Vorrat bleibt für den Bus.

Wer Kapitel 10 schon mit der alten Belohnung abgeschlossen hat, bekommt nichts nachgezahlt: Diese Spieler stehen seitdem auf „Fortsetzung folgt“, ihre Gebäude haben weiter produziert, das Lager ist bei ihnen meist voller als bei jemandem, der direkt durchspielt.

## 3. Texte

Figur, die die Tipps gibt (`who`): **Emil** – technisch, praktisch, ein bisschen stolz. Das Kapitel bekommt zusätzlich `act: 'Akt III – Das Leuchtfeuer'` (siehe Abschnitt 4, HUD).

### Intro

> Am Morgen nach dem Funkspruch sitzt Emil schon über einer Zeichnung, als die anderen aufwachen. Ein Bus, mit Pfeilen und Zahlen daneben. „Grundschule Velden, Westseite“, sagt er. „Der Schulbus steht da seit dem ersten Tag auf dem Hof. Ich habe ihn gesehen, als ich zu euch kam.“
>
> „Ein Bus, der seit sechs Wochen im Regen steht“, brummt Kurt. „Platte Reifen, leere Batterie, und im Tank wohnen Mäuse.“ Emil zuckt mit den Schultern. „Räder, Motor, Batterie. Drei Abschnitte. Für jeden brauche ich Schrott – und Ruhe zum Schrauben. Wenn ich am Motor arbeite, hört man das bis in die Innenstadt.“
>
> Lena sieht von einem zum anderen. „Neun Leute, zweihundert Kilometer und eine Brücke, die nicht mehr lange hält. Wenn wir gehen, dann mit diesem Bus.“ Sie sieht dich an. „Pass auf Emil auf, ja? Er schraubt – du hältst ihm den Rücken frei.“
>
> Viktor sagt nichts. Er sitzt etwas abseits und dreht einen kleinen Schlüssel zwischen den Fingern.

### Ziele mit Tipps

| # | Ziel (Text in der Liste) | Art | Tipp (Emil) |
|---|---|---|---|
| 1 | Baue die Werkstatt auf Stufe 3 aus | `build: 'werkstatt', level: 3` | „Für einen Busmotor brauche ich richtiges Werkzeug: Wagenheber, Schweißgerät, Drehmomentschlüssel. Stell dich vor die Werkstatt 🛠️ und tippe auf ⬆. Steht sie noch auf Stufe 1, dann zweimal.“ |
| 2 | Bring Emil zum Schulhof | `event: 'schulhof'`, `to: 'schule'` | „Ich komme mit. Die Schule liegt im Westen, den gelben Bus kann man kaum übersehen. Geh nicht zu schnell, ich bin kein Läufer. Auf dem Hof stehen ein paar von denen – erst wegräumen, dann schrauben.“ |
| 3 | Abschnitt 1: Räder und Bremsen (🔩 60) | `event: 'bus1'`, `to: 'schule'` | „Stell dich neben mich an den Bus und bleib kurz stehen, dann lege ich los. Solange einer von denen am Bus ist, kann ich nicht arbeiten. Oben siehst du, wie weit ich bin.“ |
| 4 | Abschnitt 2: Motor (🔩 110 · 💧 40) | `event: 'bus2'`, `to: 'schule'` | „Jetzt der Motor. Der macht Lärm – es kommen mehr. Der Kühler braucht 40 💧. Fehlt Schrott? Im Keller der Schule hat der Hausmeister Kisten stehen. Und zu Hause arbeitet der Schrottplatz weiter.“ |
| 5 | Abschnitt 3: Batterie und Licht (🔩 90) | `event: 'bus3'`, `to: 'schule'` | „Zum Schluss mein Fach: Batterie, Kabel, Scheinwerfer. Wenn das Licht angeht, sieht man uns in der halben Stadt. Halt durch, das ist der letzte Abschnitt.“ |
| 6 | Steig ein – Emil fährt heim | `event: 'busda'`, `to: 'schule'` | „Er läuft! Steig vorne ein, ich fahre. Festhalten – ich bremse nicht für die da.“ |

Wichtig: Story-Ereignisse bleiben über alle Kapitel gespeichert (`seen`). Deshalb heißen die neuen Ereignisse **nicht** `heim` (gibt es schon aus Kapitel 6), sondern `schulhof`, `bus1los`, `bus1`, `bus2los`, `bus2`, `bus3los`, `bus3`, `busda`. Ein neuer Test stellt sicher, dass kein Ereignis in zwei Kapiteln vorkommt.

Meldungen unten im Spiel (`base.say`):
- Ankunft: „🚌 Der Schulhof. Der gelbe Bus steht auf Holzklötzen, die Scheiben sind blind vor Staub.“
- Werkstatt noch zu klein: „🔧 Emil: ‚Ohne Werkzeug aus der Werkstatt (Stufe 3) wird das nichts.‘“
- Abschnitt beginnt: „🔧 Emil legt los: Räder und Bremsen. −60 🔩. Halt sie ihm vom Leib!“
- Zu wenig: „🔧 Emil: ‚Für den Motor brauche ich 110 🔩 und 40 💧 – wir haben erst 72 🔩.‘“ (danach 6 s Ruhe, wie bei Lena)
- Du gehst zu weit weg: „🔧 Emil: ‚He! Lass mich hier nicht allein!‘“
- Schlag auf den Bus: kleine aufsteigende Zahl „🚌 −2 s“
- Abschnitt fertig: „✅ Räder und Bremsen sitzen. Emil wischt sich die Hände ab: ‚Weiter.‘“ (Motor: „✅ Der Motor hustet, spuckt schwarzen Rauch – und läuft. Emil strahlt.“ Licht: „✅ Die Scheinwerfer gehen an. Emil: ‚Steig ein!‘“)
- Du stürzt: „🚌 Emil hat sich im Bus eingeschlossen. Den Abschnitt fängt er gleich von vorn an – bezahlt ist er schon.“
- Losfahren: „🚌 Der Motor heult auf. Emil: ‚Festhalten!‘“ · beim Umfahren: „💥 Rumms!“
- Ankunft: „🏕️ Mit quietschenden Bremsen hält der Bus vor dem Tor. Alle laufen zusammen.“

Anzeige oben (wie bei der Horde): „🔧 Abschnitt 2/3 · Motor“, darunter der Balken und „🧟 2“. Steht einer am Bus: „⚠ Emil kann nicht arbeiten“.

### Belohnung

🪵 150 · 🥫 100 · 💊 20

### Outro

> Der Bus steht vor dem Tor: gelb, verbeult, ein Scheinwerfer flackert. Sascha klettert als Erste hinein und lässt sich auf die hinterste Bank fallen. „Platz für alle!“, ruft sie.
>
> Kurt geht einmal um den Bus herum und tritt gegen einen Reifen. „Hält“, brummt er. Aus seinem Mund ist das ein Lob.
>
> Lena zählt Sitze, Decken und Wasserkanister. „Für die Fahrt brauchen wir Vorräte für mindestens drei Tage. Und Medizin. Ich will niemanden unterwegs verlieren.“
>
> In der Nacht meldet sich Mara. „Ein Bus? Gut. Die Brücke an der B7 trägt noch – aber auf eurer Seite sammeln sie sich.“ Eine Pause. „Habt ihr etwas über Halle 3?“
>
> Alle sehen Viktor an. Er legt den kleinen Schlüssel auf den Tisch. Am Ring hängt ein verblasster Anhänger: „H3“. „Ich habe ihn nie weggeworfen“, sagt er leise. „Morgen gehen wir ins Wasserwerk. Und diesmal gehe ich mit.“
>
> Fortsetzung folgt: Kapitel 12 – Das Wasserwerk …

**Abweichungen / Vorschläge gegenüber `STORY.md` (bitte freigeben):**
1. Der Bus steht auf dem Hof der **Grundschule Velden** im Westen; Emil hat ihn auf seinem Weg zur Zuflucht gesehen (neu, passt zu Kapitel 3).
2. **Viktor hat den Schlüssel zu Halle 3 noch** und will in Kapitel 12 mitkommen (neu; leitet Kapitel 12 ein, verrät aber nicht, was in Halle 3 war).
3. Maras „auf eurer Seite sammeln sie sich“ kündigt die Horde an der Brücke (Kapitel 13) an – passt zu `STORY.md`.
4. Albrechts Proben in der Apotheke (Kapitel 10, Seite 4) bleiben offen – für Kapitel 12 oder 14 aufheben.

## 4. Umsetzung (für den Bau, kein Code in diesem Plan)

### Neue reine Logik: `src/bus.js` (ohne Three.js, testbar)
- `PARTS`: die drei Abschnitte `{ id: 'bus1', name: 'Räder und Bremsen', cost: { schrott: 60 }, secs: 40, wave: 3, every: 8 }`, … (Zahlen oben).
- `schoolSite(structures, at = [-16, 4])`: wie `towerSite` – der nächste ganze, nicht zerstörte Wohnblock (nicht der Wasserturm-Block). Liefert Mitte, Platz für das Schulhaus (eine Hälfte), Platz für den Bus (andere Hälfte) und die Tür des Busses (zur Gasse/Straße hin).
- `createRepair()` → `{ part: 0, t: 0, spawned: 0, on: false }` (nur im Speicher, nicht gespeichert).
- `begin(r, seen, res, werkstattLevel)`: prüft Werkstatt ≥ 3 und Rohstoffe, gibt einen Grund zurück oder zieht die Kosten ab. Ist `busNlos` schon gesehen (bezahlt), wird nicht neu bezahlt.
- `step(r, dt, { blocked, away })` → Ereignisse `'spawn'`, `'done'`; Fortschritt nur, wenn nicht `blocked` und nicht `away`.
- `hitBus(r)`: −2 s, nie unter 0.
- `reset(r)`: Abschnitt von vorn (bei Sturz / Weggehen).
- `ROUTE` bzw. `busRoute(cells, school)`: feste Wegpunkte vom Hof zum Parkplatz vor der Zuflucht (Vorschlag: Hof → Gasse z = 4 nach Osten → über die Wiese → (−7,5 \| 3)). Mit dem echten Generator geprüft: Auf der Gasse liegt eine Kiste bei (−9,8 \| 3,8) – die Strecke muss vorher abbiegen (Test unten).
- `rideAt(route, t)`: Position und Richtung des Busses nach t Sekunden (für die Fahrt und den Test).

### `src/story.js`
- Neues Kapitel `{ id: 'bus', title: 'Der Bus', who: 'Emil', act: 'Akt III – Das Leuchtfeuer', … }` mit den Zielen oben (nur bestehende Ziel-Arten `build` und `event` mit `to` – **keine neue Ziel-Art**).
- Kapitel 10 (`notizen`): `reward` auf `{ schrott: 250, stein: 150, medizin: 15 }`; Outro unverändert.
- Neue Konstante `BUS_CH = CHAPTERS.findIndex(c => c.id === 'bus')`.
- Kommentar über den Ziel-Arten: `to: … | 'schule'` ergänzen.
- Neue kleine Funktion `chapterLabel(st)` für die Kopfzeile (siehe HUD).

### `src/loot.js`
- `LOOT.schule = { name: 'Hausmeisterkiste', items: [['schrott', 30, 45], ['holz', 5, 15]] }`.
- `lootSpots(…, school)`: die 2 Schulkisten **ganz am Ende** anhängen (nach dem Apothekenschrank). Wichtig: Die Kisten-Nummern sind im Spielstand (`zuflucht.loot.v1`) gespeichert – an der bisherigen Reihenfolge darf sich nichts ändern, auch nicht an der Schleife für Stadtkisten.

### `src/zombies.js`
- `summon(x, z, to)` bekommt ein optionales Ziel `to = { x, z, r }` (Standard: die Zuflucht). Marschierende laufen dorthin und schlagen dort zu wie an der Palisade. `wallHit(z)` wird weiter gerufen; `z.to` sagt, worauf geschlagen wurde.
- Keine neuen Kampfwerte.

### `src/main.js`
- `const school = schoolSite(structures)`; den Block dort nicht zeichnen und kein Hindernis setzen (wie `site.structure` beim Wasserturm). Stattdessen: niedriges Schulhaus (`house(WIDE…)`) auf einer Hälfte, Absperrgitter (`TrafficBarrier`) am Rand, der Bus auf der anderen Hälfte (Hindernis `world.box`). Der Boden wird von selbst Pflaster.
- 5 `zSpots` mit `{ group: 'bus' }` auf dem Hof.
- `wallHit` weiterleiten: `z => z.to ? busfix.hit(z) : siege.wallHit(z)`.
- `busfix` erzeugen und in der Schleife aktualisieren; während der Fahrt Steuerung und Kampf aus, Spielfigur unsichtbar, Kamera folgt dem Bus, Zombies greifen nicht an (`alive = false`).
- Hinweis: Das Schulhaus verbraucht Zufallszahlen (`R()`) für Modell und Farbe. Dadurch rücken Deko und Zombie-Startplätze etwas – das ist harmlos (nichts davon ist gespeichert). Kisten, Sammelstellen und Notiz-Fundorte haben eigene Startwerte und bleiben gleich.

### `src/base3d.js`
- `busModel(stage)`: einfacher Bus aus Kästen im Stil der Gebäude (gelb, ca. 1,3 × 0,36 × 0,4, also gut 1,5 Figurenhöhen). Stufe 0 auf Holzklötzen ohne Räder, 1 mit Rädern, 2 Motorhaube zu (beim Fertigwerden eine Rauchwolke), 3 Scheinwerfer leuchten. *(Alternative: `Vehicle_Truck` aus `assets/q` gelb einfärben und strecken – sieht aber eher nach Lastwagen aus.)*

### Neu: `src/busfix.js` (Anzeige, wie `siege.js`)
- Bus am Schulhof (Stufe aus den Ereignissen `bus1`–`bus3`), nach `busda` dauerhaft am Parkplatz vor dem Tor.
- 1,5 s neben dem Bus stehen → `begin()`; Meldungen wie oben.
- Fortschrittsanzeige oben (gleiche Klasse wie `.siege`, eigener Text). Sie ist wichtig, weil die Ziel-Liste draußen automatisch einklappt.
- Wellen: `zombies.summon(x, z, { x: bus.x, z: bus.z, r: 0.75 })`; nach dem Abschnitt `zombies.dismiss()` für die Übrigen.
- Fahrt: nach `bus3` 1 s an der Bustür stehen → einsteigen, `rideAt()` 8 s abfahren, Infizierte im Weg mit `zombies.shoot(z, 999, …)` umfahren („💥 Rumms!“), dann `story.event('busda')`, Figur am Tor innen absetzen.

### `src/explore.js`
- `PLACES.schule` = Bustür (Pfeil funktioniert dann von selbst).
- Emil als Begleiter: eigener Farbeintrag (blaue Arbeitsjacke, graue Hose, dunkle kurze Haare) und `moveFamily` für eine Liste mit nur ihm. Er folgt ab Ziel 2, bleibt dann am Bus stehen, kommt nach der Fahrt an die Zuflucht (neben den Bus). Wie die Petrovs wird er nicht angegriffen.
- `storyStep()`: ab Kapitel 11 `zombies.wake('bus')`; `schulhof` auslösen, wenn du und Emil näher als 2 am Bus seid.

### HUD vereinheitlichen: „Etappe“ → „Kapitel“
Heute steht oben links fest im HTML „Etappe 10 · Notizen eines Arztes“, in der Ziel-Liste aber „Kapitel 10 · …“. „Etappe“ war der Name für Bau-Abschnitte während der Entwicklung, „Kapitel“ ist das, was die Spielerin erlebt.

**Vorschlag:**
- Im Spiel heißt es überall **„Kapitel“**. Die Kopfzeile wird nicht mehr von Hand gepflegt: `storyui.js` setzt den Text aus `chapterLabel(st)`, z. B. „Kapitel 11 · Der Bus“, nach dem letzten Kapitel „Fortsetzung folgt“. In `index.html` bleibt nur ein leerer Platzhalter. Damit vergisst niemand mehr, die Zeile bei einem neuen Kapitel anzupassen.
- Das erste Kapitel eines Aktes zeigt im Intro über dem Titel „Akt III · Kapitel 11“ (Feld `act`), sonst wie bisher „Kapitel 11“.
- In `README.md` die Überschriften der Kapitel-Abschnitte von „(Etappe 6–10)“ auf „(Kapitel 6–10)“ umstellen; „Etappe 2–5“ (Bauen, Rohstoffe, Story, Kampf) ohne Zusatz. In Code-Kommentaren darf „Etappe“ bleiben.

### `localStorage`
- **Keine neuen Schlüssel.** Bezahlte und fertige Abschnitte und die Heimfahrt sind Story-Ereignisse in `zuflucht.story.v1` (`seen`). Der Fortschritt *innerhalb* eines Abschnitts wird nicht gespeichert (höchstens 50 s; nach dem Neuladen fängt Emil ihn von vorn an, ohne neu zu bezahlen).
- Alte Spielstände nach Kapitel 10 stehen auf `ch = 10` („Fortsetzung folgt“). Mit dem neuen Kapitel gibt es `CHAPTERS[10]`, das Intro von Kapitel 11 startet beim nächsten Öffnen. `loadStory` begrenzt `ch` schon.
- Kisten-Spielstand: die neuen Kisten bekommen neue Nummern am Ende, alte Einträge bleiben gültig.
- Neu laden während der Fahrt: `busda` fehlt noch → der Bus steht repariert am Schulhof, man steigt einfach noch einmal ein.

### Doku
- `STORY.md`: Kapitel 11 als ✅ spielbar mit Zielen/Belohnung; Kapitel 10 Belohnung auf 🔩 250 · 🪨 150 · 💊 15; Zeile „Spielbar sind bisher Kapitel 1–10“ anpassen; Viktors Schlüssel bei den Figuren.
- `PLAN.md`: Kapitel 11 abhaken, Testanzahl anpassen; unter „Ideen“: die Werkstatt hat außer dem Bus noch keine eigene Aufgabe („baut Waffen und Werkzeug“).
- `README.md`: Abschnitt „Der Bus (Kapitel 11)“, `bus.js`/`busfix.js` in der Dateiliste, Überschriften wie oben.
- `CLAUDE.md`: `bus.js` in die Liste der getesteten Logik.

## 5. Tests

### Neu: `tests/bus.test.mjs` (`node --test`)
1. `schoolSite` liefert für dieselbe Karte immer denselben Ort, einen ganzen Block in der Stadt (`zoneAt === 'city'`), nicht den Wasserturm-Block.
2. Der Schulhof ist 12–20 Einheiten von der Zuflucht entfernt und mindestens 6 von Wasserturm, Apotheke, Gesundheitsamt, Albrechts Auto und Albrechts Ort.
3. Die Bustür grenzt an eine Straße oder Gasse (erreichbar, kein Festlaufen).
4. `PARTS`: drei Abschnitte, Kennungen eindeutig und jeweils ein Ziel in Kapitel `bus`; Summe Schrott zwischen 200 und 400 (Schutz gegen versehentlich zu teure Zahlen).
5. `begin`: ohne Werkstatt Stufe 3 → Grund; zu wenig Rohstoffe → Grund, nichts abgezogen; genug → genau die Kosten abgezogen; schon bezahlt (`bus1los` gesehen) → nichts abgezogen.
6. `step`: Fortschritt nur ohne `blocked`/`away`; Abschnitt ist nach genau `secs` Sekunden fertig; es erscheinen genau `wave` Infizierte im Abstand `every`, danach keine mehr.
7. `hitBus`: −2 s, nie unter 0; `reset` setzt auf 0.
8. Fahrstrecke: Start am Hof, Ende am Parkplatz außerhalb der Palisade; entlang der Strecke (alle 0,2 Einheiten) kein Haus, kein Autowrack, keine Kiste näher als 0,5; Parkplatz nicht auf dem Trampelpfad (`pathDist` > 1), keine Sammelstelle näher als 1.
9. `rideAt`: am Anfang am Hof, nach der Fahrzeit am Parkplatz, dazwischen stetig.

### Ergänzt: `tests/story.test.mjs`
- Der bestehende Test „jedes Kapitel ist mit den Regeln des Spiels erreichbar“ läuft automatisch durch Kapitel 11 (Werkstatt ausbauen + Ereignisse).
- Neu: **Kein Story-Ereignis kommt in zwei Kapiteln vor** (schützt vor `heim`-Doppelungen, weil `seen` über Kapitel hinweg erhalten bleibt).
- Neu: Ein Spielstand nach Kapitel 10 (`ch: 10`, `introSeen: false`) lädt sauber und steht am Anfang von Kapitel `bus`.
- Neu: Die Belohnung von Kapitel 10 deckt den Schrott für die Werkstatt Stufe 1 → 3 (`cost('werkstatt', 2) + cost('werkstatt', 3)`).
- Neu: `chapterLabel` – „Kapitel 11 · Der Bus“ während Kapitel 11, „Fortsetzung folgt“ nach dem letzten.

### Ergänzt: `tests/loot.test.mjs`
- Die Kisten vor der Änderung haben dieselben Nummern und Orte wie vorher (die ersten 35 bleiben gleich), die zwei Schulkisten stehen am Ende, auf dem Schulhof und nicht im Bus/Schulhaus.

### Im Browser prüfen (`index.html?debug`, zuerst im iPhone-Format)
- Alter Spielstand nach Kapitel 10: Beim Öffnen erscheint das Intro „Akt III · Kapitel 11“; Kopfzeile oben links zeigt „Kapitel 11 · Der Bus“.
- Kopfzeile, eingeklappte Ziel-Liste und Fortschrittsanzeige oben in der Mitte überdecken sich nicht – auf iPhone SE (375 × 667) und iPhone 15 (393 × 852) hochkant; auch mit langem Text „⚠ Emil kann nicht arbeiten“.
- Emil folgt zum Schulhof, bleibt nicht an Ecken hängen (sonst taucht er nach 7 Einheiten Abstand hinter dir auf).
- Der Bus ist von Weitem als gelber Bus zu erkennen; jede Stufe sieht anders aus.
- Wellen kommen aus der Stadt, nicht aus Hauswänden, nicht direkt neben dir; Schläge auf den Bus zeigen „🚌 −2 s“.
- Zu wenig Schrott: Meldung, kein Abzug; mit genug Schrott wird genau einmal bezahlt (auch nach Neuladen mitten im Abschnitt).
- Sturz mitten im Abschnitt: Abschnitt fängt von vorn an, nichts wird neu bezahlt, Wellen-Zombies sind weg.
- Fahrt: Kamera folgt flüssig, Figur unsichtbar, kein Angriff währenddessen, keine Durchfahrt durch Häuser/Kisten; Ankunft am Tor, danach steht der Bus dauerhaft dort und stört weder den Weg zum Tor noch Sammelstellen.
- Neu laden nach dem Kapitel: Bus steht vor dem Tor, Emil daneben; Schulhof ohne Bus.
- FPS auf dem iPhone am Schulhof mit 5 + 5 Infizierten beobachten.

## 6. Balance-Schätzung

- **Dauer: etwa 15–20 Minuten** (Ziel 10–20). Werkstatt-Ausbau ≈ 2,5 min Bauzeit (läuft, während man schon losgeht – der Pfeil zeigt gleich zum Schulhof). Weg zum Schulhof mit Emil ≈ 2 min, Hof freikämpfen ≈ 2 min, drei Abschnitte mit Arbeit 40 + 50 + 40 s plus Pausen durch Kämpfe ≈ 5–6 min, Fahrt 8 s, Lesen ≈ 2 min.
- **Schrott-Rechnung:** Die neue Belohnung von Kapitel 10 bezahlt den Schrott der Werkstatt. Bis Abschnitt 1 vergehen ≈ 6–7 min; in der Zeit liefert der Schrottplatz 6–13 🔩/min (≈ 40–90 🔩), die zwei Hausmeisterkisten ≈ 75 🔩, Stadtkisten unterwegs ≈ 25 🔩 je Kiste. Abschnitt 1 (60) ist damit fast immer sofort möglich, Abschnitt 2 und 3 (110 + 90) brauchen im ungünstigsten Fall **3–8 min Warten** (Schrottplatz Stufe 1 ohne Arbeiter, keine Vorräte). Mit Schrottplatz Stufe 2 und 2 Arbeitern kaum Warten. Wer schon vorher die Werkstatt ausgebaut hat, wartet gar nicht.
- **Schwierigkeit:** zwischen Kapitel 10 (höchstens 4–5 an einem Ort) und Kapitel 8 (21 Infizierte, aber Wachtürme). Hier 5 auf dem Hof, dann 3 + 4 + 5 nacheinander, nie mehr als etwa 5 gleichzeitig. Wunden 🩸 sind möglich; Kapitel 10 gab 💊 15, die Krankenstation produziert weiter.
- **Risiken:**
  - *Zu viel Warten auf Schrott:* Kosten gestaffelt (60 / 110 / 90), Hausmeisterkisten, Tipp nennt Schrottplatz-Arbeiter. Falls der Spieltest trotzdem lange Wartezeiten zeigt: Abschnitt 2 auf 🔩 90 senken.
  - *Festspielen am Bus:* Fortschritt kann nie unter den Anfang des Abschnitts fallen, es gibt kein Scheitern mit Verlust, bezahlt wird nur einmal. Bleibt ein Marschierer an einem Haus hängen, läuft er schräg vorbei (bestehende Umweg-Logik); erreicht er den Bus nie, blockiert er nur, wenn er näher als 1,5 ist.
  - *AFK-Spiel (Figur parkt neben dem Bus, Handy weg):* Die Wellen schlagen dann auf den Bus und blockieren – Fortschritt bleibt stehen, ohne dass man etwas verliert. Kein Ausnutzen möglich.
  - *Zu leicht:* Wer stark ist, schlägt die Wellen schnell. → Welle 3 auf 6 erhöhen oder `every` verkürzen.
  - *Fahrt und Kamera:* Die Fahrt ist kurz (≈ 8 s) und fest vorgegeben, ohne Lenken – wenig, das schiefgehen kann. Wenn sie im Bau doch Probleme macht: Ausweichlösung siehe Frage 1.
  - *Ziel-Liste eingeklappt:* Die Abschnitts-Kosten stehen in der Ziel-Liste, die draußen einklappt. Deshalb zeigt die Fortschrittsanzeige oben auch die Kosten des nächsten Abschnitts („Nächster Abschnitt: Motor · 🔩 110 · 💧 40“), solange keiner läuft.

## 7. Offene Fragen (mit Empfehlung)

1. **Heimfahrt sichtbar mitfahren – oder kurz abblenden?** Mitfahren (Kamera folgt dem Bus, 8 s, Infizierte werden umgefahren) ist der schönste Moment des Kapitels, braucht aber etwas Arbeit an Kamera und Steuerung. Abblenden (Bild wird schwarz, Bus steht dann vor dem Tor) ist einfach und sicher. *Empfehlung: mitfahren*, Abblenden als Rückfall, falls die Fahrt im Bau Probleme macht.
2. **Hat Viktor den Schlüssel zu Halle 3 noch?** Das gibt Kapitel 12 einen klaren Anfang und Viktor einen Weg, seine Schuld abzutragen. Es legt aber fest, dass Viktor ins Wasserwerk mitkommt (dann wieder Begleiter). *Empfehlung: ja.*
3. **„Etappe“ in der Kopfzeile durch „Kapitel“ ersetzen und die Zeile automatisch aus der Story füllen** (samt „Akt III“ im Intro)? *Empfehlung: ja* – es ist eine kleine Änderung, macht die Anzeige einheitlich und erspart das Nachpflegen bei jedem Kapitel.
