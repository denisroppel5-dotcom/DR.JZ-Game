# Plan: Kapitel 10 – Notizen eines Arztes

Stand: Dezember 2026 · Status: **Entwurf zur Freigabe** (noch kein Spielcode)

## 1. Worum es geht

Kapitel 9 endet damit, dass Viktor in der Medizin aus der Apotheke das Notizbuch von **Dr. H. Albrecht** (Gesundheitsamt Velden) findet: Alle ersten Kranken wohnten am Wasserwerk. In Kapitel 10 merkt Viktor, dass **Seiten herausgerissen** sind. Der Arzt hat sie unterwegs zurückgelassen – im Gesundheitsamt, in seinem Auto und bei sich selbst. Du folgst seiner Spur durch Velden, liest seine Notizen und bringst Viktor dazu, endlich zu reden. Am Ende steht fest: Das Fieber begann im Wasserwerk – und die Zuflucht nimmt wieder Funkkontakt zu Mara auf. Damit öffnet sich **Akt III**.

So steht es in `STORY.md` („In der Apotheke liegt ein Notizbuch: Das Fieber begann im Wasserwerk von Velden. Story-Fund, öffnet Akt III“). Das Kapitel greift außerdem die Idee „Tagebuch-Seiten und Notizen in der Stadt, die die Vorgeschichte erzählen“ aus „Ideen für später“ auf.

**Wichtig für die Geschichte:** Kapitel 10 verrät nur, *wo* es anfing. Dass es **kein Unfall** war, bleibt für Kapitel 12 (Das Wasserwerk). Die Notizen deuten nur an (versiegeltes Werk, „Halle 3“), sie lösen nichts auf.

## 2. Die neue Idee: Notizseiten finden und lesen

**Eine neue Sache:** Seiten von Albrechts Notizbuch liegen an drei Orten in der Stadt. Jede gefundene Seite wird sofort als Text gezeigt (wie ein handgeschriebener Zettel) und landet im **Notizbuch 📓** – einem neuen kleinen Knopf, über den man alle gefundenen Seiten jederzeit wieder lesen kann.

Alles andere ist schon da und wird wiederverwendet:

| Teil | Woher |
|---|---|
| Pfeil am Boden zum nächsten Ort | `explore.js` (Ziel `to:`), wie Wasserturm und Apotheke |
| Kreis „Durchsuchen …“ (1,4 s stehen, nicht wenn ein Zombie nah ist) | `loot.js` `SEARCH`, `DANGER`; `explore.js` `search()` |
| Ort an einer Straße finden | `loot.js` `pharmacySite()` (sucht ein Haus an einer Straße nahe einem Punkt) |
| Infizierte an festen Orten | `main.js` `zSpots` (wie die Gruppen am Wasserturm und an der Apotheke) |
| Ein besonderer Infizierter (Dr. Albrecht, im Arztkittel) | Outfit „Ärztin“ aus `zombies.js`; Kampf aus `fight.js` (`onKill(zombie)` gibt den Zombie schon mit) |
| Wunden 🩸 und Versorgung in der Krankenstation | `combat.js` `WOUND`, `explore.js` `treat()` |
| Stehen vor einem Gebäude löst etwas aus | wie `treat()` an der Krankenstation, hier am Funkturm |
| Erzählfenster | `storyui.js` (Klasse `.story`) |

**Warum das Spaß macht:**
- Man bekommt für das Erkunden zum ersten Mal **Geschichte** statt nur Rohstoffe. Jede Seite ist eine kleine Belohnung mit einer Frage am Ende („Wer hat das Werk versiegelt?“), die zum nächsten Ort zieht.
- Die drei Orte führen in **Stadtteile, in die man bisher nicht musste** (Westen, Norden), also neue Wege, neue Kisten unterwegs.
- Die Begegnung mit Dr. Albrecht selbst ist ein **leiser, trauriger Höhepunkt**: kein Bossgegner, sondern ein Mensch, dessen Notizen man gerade gelesen hat.
- Das Notizbuch bleibt danach im Spiel – ein Ort, an dem die Vorgeschichte gesammelt wird. In Kapitel 12 (Wasserwerk) kann man es weiter füllen.

### Zahlen

| Was | Wert | Bemerkung |
|---|---|---|
| Seiten | 4 (Seite 1 ist schon im Buch, 3 werden gefunden) | |
| Suchzeit pro Seite | 1,4 s (wie Kisten) | `SEARCH` aus `loot.js` |
| Kein Suchen, wenn ein Zombie näher als | 1,1 | `DANGER` aus `loot.js` |
| Ort 1 – **Gesundheitsamt** | Haus an einer Straße nahe Punkt (−8, −10), ca. **16 Einheiten** von der Zuflucht (≈ 15 s Laufweg geradeaus) | mittlere Stadt, normale Zombie-Dichte |
| Ort 2 – **Albrechts Auto** | Autowrack nahe Punkt (−26, −8), ca. **24 Einheiten**, im Westen | **+4 Infizierte** ums Auto |
| Ort 3 – **Dr. Albrecht** | Straße nahe Punkt (−8, −28), ca. **29 Einheiten**, im Norden („auf dem Weg zum Wasserwerk“) | Albrecht + **3 Infizierte** um ihn herum |
| Dr. Albrecht | normaler Infizierter (55–85 Leben, 6–11 Schaden), Arztkittel, bleibt nahe seinem Ort | keine neuen Kampfwerte |
| Funkturm-Ziel | 1,5 s vor dem Funkturm stehen | wie die Krankenstation |
| Belohnung | 🔩 200, 🪨 120, 💊 15 | Schrott bereitet Kapitel 11 (Der Bus) vor |

(Die Punkte sind mit dem echten Kartengenerator geprüft: Gesundheitsamt ≈ (−10, −13), Auto ≈ (−23, −7), Albrecht ≈ (−7, −28). Die Apotheke liegt bei (−24, −21), der Wasserturm bei (5,5, −24,5) – alle Orte liegen weit genug auseinander.)

## 3. Texte

Figur, die die Tipps gibt (`who`): **Viktor** – kurze, knappe Sätze passend zu seiner verschwiegenen Art. *(Vorschlag; bisher hat Viktor nie Tipps gegeben. Alternative: Lena.)*

### Intro

> Die ganze Nacht hat Viktor über dem Notizbuch gesessen. Am Morgen legt er es vor dich auf den Tisch. „Hier fehlen Seiten“, sagt er. „Herausgerissen. Sauber, mit Absicht.“
>
> Auf der Innenseite des Umschlags steht in krakeliger Schrift: *„Wer das findet: Die Seiten sind dort, wo ich war. Amt – Wagen – Werk.“*
>
> Lena verschränkt die Arme. „Viktor, du weißt etwas. Das sehe ich dir seit Wochen an.“ Viktor schweigt lange. „Erst die Seiten“, sagt er schließlich. „Dann erzähle ich alles.“
>
> Kurt brummt: „Ein toter Arzt schickt uns quer durch die Stadt. Na wunderbar.“

### Ziele mit Tipps

| # | Ziel (Text in der Liste) | Art | Tipp (Viktor) |
|---|---|---|---|
| 1 | Lies Dr. Albrechts Notizbuch | `event: 'buch'` (Knopf 📓 leuchtet) | „Tipp unten auf das Notizbuch 📓. Lies, was er geschrieben hat. Dann verstehst du, wonach wir suchen.“ |
| 2 | Finde die Seite im Gesundheitsamt | `event: 'seite2'`, `to: 'amt'` | „Das Gesundheitsamt. Graues Haus an der Hauptstraße, folge dem Pfeil. Seine Akten lagen im Schrank neben der Tür.“ |
| 3 | Durchsuche Albrechts Auto | `event: 'seite3'`, `to: 'auto'` | „Ein weißer Kombi im Westen, Arzttasche auf dem Beifahrersitz. Da sind mehrere von ihnen. Lock sie weg, bevor du suchst.“ |
| 4 | Finde Dr. Albrecht | `event: 'seite4'`, `to: 'albrecht'` | „Er wollte nach Norden, zum Werk. Weit ist er nicht gekommen. Du erkennst ihn am weißen Kittel. Mach es kurz.“ |
| 5 | Bring die Seiten zu Viktor | `event: 'viktor'`, `to: 'camp'` | „Komm zurück ans Feuer. Ich warte.“ |
| 6 | Funke den Leuchtturm an | `event: 'funk'` | „Emil hat die Antenne neu ausgerichtet. Stell dich vor den Funkturm 📡. Vielleicht hören sie uns diesmal.“ (siehe offene Frage 2) |

Meldungen unten im Spiel (`base.say`):
- Am Gesundheitsamt: „📄 Im Aktenschrank liegt ein zerknitterter Zettel – Albrechts Handschrift.“
- Am Auto: „📄 Unter dem Beifahrersitz klemmt eine Seite.“
- Nach Albrechts Sturz: „📄 In der Kitteltasche steckt die letzte Seite. Auf dem Namensschild steht: Dr. H. Albrecht.“
- Am Feuer: „🔥 Viktor sitzt am Feuer und wartet auf dich.“
- Am Funkturm: „📡 Rauschen … dann eine Stimme. Mara!“

### Die Notizbuch-Seiten *(Inhalt ist Vorschlag, alles kurz genug fürs iPhone)*

**Seite 1 – im Buch (Tag 1–3)**
> *Tag 1.* Zwölf Fiebernde in der Notaufnahme. Alle aus der Siedlung am Wasserwerk. Husten, hohes Fieber, sie sprechen kaum.
> *Tag 3.* Vierzig Fälle. Ich habe Wasserproben aus drei Häusern genommen. Das Labor sagt: „sauber“. Ich glaube es nicht.

**Seite 2 – Gesundheitsamt (Tag 5)**
> *Tag 5.* Ich habe dem Bürgermeister geraten, das Leitungswasser abkochen zu lassen. Abgelehnt – „keine Panik machen“.
> Das Wasserwerk lässt niemanden mehr herein. Am Tor stehen Männer, die ich nicht kenne. Ich nehme meine Akten mit. Hier liest sie sowieso keiner mehr.

**Seite 3 – Albrechts Auto (Tag 8)**
> *Tag 8.* Die ersten Toten sind wieder aufgestanden. Ich habe es selbst gesehen und schreibe es trotzdem kaum hin.
> Ein Schichtleiter aus dem Werk hat mich angerufen. Er sagt, in **Halle 3** sei etwas passiert, vier Tage bevor die ersten krank wurden. Er hat mir einen Schlüssel versprochen. Sein Name: **V. Petrov**.

**Seite 4 – Kitteltasche (Tag 11, letzter Eintrag)**
> *Tag 11.* Ich habe Proben in die Kühlung der Apotheke am Marktplatz gelegt. Wer immer das findet: Bringt sie zu jemandem, der damit etwas anfangen kann.
> Ich gehe jetzt zum Werk. Ich muss sehen, was in Halle 3 ist. Petrov ist nicht gekommen.
> *(Darunter, zittrig:)* Gebissen. Linker Arm. Ich habe noch ein paar Stunden.

### Belohnung

🔩 200 · 🪨 120 · 💊 15

### Outro

> Viktor liest die letzte Seite zweimal. Dann legt er das Buch ins Feuer – und zieht es im letzten Moment wieder heraus. „Ich war der Schichtleiter“, sagt er leise. „Ich hatte den Schlüssel zu Halle 3. Ich bin nicht hingegangen. Ich hatte Angst. Und dann war es zu spät.“
>
> Lange sagt niemand etwas. Dann legt Lena ihm eine Hand auf die Schulter. „Du hast deine Familie gerettet. Das zählt auch.“
>
> In der Nacht rauscht der Funkturm. Emil dreht an den Knöpfen, bis eine Stimme durchkommt: „…hier Nordkap. Wir hören euch.“ Mara. Als Emil vom Wasserwerk erzählt, ist es still in der Leitung. „Bringt die Notizen“, sagt sie dann. „Und alles, was ihr über Halle 3 findet. Die Brücke an der B7 hält noch. Aber nicht mehr lange.“
>
> Kurt sieht in die Runde. „Zweihundert Kilometer. Zu Fuß schaffen wir das nie.“ Emil grinst zum ersten Mal seit Tagen. „Am Schulhof steht ein alter Bus …“
>
> Fortsetzung folgt: Akt III – Das Leuchtfeuer …

**Abweichungen / Vorschläge gegenüber `STORY.md` (bitte freigeben):**
1. Viktor ist der Schichtleiter, der den Schlüssel zu Halle 3 hatte (passt zu „Viktor weiß mehr über das Fieber, als er sagt“, wird aber neu festgelegt).
2. Albrecht hat **Proben** in der Apotheke hinterlegt und Mara will die Notizen haben – das gibt einen Grund für die Reise in Akt III, verrät aber noch nicht, was in Halle 3 war (Kapitel 12).
3. Der Funkkontakt zu Mara kommt schon in Kapitel 10 zurück (Akt III nennt als Ziel „Kontakt zum Leuchtturm aufnehmen“). Der Schulbus wird am Ende nur angedeutet (Kapitel 11).
4. Dr. Albrecht taucht als Infizierter auf.

Die Proben aus Seite 4 müssen **nicht** eingesammelt werden (man hat in Kapitel 9 schon alles aus der Apotheke geholt) – Viktor kann sagen, sie lagen in den Kisten mit der Medizin. Falls gewünscht, kann das in Kapitel 11/12 wieder aufgegriffen werden.

## 4. Umsetzung (für den Bau, kein Code in diesem Plan)

### Neue reine Logik: `src/notes.js` (ohne Three.js, testbar)
- `NOTES`: die vier Seiten (Kennung `seite1` … `seite4`, Überschrift, Text, Fundort-Kennung oder „im Buch“).
- `noteSites(cells)`: berechnet aus der Karte die drei Fundorte `amt`, `auto`, `albrecht` (gleiche Karte → gleiche Orte). Nutzt `pharmacySite(cells, punkt)` aus `loot.js` für das Gesundheitsamt und eine kleine Suche nach dem nächsten Autowrack (`c.wreck`) für Auto und Albrecht-Straße.
- `foundNotes(seen)`: welche Seiten schon gefunden sind (Seite 1 immer, sobald Kapitel 10 begonnen hat).

### `src/story.js`
- Neues Kapitel `{ id: 'notizen', title: 'Notizen eines Arztes', who: 'Viktor', … }` mit den Zielen oben (nur bestehende Ziel-Arten `event` und `to` – **keine neue Ziel-Art nötig**).
- Neue Konstante `NOTES_CH = CHAPTERS.findIndex(c => c.id === 'notizen')` (wie `WOUNDS`).
- Kommentar über den Ziel-Arten um die neuen `to`-Werte `amt | auto | albrecht` ergänzen.

### `src/explore.js` (3D)
- `PLACES` um `amt`, `auto`, `albrecht` erweitern (Pfeil funktioniert dann von selbst).
- Am Gesundheitsamt und am Auto: kleiner weißer Zettel mit Funke (wie bei Kisten), Suchkreis wiederverwenden. Nach dem Suchen: `story.event('seite2' | 'seite3')`, Meldung, Seite zeigen.
- Im Kapitel `notizen`: im Lager am Feuer → `story.event('viktor')` (sobald `seite2`–`seite4` gesehen); vor dem Funkturm 1,5 s stehen → `story.event('funk')` (wie `treat()`).

### `src/zombies.js` + `src/main.js`
- `createZombies` bekommt eine Liste besonderer Infizierter: `{ x, z, outfit: 'Ärztin', tag: 'albrecht' }` (fester Kittel statt zufälligem Outfit, sonst alles gleich).
- `main.js`: 4 zusätzliche `zSpots` ums Auto, Albrecht + 3 an seinem Ort.
- `onKill(z)` in `main.js`: ist `z.tag === 'albrecht'` und Kapitel `notizen` → `story.event('seite4')`. Albrecht steht wie alle nach etwa einer Minute wieder auf – das ist egal, die Seite zählt nur einmal.

### Neu: `src/notebook.js` (Anzeige)
- Knopf **📓** unten rechts über dem ⚙️ (erst sichtbar, sobald Kapitel 10 begonnen hat).
- Fenster im Stil von `.story`, aber wie Papier (heller Hintergrund, Schreibschrift-Anmutung über `font-style: italic`, keine extra Schriftdatei): Liste „Seite 1 … 4“, nicht gefundene grau als „– fehlt –“. Antippen öffnet die Seite. Beim ersten Öffnen: `story.event('buch')`.
- Beim Finden einer Seite öffnet sich dasselbe Fenster direkt mit der neuen Seite.
- `index.html`: ein paar CSS-Zeilen für `.notebook`, `.nbbtn`.

### `localStorage`
- **Keine neuen Schlüssel.** Gefundene Seiten werden als Story-Ereignisse in `zuflucht.story.v1` (`seen`) gespeichert, das gibt es schon. `seen` bleibt nach dem Kapitel erhalten → das Notizbuch bleibt lesbar.
- Alte Spielstände: Wer Kapitel 9 fertig hat, steht auf `ch = 9` („Fortsetzung folgt“). Mit dem neuen Kapitel gibt es `CHAPTERS[9]`, also startet das Intro von Kapitel 10 beim nächsten Öffnen automatisch. `loadStory` begrenzt `ch` schon auf die Kapitelanzahl – nichts geht kaputt.

### Doku
- `STORY.md`: Kapitel 10 als ✅ spielbar mit Zielen/Belohnung eintragen, Viktor-Enthüllung und Funkkontakt; Zeile 4 („spielbar 1–8“) auf den aktuellen Stand bringen.
- `PLAN.md`: Kapitel 10 abhaken, Notizbuch bei „Fertig“; Testanzahl anpassen.
- `README.md`: Abschnitt „Notizen eines Arztes“ (Notizbuch-Knopf, Fundorte) und `notes.js`/`notebook.js` in der Dateiliste; „Spielbar sind Kapitel 1–8“ in „Story & Tutorial“ korrigieren.
- `package.json`/`CLAUDE.md`: `notes.js` in die Liste der getesteten Logik aufnehmen, falls der Test-Befehl Dateien einzeln nennt.

## 5. Tests

### Neu: `tests/notes.test.mjs` (`node --test`)
1. `noteSites` liefert für dieselbe Karte immer dieselben drei Orte, alle in der Stadt (`zoneAt === 'city'`).
2. Die Orte liegen mindestens 6 Einheiten auseinander, nicht im Wachbereich des Wasserturms (`TOWER_AREA + 1`) und mindestens 4 von der Apotheke entfernt.
3. Jeder Ort ist zwischen 10 und 35 Einheiten von der Zuflucht entfernt (weder vor dem Tor noch am Kartenrand).
4. Kein Fundort liegt in einem Hindernis/Haus (Platz vor der Tür bzw. neben dem Wrack, wie bei der Apotheke).
5. `NOTES` hat 4 Seiten mit eindeutigen Kennungen; jede gefundene Seite (`seite2`–`seite4`) ist ein Ziel in Kapitel `notizen`.
6. `foundNotes(seen)`: ohne Funde nur Seite 1; mit `['seite3']` Seite 1 und 3.

### Ergänzt: `tests/story.test.mjs`
- Der bestehende Test „jedes Kapitel ist mit den Regeln des Spiels erreichbar“ läuft automatisch durch Kapitel 10 (nur `event`-Ziele).
- Neu: Ein alter Spielstand nach Kapitel 9 (`ch: 9`, `introSeen: false`, so speichert ihn `claim`) lädt sauber und steht am Anfang von Kapitel `notizen` – das Intro kommt also beim nächsten Öffnen.
- Neu: Die Pfeil-Ziele des Kapitels (`amt`, `auto`, `albrecht`, `camp`) kommen in der richtigen Reihenfolge, wenn die Ereignisse nacheinander eintreten.

### Im Browser prüfen (`index.html?debug`, am besten zuerst im iPhone-Format)
- Alter Spielstand nach Kapitel 9: Beim Öffnen erscheint das Intro von Kapitel 10.
- 📓-Knopf: leuchtet bei Ziel 1, überdeckt weder ⚙️ noch 🔨, „🌙 Nacht“ oder die Betten-Anzeige; Abstand zum unteren Rand (iPhone-Home-Balken, `safe-area-inset-bottom`).
- Seitenfenster auf iPhone SE (375 × 667) und iPhone 15 (393 × 852) hochkant: Text in einem Stück lesbar, ohne Zoom, Knopf „Schließen“ erreichbar; Fenster lässt sich nicht öffnen, während ein Story-Fenster offen ist.
- Pfeil zeigt nacheinander zu Amt, Auto, Albrecht, Zuflucht; der hellblaue Heim-Pfeil stört nicht.
- Suchkreis am Auto blockiert („⚠ Zombie in der Nähe“), solange die Gruppe da ist.
- Albrecht trägt sichtbar den hellen Kittel und ist von Weitem von den anderen „Ärztinnen“ unterscheidbar (sonst: Namensschild-Funke über ihm, solange das Ziel offen ist).
- Albrecht nach Tod/Wiederauferstehen: Seite zählt nur einmal, keine doppelte Meldung.
- Funkturm: 1,5 s davor stehen schließt das Kapitel ab; Outro und Belohnung erscheinen.
- Neu laden mitten im Kapitel: gefundene Seiten bleiben, Pfeil zeigt zum richtigen nächsten Ort.
- FPS: 7 zusätzliche Zombies – auf dem iPhone kurz die FPS-Anzeige in der Innenstadt beobachten.

## 6. Balance-Schätzung

- **Dauer:** etwa **12–20 Minuten**. Laufwege: Zuflucht → Amt ≈ 16, Amt → Auto ≈ 14, Auto → Albrecht ≈ 25, Albrecht → Zuflucht ≈ 29 Einheiten; bei 1,3 Einheiten pro Sekunde reine Laufzeit nur gut 1 Minute, dazu Umwege um Häuser, Kämpfe, Lesen und meist ein Heimweg zum Heilen dazwischen.
- **Schwierigkeit:** etwas leichter als die Apotheke (dort ~10 Infizierte an einem Fleck). Hier höchstens 4–5 an einem Ort, dafür drei Orte. Wunden 🩸 sind weiter möglich, also lohnt es sich, Medizin dabei zu haben – Kapitel 9 hat 💊 40 gegeben, das sind 8 Versorgungen.
- **Kein Bau-Ziel:** Das Kapitel kostet keine Rohstoffe. Das ist bewusst eine Erholungs- und Geschichtspause nach zwei harten Kapiteln (Horde, Apotheke). Die Gebäude produzieren währenddessen weiter.
- **Risiken:**
  - *Zu leicht/zu kurz:* Wer stark ist, rennt durch. → Gruppe am Auto ruhig auf 5 erhöhen.
  - *Festspielen:* Ein Fundort könnte in einer engen Ecke liegen. → Fundorte liegen per Test an Straßen bzw. vor Türen und sind damit erreichbar. Albrecht steht wie alle Infizierten nach etwa einer Minute wieder auf; jeder Sieg über ihn zählt, also kann man ihn nicht „verpassen“.
  - *Albrecht nicht gefunden:* Er wandert. → Er bleibt in einem kleinen Kreis (≈ 1,5) um seinen Ort, und der Pfeil zeigt auf **ihn**, nicht auf den Startpunkt.
  - *Zu viel Text am Handy:* Jede Seite hat höchstens ~70 Wörter, Intro/Outro sind im Rahmen der bisherigen Kapitel.
  - *Ziel 1 übersehen:* Der 📓-Knopf leuchtet (wie andere Knöpfe per `glow`); im eingeklappten Aufgaben-Panel leuchtet er nicht (bestehendes Verhalten) – Viktor-Tipp erklärt es.

## 7. Offene Fragen (mit Empfehlung)

1. **Viktors Geheimnis jetzt lüften?** Er war der Schichtleiter mit dem Schlüssel zu Halle 3 und ist aus Angst nicht hingegangen. *Empfehlung: ja* – es ist ein starker, menschlicher Moment und hält trotzdem offen, **was** in Halle 3 war (Kapitel 12).
2. **Wer gibt die Tipps?** Viktor (knapp, passt zur Geschichte, neu) oder Lena (vertraut). Das letzte Ziel (Funkturm) passt zu Emil, aber ein Kapitel hat nur eine Tipp-Stimme. *Empfehlung: Viktor für das ganze Kapitel*, beim Funkturm-Tipp sagt Viktor: „Emil hat die Antenne neu ausgerichtet. Stell dich vor den Funkturm.“
3. **Dr. Albrecht als Infizierter treffen – oder nur seine Leiche finden?** Als Infizierter ist es spannender und trauriger, braucht aber eine kleine Erweiterung in `zombies.js` (festes Outfit, Markierung). Als Leiche (liegender Zettel mit Funke) ist es einfacher, aber flacher. *Empfehlung: als Infizierter.*
