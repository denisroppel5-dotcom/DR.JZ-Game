# Zuflucht – Die Geschichte

Dieses Dokument ist der rote Faden fürs ganze Spiel: was passiert ist, wer die Figuren sind und wohin die Reise geht.
**Spielbar** sind bisher Kapitel 1–13 (Akt I, Akt II und die ersten drei Kapitel von Akt III). Die Texte im Spiel stehen in `src/story.js`; Änderungen an der Geschichte bitte dort und hier eintragen.

## Die Welt

- **Das Fieber:** Vor 41 Tagen brach eine Krankheit aus. Erst Husten und Fieber, dann verstummen die Kranken, sterben – und stehen wieder auf. Woher es kam, weiß anfangs niemand. Seit Kapitel 10 ist klar: Die ersten Kranken kamen alle vom Wasserwerk, dort geschah etwas in „Halle 3“. In Kapitel 12 zeigt sich: Es war kein Unfall, sondern ein „Feldversuch“ – wer dahintersteckt, ist noch offen.
- **Velden:** eine mittelgroße Stadt mit Hochhäusern, Wohnblocks und einem alten Wasserturm im Norden. Heute voller Infizierter, die durch die Straßen schlurfen.
- **Der Waldrand:** Am Rand der Stadt, wo der Wald beginnt, liegt ein altes Lagerfeuer mit Wachturm und Palisade. Hier entsteht die **Zuflucht**.
- **Der Leuchtturm Nordkap:** 200 km entfernt an der Küste. Von dort kommt in Kapitel 5 ein Funkspruch – angeblich gibt es dort ein Mittel gegen das Fieber.

## Die Figuren

| Figur | Wer | Rolle im Spiel |
|---|---|---|
| **Du** | Überlebende*r aus Velden, im Wald zusammengebrochen | Spielfigur, baut die Zuflucht auf; kämpft mit einem Baseballschläger voller Nägel |
| **Lena** | Junge Sanitäterin, hat dich gefunden | Erklärt das Spiel (Tutorial), kümmert sich um Verletzte und Medizin |
| **Kurt** | Alter Förster, mürrisch, kennt jeden Baum | Holz, Nahrung, Verteidigung; sieht Gefahren früh |
| **Emil** | Elektriker, kommt in Kapitel 3 verletzt zur Zuflucht | Technik: Funkturm, Strom, später Fahrzeuge |
| **Familie Petrov** | Olga, ihr Vater Viktor (Ingenieur im Wasserwerk) und ihre Tochter Sascha; haben sechs Wochen auf dem Wasserturm ausgeharrt | Werden in Kapitel 6 gerettet; Viktor weiß mehr über das Fieber, als er sagt – in Kapitel 10 gesteht er, dass er Schichtleiter war und den Schlüssel zu Halle 3 hatte; in Kapitel 11 legt er ihn auf den Tisch und will mit ins Wasserwerk; in Kapitel 12 schließt er Halle 3 auf |
| **Dr. H. Albrecht** | Arzt am Gesundheitsamt Velden, hat die ersten Fälle aufgeschrieben | Sein Notizbuch (Kapitel 9/10) erzählt die Vorgeschichte; er selbst wandert in Kapitel 10 als Infizierter im weißen Kittel umher |
| **Mara** | Stimme aus dem Funkgerät, Leuchtturm Nordkap | Ziel der Reise, Auftraggeberin in Akt III |
| **Die Infizierten** | Ehemalige Bewohner von Velden: Bauarbeiter, Polizisten, Ärztinnen, Köche … | Gegner; werden nachts mehr und ziehen in Horden umher |

## Akt I – Die Zuflucht (spielbar)

Ziel: aus einem Lagerfeuer eine funktionierende Zuflucht machen und ein Lebenszeichen der Außenwelt finden.

| Kapitel | Titel | Ziele | Belohnung | Was passiert |
|---|---|---|---|---|
| 1 | Die erste Nacht *(Tutorial)* | Laufen, 30 Holz fällen, 10 Stein schlagen, Bau-Menü öffnen, Holzfällerhütte wählen und bauen, Brunnen bauen, vor ein Gebäude stellen | 🪵 60, 🪨 40, 🔩 40 | Lena findet dich am Waldrand. Es ist nichts da – sie zeigt dir, wie man draußen Holz und Stein sammelt und dann baut. |
| 2 | Wurzeln schlagen | 20 Nahrung (Beeren) pflücken, Gemüsegarten, Schrottplatz, Hauptquartier Stufe 2, 3 Infizierte besiegen | 🥫 80, 💧 80, 🔩 100 | Die Dosen gehen aus – eigenes Essen muss her. Nachts hört Kurt Stimmen im Wald. |
| 3 | Stimmen im Wald | Steinbruch, Unterkunft, Krankenstation, Holzfällerhütte Stufe 2 | 💊 20, 🪵 150 | Drei Fremde kommen zur Zuflucht, darunter Emil. Er berichtet: Die Zombies ziehen in Gruppen umher. |
| 4 | Augen in der Dunkelheit | Wachturm, Werkstatt, Hauptquartier Stufe 3 | 🔩 200, 🪵 100 | Spuren am Zaun. Vom Wachturm sieht man ein SOS-Licht auf dem Wasserturm. |
| 5 | Das Signal | Funkturm, Brunnen Stufe 2, 300 Schrott lagern | 🔩 150, 💊 20 | Mara meldet sich vom Leuchtturm Nordkap: Es gibt einen Weg, das Fieber aufzuhalten. Dann bricht die Verbindung ab. |

## Akt II – Velden (spielbar)

Ziel: die Stadt erkunden, Überlebende retten, die erste große Horde überstehen. Braucht neue Spielteile: **Erkundungen**, **mehr Waffen und Gegnerarten** (der Nahkampf mit dem Nagelschläger ist schon spielbar), **Überlebende als Arbeiter**, **Tag und Nacht**.

| Kapitel | Titel | Idee | Neue Spielteile |
|---|---|---|---|
| 6 ✅ | Der Wasserturm *(spielbar)* | Wer hat das SOS gefunkt? Expedition zum Wasserturm im Norden der Stadt. Ziele: 3 Kisten durchsuchen, den Turm erreichen, die Infizierten dort vertreiben, die Familie Petrov zur Zuflucht bringen. Belohnung: 🔩 150, 🥫 100, 💊 15. | Kisten durchsuchen, Pfeil zum Ziel, Begleiter folgen dir (erste Waffe aus der Werkstatt kommt später) |
| 7 ✅ | Mehr Mäuler *(spielbar)* | Mit den Petrovs sind es neun Leute. Jeder braucht Essen, Wasser, ein Bett. Ziele: Betten für alle neun, 4 Arbeiter einteilen, genug Essen und Wasser für alle. Belohnung: 🪵 150, 🪨 100, 🥫 100. Am Ende ist Kurt unruhig: „Es sind zu viele geworden. Und sie kommen näher.“ | Überlebende als Arbeiter (+25 % pro Arbeiter, höchstens 2 pro Gebäude), Betten, Verbrauch von Nahrung/Wasser, Hunger stoppt die Arbeit |
| 8 ✅ | Die lange Nacht *(spielbar)* | Kurts Warnung wird wahr: Eine Horde zieht aus der Stadt auf die Zuflucht zu. Ziele: zweiten Wachturm bauen, die Nacht beginnen lassen, 3 Wellen überstehen. Bricht die Palisade, wird geplündert und die Nacht wiederholt. Belohnung: 🔩 150, 💊 20, 🪵 150. Am Ende reicht die Medizin nicht – Viktor kennt eine Apotheke mitten in der Stadt. | Nacht (dunkles Licht), Horde in Wellen, Palisade mit Lebenspunkten, Wachtürme schießen |
| 9 ✅ | Die Apotheke *(spielbar)* | Lenas Medizin wird knapp. Viktor kennt eine Apotheke am Marktplatz – mitten im dichtesten Zombie-Gebiet. Ziele: Krankenstation auf Stufe 2, die Apotheke finden (grünes Leuchtkreuz), den Apothekenschrank plündern, die Medizin heimbringen, sich in der Krankenstation versorgen lassen. Belohnung: 💊 40, 🔩 120, 🥫 80. Am Ende findet Viktor das Notizbuch von Dr. Albrecht. | Wunden: Bisse draußen reißen manchmal eine Wunde 🩸 (−20 höchstes Leben, max. 3), Krankenstation versorgt sie für 5 💊 |
| 10 ✅ | Notizen eines Arztes *(spielbar)* | Aus Dr. Albrechts Notizbuch sind Seiten herausgerissen. Ziele: das Notizbuch lesen, die Seiten im Gesundheitsamt und in Albrechts Auto finden, Dr. Albrecht (infiziert, im weißen Kittel) im Norden finden, die Seiten zu Viktor bringen, vor dem Funkturm Mara anfunken. Die Notizen: Alle ersten Kranken kamen vom Wasserwerk, das Werk wurde abgeriegelt, in „Halle 3“ geschah vier Tage vorher etwas. Am Ende gesteht Viktor: Er war der Schichtleiter mit dem Schlüssel zu Halle 3 und ist aus Angst nicht hingegangen. Mara meldet sich wieder: „Bringt die Notizen.“ Belohnung: 🔩 250, 🪨 150, 💊 15. | Notizseiten finden und im Notizbuch 📓 lesen, besonderer Infizierter (Dr. Albrecht); öffnet Akt III |

## Akt III – Das Leuchtfeuer (Kapitel 11–13 spielbar)

Ziel: Kontakt zum Leuchtturm aufnehmen, einen Konvoi bauen und entscheiden, wie es weitergeht.

| Nr. | Titel | Handlung | Neue Mechanik |
|---|---|---|---|
| 11 ✅ | Der Bus *(spielbar)* | Zu Fuß schafft niemand die 200 Kilometer zur Küste – Emil will den alten Schulbus der Grundschule Velden reparieren. Ziele: Werkstatt auf Stufe 3, Emil zum Schulhof bringen, drei Abschnitte reparieren (Räder und Bremsen 🔩 60 · Motor 🔩 110 + 💧 40 · Batterie und Licht 🔩 90), während Wellen von Infizierten den Bus angreifen, dann mit dem Bus heimfahren. Am Ende fragt Mara nach Halle 3 – und Viktor legt seinen Schlüssel „H3“ auf den Tisch: „Morgen gehen wir ins Wasserwerk.“ Belohnung: 🪵 150, 🥫 100, 💊 30. | Begleiter beschützen: Emil schraubt, solange kein Infizierter am Bus ist; Treffer am Bus kosten Zeit; Fahrt im Bus (überfährt Infizierte) |
| 12 ✅ | Das Wasserwerk *(spielbar)* | Viktor geht mit zum Wasserwerk im Norden. Lena baut Atemfilter (Krankenstation Stufe 3), am Tor steht der infizierte Werkschutz, über dem Hof vor Halle 3 hängt Giftnebel. Schichtbuch aus dem Leitstand holen (Tag −4: Fremde in Schutzanzügen, Linie 3 zur Siedlung am Werk von Hand umgestellt), Hauptschieber zudrehen, mit Viktor Halle 3 aufschließen: vierzehn fremde Fässer, „Feldversuch Velden – Phase 1“, eine Ampulle. Das Fieber war kein Unfall – wer dahintersteckt, bleibt offen. Mara wird still, als sie „Feldversuch“ hört. Belohnung: 🥫 100, 💧 50, 🔩 200, 💊 30. | Giftnebel mit begrenzter Luft (Atemfilter, Wechsel, Ersticken), Begleiter wartet an der Schleuse, Schieber gegen Störung halten |
| 13 ✅ | Die Brücke an der B7 *(spielbar)* | Kurt kennt den Weg zur Küste: die B7 nach Osten über den Fluss. Die Brücke ist in der Mitte weggebrochen, auf der Zufahrt steht eine riesige Masse Infizierter. Emil baut Lärmköder (Funkturm Stufe 2, 🔩 120) und zündet sie per Funk: drei Sirenen ziehen die Masse von der Fahrbahn. Die tauben Straßenwärter am Brückenkopf muss man selbst erledigen. Im Sperrposten liegt ein Dienstbuch: Die Anweisungen kamen über „Kanal 7“ – niemand aus Velden durfte hinaus, auch keine Gesunden. Emil: „Auf Kanal 7 funkt Mara.“ Kurt winkt ab, Lena wird misstrauisch. Das Loch in der Brücke ist vier Meter breit – mit Stahlträgern und der Seilwinde kommt der Bus hinüber. Wer im Wasserwerk die Pistole fand, bekommt von Emil sechs Patronen. Belohnung: 🥫 150, 💧 100, 🔩 150. | Masse, die man nicht bekämpfen kann (drückt zurück), Lärmköder mit Fernzündung locken Gruppen weg, taube Gegner |

- **Kapitel 14 – Bleiben oder gehen:** Die große Entscheidung:
  - **Gehen:** Mit dem Konvoi zum Leuchtturm. Ende: Ankunft am Meer, Maras Leute – und die Frage, ob ihr Mittel wirklich wirkt.
  - **Bleiben:** Die Zuflucht wird eine neue Stadt. Ende: Velden wird Stück für Stück zurückerobert.
- Nach dem Ende geht das Spiel als **freies Bauen** weiter (Endlos-Modus mit immer größeren Horden).

## Ideen für später

- Weitere Tagebuch-Seiten und Notizen in der Stadt (das Notizbuch 📓 aus Kapitel 10 ließe sich erweitern).
- Besondere Infizierte: der „Feuerwehrmann“ (sehr stark), die „Läuferin“ (schnell).
- Nebenaufträge per Funkturm: andere Gruppen bitten um Hilfe oder bieten Tausch an.
- Jahreszeiten: Im Winter wächst im Garten nichts.
