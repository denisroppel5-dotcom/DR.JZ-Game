// Kapitel 10: Dr. Albrechts Notizbuch. Die Seiten (Text) und wo die herausgerissenen Seiten in der Stadt liegen.
// Reine Logik ohne Three.js/Browser → mit `node --test` prüfbar. Anzeige: notebook.js, Fundorte: explore.js.
import { pharmacySite } from './loot.js';

// where = Fundort ('buch' = von Anfang an im Buch). Gefunden = Story-Ereignis mit der Kennung der Seite.
export const NOTES = [
  { id: 'seite1', where: 'buch', title: 'Tag 1 – Tag 3', text: [
    '<i>Tag 1.</i> Zwölf Fiebernde in der Notaufnahme. Alle aus der Siedlung am Wasserwerk. Husten, hohes Fieber, sie sprechen kaum.',
    '<i>Tag 3.</i> Vierzig Fälle. Ich habe Wasserproben aus drei Häusern genommen. Das Labor sagt: „sauber“. Ich glaube es nicht.',
  ] },
  { id: 'seite2', where: 'amt', title: 'Tag 5', text: [
    '<i>Tag 5.</i> Ich habe dem Bürgermeister geraten, das Leitungswasser abkochen zu lassen. Abgelehnt – „keine Panik machen“.',
    'Das Wasserwerk lässt niemanden mehr herein. Am Tor stehen Männer, die ich nicht kenne. Ich nehme meine Akten mit. Hier liest sie sowieso keiner mehr.',
  ] },
  { id: 'seite3', where: 'auto', title: 'Tag 8', text: [
    '<i>Tag 8.</i> Die ersten Toten sind wieder aufgestanden. Ich habe es selbst gesehen – und kann es trotzdem kaum aufschreiben.',
    'Ein Schichtleiter aus dem Werk hat mich angerufen. In <b>Halle 3</b> sei etwas passiert, vier Tage bevor die ersten krank wurden. Er hat mir einen Schlüssel versprochen. Sein Name: <b>V. Petrov</b>.',
  ] },
  { id: 'seite4', where: 'albrecht', title: 'Tag 11', text: [
    '<i>Tag 11.</i> Ich habe Proben in die Kühlung der Apotheke am Marktplatz gelegt. Wer immer das findet: Bringt sie zu jemandem, der damit etwas anfangen kann.',
    'Ich gehe jetzt zum Werk. Ich muss sehen, was in Halle 3 ist. Petrov ist nicht gekommen.',
    '<em>Darunter, zittrig:</em> Gebissen. Linker Arm. Ich habe noch ein paar Stunden.',
  ] },
];

// Kapitel 12: Schichtbuch aus dem Leitstand des Wasserwerks (eigener Teil im Notizbuch, nach dem Ereignis 'werkbuch')
export const SHIFT = [
  { id: 'schicht1', title: 'Tag −4', text: [
    '<i>02:10.</i> Werkschutz fährt einen Lkw in Halle 3. Fremde in Schutzanzügen. Leitstand soll geräumt werden – Anweisung der Werksleitung.',
    '<i>05:40.</i> Dosierung <b>Linie 3</b> (Siedlung am Werk) von Hand umgestellt. Nicht von uns. Schichtleiter Petrov verständigt.',
  ] },
  { id: 'schicht2', title: 'Tag −1', text: [
    'Drei Kollegen mit Fieber. Halle 3 versiegelt. Werkschutz sagt: „Übung.“ Keiner glaubt das.',
  ] },
];
export const shiftFound = (seen = []) => seen.includes('werkbuch');

// Kapitel 13: Dienstbuch aus dem Sperrposten an der B7-Brücke (nach dem Ereignis 'posten')
export const DUTY = [
  { id: 'dienst1', title: 'Tag −3 bis Tag −1', text: [
    'Kontrollpunkt B7, Brücke Ost.',
    '<i>Tag −3.</i> Brücke für den Zivilverkehr gesperrt. Anweisung über Funk, <b>Kanal 7</b>. Keine Begründung.',
    '<i>Tag −1.</i> Neue Anweisung: Niemand aus Velden passiert. Auch keine Gesunden. Wir sollen nicht fragen.',
  ] },
  { id: 'dienst2', title: 'Tag 2 bis Tag 11', text: [
    '<i>Tag 2.</i> Brückenfeld 3 auf Anweisung gesprengt. Drüben am anderen Ufer haben Leute applaudiert.',
    '<i>Tag 5.</i> Kanal 7 sagt, wir werden abgeholt.',
    '<i>Tag 9.</i> Kanal 7 antwortet nicht mehr.',
    '<i>Tag 11.</i> Sie stehen jetzt an der Schranke. Ich mache das Funkgerät aus, damit sie es nicht hören.',
  ] },
];
export const dutyFound = (seen = []) => seen.includes('posten');
// Weitere Bücher im Notizbuch: Name, Seiten, ab wann lesbar
export const BOOKS = [
  { name: 'Schichtbuch Halle 3', pages: SHIFT, found: shiftFound },
  { name: 'Dienstbuch Sperrposten B7', pages: DUTY, found: dutyFound },
];

// Welche Seiten man lesen kann: Seite 1 liegt im Buch, die anderen erst nach dem Fund
export const foundNotes = (seen = []) => NOTES.filter(n => n.where === 'buch' || seen.includes(n.id));

// Nächste Kachel, die `ok` erfüllt, zum Punkt at
const nearest = (cells, at, ok) => cells.filter(ok).reduce((a, c) => (!a || Math.hypot(c.x - at[0], c.z - at[1]) < Math.hypot(a.x - at[0], a.z - at[1]) ? c : a), null);

// Fundorte (gleiche Karte → gleiche Orte):
//   amt      = Platz vor der Tür eines Hauses an einer Straße (wie die Apotheke), Seite liegt neben der Tür
//   auto     = ein Autowrack im Westen (main.js stellt an jedes Wrack ein Auto), Seite liegt daneben
//   albrecht = Straße im Norden, auf dem Weg zum Wasserwerk: hier wandert Dr. Albrecht herum
export function noteSites(cells, { amt = [-8, -10], auto = [-26, -8], albrecht = [-8, -28] } = {}) {
  const a = pharmacySite(cells, amt);
  const [dx, dz] = a.dir;
  const car = nearest(cells, auto, c => c.wreck && c.model?.startsWith('road'));
  const street = nearest(cells, albrecht, c => c.model?.startsWith('road') && !c.wreck);
  return {
    amt: { ...a, x: +(a.door[0] + dz * 0.3).toFixed(2), z: +(a.door[1] - dx * 0.3).toFixed(2), house: [a.x, a.z] },
    auto: { x: car.x, z: car.z },
    albrecht: { x: street.x, z: street.z },
  };
}
