// Story und Tutorial: Die Geschichte ist in Kapitel geteilt. Jedes Kapitel hat eine Erzählung am Anfang,
// Ziele (bauen, ausbauen …), eine Belohnung und eine Erzählung am Ende. Kapitel 1 ist das Tutorial:
// Lena führt Schritt für Schritt durch die ersten Handgriffe.
// Reine Logik ohne Three.js/Browser → mit `node --test` prüfbar. Die Anzeige steckt in storyui.js.
import { TYPES, capacity, hqLevel, beds, assigned, rates, hungry } from './base.js';

// Ziel-Arten:
//   { event: 'moved' }                 etwas ist passiert (gelaufen, Menü geöffnet, Gebäude gewählt …)
//   { start: 'holz' }                  Bau begonnen (auch wenn noch nicht fertig)
//   { build: 'holz', level: 1, n: 1 }  so viele fertige Gebäude dieser Art mit mindestens dieser Stufe
//   { hq: 2 }                          Hauptquartier mindestens auf dieser Stufe
//   { has: 'holz', n: 500 }            so viel von einem Rohstoff im Lager
//   { kills: 3 }                       so viele Infizierte besiegt (seit Beginn des Kapitels)
//   { loots: 3 }                       so viele Kisten durchsucht (seit Beginn des Kapitels)
//   { beds: 9 }                        so viele Betten (Lagerfeuer + Unterkünfte)
//   { workers: 4 }                     so viele Überlebende arbeiten in Gebäuden
//   { fed: true }                      es wächst mindestens so viel Nahrung und Wasser nach, wie gegessen wird
//   to: 'turm' | 'camp' | 'apotheke' | 'amt' | 'auto' | 'albrecht' | 'funk' | 'schule'   (zusätzlich) Pfeil am Boden zeigt dorthin, solange das Ziel offen ist
export const CHAPTERS = [
  {
    id: 'nacht', title: 'Die erste Nacht', tutorial: true, who: 'Lena',
    intro: [
      'Einundvierzig Tage ist es her, dass das Fieber kam. Erst husteten die Leute, dann hörten sie auf zu sprechen – und dann standen sie wieder auf.',
      'Velden, deine Stadt, ist verloren. Du bist allein in den Wald geflohen und irgendwann zusammengebrochen.',
      'Als du aufwachst, knistert ein Lagerfeuer. Eine junge Frau mit Sanitäterjacke beugt sich über dich: „Ich bin Lena. Kurt und ich haben dich gefunden. Hier am Waldrand ist es sicher – noch. Hilf uns, eine Zuflucht daraus zu machen.“',
      'Viel ist nicht da: kein Holz, keine Steine, kaum etwas zu essen. Alles, was wir brauchen, müssen wir uns erst draußen holen.',
      'Neben dir liegt dein Baseballschläger. Irgendwann auf der Flucht hast du Nägel hineingeschlagen. Er hat dir schon einmal das Leben gerettet. Kommt dir ein Infizierter zu nahe, schlägst du ganz von selbst zu.',
    ],
    goals: [
      { event: 'moved', text: 'Sieh dich im Lager um', tip: 'Zieh mit einem Finger über den Bildschirm, um zu laufen. Am PC: WASD oder Pfeiltasten.' },
      { has: 'holz', n: 30, text: 'Fälle Bäume vor dem Tor', tip: 'Wir haben nicht einmal Holz für ein Feuer. Geh durchs Tor nach draußen: Bäume mit einem hellen Kreis am Boden kannst du fällen. Stell dich daneben und bleib stehen – du hackst von selbst.' },
      { has: 'stein', n: 10, text: 'Schlag Stein von einem Felsen', tip: 'Für Fundamente brauchen wir Stein. Die großen grauen Felsen vor dem Tor kannst du genauso abschlagen: daneben stehen bleiben.' },
      { event: 'menu', text: 'Öffne das Bau-Menü', tip: 'Jetzt reicht es für eine Hütte. Tippe unten rechts auf 🔨 Bauen.', glow: '.bbtn' },
      { event: 'pick:holz', text: 'Wähle die Holzfällerhütte', tip: 'Die Holzfällerhütte 🪓 bringt jede Minute Holz aus dem Wald. Wähle sie aus.', glow: '.card[data-type="holz"]' },
      { start: 'holz', text: 'Stelle die Hütte auf', tip: 'Die Vorschau steht vor dir. Ist sie grün, tippe auf ✓ Hier bauen. Ist sie rot, lauf ein Stück zur Seite.', glow: '.place .ok' },
      { build: 'holz', text: 'Warte, bis die Hütte steht', tip: 'Der Bautrupp arbeitet. Über der Baustelle siehst du, wie lange es noch dauert. Sieh dich ruhig solange um.' },
      { start: 'brunnen', text: 'Baue einen Brunnen', tip: 'Gut gemacht! Ohne Wasser halten wir keine Woche durch. Baue einen Brunnen 🪣 – genauso wie die Hütte. Er kostet 30 Holz und 20 Stein: Sammle draußen noch etwas, falls es nicht reicht.', glow: '.bbtn' },
      { build: 'brunnen', text: 'Warte, bis der Brunnen fertig ist', tip: 'Wir haben zwei Bautrupps: Du könntest schon etwas anderes bauen, während der Brunnen entsteht.' },
      { event: 'near', text: 'Stell dich vor ein fertiges Gebäude', tip: 'Stell dich direkt vor die Hütte oder den Brunnen. Dann siehst du, was es liefert, und kannst es später ausbauen.' },
    ],
    reward: { holz: 60, stein: 40, schrott: 40 },
    outro: [
      'Die Nacht bricht herein. Rauch steigt von der neuen Hütte auf, das Wasser im Brunnen ist klar.',
      'Kurt, der alte Förster, nickt dir zu: „Für einen Stadtmenschen gar nicht schlecht. Aber eine Hütte macht noch keine Zuflucht.“',
    ],
  },
  {
    id: 'wurzeln', title: 'Wurzeln schlagen', who: 'Kurt',
    intro: [
      'Kurt zeigt auf die leeren Dosen am Feuer. „Das war die letzte. Bis etwas wächst, sammeln wir, was der Wald hergibt – und dann bauen wir selbst etwas an.“',
      'Lena ergänzt: „Und aus den Autowracks an der Straße holen wir Schrott. Damit können wir das Hauptquartier verstärken – je stärker es ist, desto mehr können wir bauen und lagern.“',
    ],
    goals: [
      { has: 'nahrung', n: 20, text: 'Pflücke Beeren für alle', tip: 'An den Sträuchern mit roten Beeren vor dem Tor gibt es etwas zu essen. Stell dich daneben und bleib kurz stehen.' },
      { build: 'garten', text: 'Baue einen Gemüsegarten 🥕', tip: 'Beeren reichen nicht für lange. Ein Garten liefert jede Minute Nahrung – er braucht aber Wasser aus dem Brunnen.' },
      { build: 'schrott', text: 'Baue einen Schrottplatz 🔧' },
      { hq: 2, text: 'Baue das Hauptquartier auf Stufe 2 aus', tip: 'Stell dich vor das Hauptquartier 🏚️ und tippe auf ⬆ Stufe 2.' },
      { kills: 3, text: 'Besiege 3 Infizierte vor der Zuflucht', tip: 'Geh durchs Tor nach draußen. Kommt ein Zombie in den Kreis um dich, schlägst du von selbst zu. Halte Abstand, wenn es mehrere sind – in der Zuflucht heilst du schnell.' },
    ],
    reward: { nahrung: 80, wasser: 80, schrott: 100 },
    outro: [
      'Die Infizierten vor dem Tor sind still. Kurt wischt seinen Spaten ab: „Du kannst kämpfen. Gut. Das wirst du brauchen.“',
      'Die ersten Tomaten werden rot. Zum ersten Mal seit Wochen gibt es warmes Essen, das nicht aus einer Dose kommt.',
      'In der Nacht hört Kurt Stimmen zwischen den Bäumen – keine Zombies. Menschen.',
    ],
  },
  {
    id: 'stimmen', title: 'Stimmen im Wald', who: 'Lena', joins: 3,
    intro: [
      'Am Morgen stehen drei Fremde am Tor: eine Mutter mit Sohn und ein Mann mit verbundenem Arm. Sie haben euer Feuer gesehen.',
      'Lena: „Wir können sie nicht wegschicken. Aber wir brauchen Betten – und der Arm muss versorgt werden, sonst entzündet er sich.“',
    ],
    goals: [
      { build: 'steinbruch', text: 'Baue einen Steinbruch ⛏️', tip: 'Für die Fremden brauchen wir viel Stein. Ein Steinbruch schlägt jede Minute Stein – dann musst du nicht mehr alles selbst hacken.' },
      { build: 'unterkunft', text: 'Baue eine Unterkunft 🛏️' },
      { build: 'sanitaet', text: 'Baue eine Krankenstation ⛑️' },
      { build: 'holz', level: 2, text: 'Baue eine Holzfällerhütte auf Stufe 2 aus' },
    ],
    reward: { medizin: 20, holz: 150 },
    outro: [
      'Der Arm heilt. Der Mann heißt Emil und war Elektriker – „bevor die Welt kaputtging“, sagt er.',
      'Er hat etwas gesehen, als er durch die Stadt kam: Die Zombies werden mehr. Sie ziehen in Gruppen umher, und nachts kommen sie dem Waldrand immer näher.',
    ],
  },
  {
    id: 'augen', title: 'Augen in der Dunkelheit', who: 'Kurt',
    intro: [
      'Kurt hat Spuren am Zaun gefunden. „Sie testen uns. Wenn eine ganze Horde kommt, hält die Palisade nicht.“',
      'Wir brauchen Wachen, die früh genug sehen, was aus der Stadt kommt – und eine Werkstatt, in der wir Werkzeug und Waffen bauen können.',
    ],
    goals: [
      { build: 'wachturm', text: 'Baue einen Wachturm 🗼' },
      { build: 'werkstatt', text: 'Baue eine Werkstatt 🛠️' },
      { hq: 3, text: 'Baue das Hauptquartier auf Stufe 3 aus' },
    ],
    reward: { schrott: 200, holz: 100 },
    outro: [
      'Vom Wachturm aus sieht man weit über die Dächer von Velden. Auf dem alten Wasserturm im Norden blinkt nachts ein Licht. Immer dreimal kurz, dreimal lang, dreimal kurz.',
      'Emil wird blass: „Das ist SOS. Da draußen lebt noch jemand – und sie haben Strom.“',
    ],
  },
  {
    id: 'signal', title: 'Das Signal', who: 'Emil',
    intro: [
      'Emil hat einen Plan: „Gebt mir genug Schrott, und ich baue einen Funkturm. Wenn die da draußen Strom haben, haben sie vielleicht auch ein Funkgerät.“',
    ],
    goals: [
      { build: 'funkturm', text: 'Baue den Funkturm 📡' },
      { build: 'brunnen', level: 2, text: 'Baue den Brunnen auf Stufe 2 aus' },
      { has: 'schrott', n: 300, text: 'Lagere 300 Schrott für Ersatzteile' },
    ],
    reward: { schrott: 150, medizin: 20 },
    outro: [
      'Drei Nächte lang nur Rauschen. Dann, kurz nach Mitternacht, eine Stimme: „…hier spricht Mara, Leuchtturm Nordkap. Wir sind vierzig Leute. Wir haben einen Weg gefunden, das Fieber aufzuhalten. Wer das hört: Kommt zur Küste. Die Brücke an der B7 ist noch –“ Dann bricht die Verbindung ab.',
      'Alle sehen dich an. Die Küste ist zweihundert Kilometer entfernt, quer durch die Stadt.',
      'Und noch etwas: Das Licht auf dem Wasserturm blinkt immer noch. Wer auch immer dort oben ist – er wartet seit Wochen.',
    ],
  },
  {
    id: 'wasserturm', title: 'Der Wasserturm', who: 'Emil', joins: 3,
    intro: [
      'Emil breitet eine zerknitterte Stadtkarte auf dem Tisch aus. „Der Wasserturm steht im Norden von Velden. Wer dort SOS funkt, hat Strom – und vielleicht Vorräte.“',
      'Kurt brummt: „Der Weg führt mitten durch die Stadt. In den Gassen und neben den Autowracks liegen noch Kisten. Nimm mit, was du tragen kannst.“',
      'Lena drückt dir eine Taschenlampe in die Hand: „Der Pfeil am Boden zeigt dir den Weg. Und komm zurück, hörst du?“',
    ],
    goals: [
      { loots: 3, text: 'Durchsuche 3 Kisten', tip: 'Kisten mit einem leuchtenden Funken darüber sind noch voll. Stell dich daneben und warte kurz – aber nicht, wenn ein Zombie in der Nähe ist.' },
      { event: 'turm', to: 'turm', text: 'Erreiche den Wasserturm im Norden', tip: 'Folge dem Pfeil am Boden. Der Turm ist hoch, du siehst sein blinkendes Licht schon von Weitem.' },
      { event: 'befreit', to: 'turm', text: 'Vertreibe die Infizierten am Turm', tip: 'Um den Turm drängen sich Infizierte. Lock sie einzeln weg und kämpf nicht gegen alle auf einmal.' },
      { event: 'heim', to: 'camp', text: 'Bring die Familie Petrov in die Zuflucht', tip: 'Die Petrovs folgen dir. Geh langsam, damit sie mitkommen – der Pfeil zeigt zurück zur Zuflucht.' },
    ],
    reward: { schrott: 150, nahrung: 100, medizin: 15 },
    outro: [
      'Olga Petrov weint, als sie das Lagerfeuer sieht. Seit sechs Wochen hat sie mit ihrem Vater Viktor und ihrer Tochter Sascha auf dem Wasserturm ausgeharrt – mit einer Autobatterie, einer Taschenlampe und Regenwasser.',
      'Viktor war Ingenieur im Wasserwerk von Velden. Als Lena fragt, wie das Fieber anfing, wird er still. „Darüber reden wir später“, sagt er nur.',
      'Mit den Petrovs seid ihr jetzt neun. Jeder braucht Essen, Wasser und ein Bett …',
    ],
  },
  {
    id: 'maeuler', title: 'Mehr Mäuler', who: 'Lena',
    intro: [
      'Neun Menschen leben jetzt in der Zuflucht. Abends am Feuer rechnet Lena nach und wird blass: „Jeder von uns isst und trinkt, jeden Tag. Wenn nicht mehr nachwächst, sind unsere Vorräte bald weg.“',
      'Kurt zuckt mit den Schultern: „Dafür haben wir jetzt mehr Hände. Wer ein Bett hat, kann arbeiten. Schick die Leute in die Hütten und Gärten, dann geht alles schneller.“',
      'Oben bei 🥫 und 💧 siehst du ab jetzt, wie viel pro Minute übrig bleibt – oder fehlt.',
    ],
    goals: [
      { beds: 9, text: 'Betten für alle neun', tip: 'Am Lagerfeuer schlafen 3, jede Unterkunft hat pro Stufe 3 Betten. Baue eine zweite Unterkunft oder verbessere die erste.' },
      { workers: 4, text: 'Teile 4 Arbeiter ein', tip: 'Stell dich vor eine Holzfällerhütte, einen Garten oder den Brunnen und tippe auf ＋. Jeder Arbeiter macht das Gebäude ein Viertel schneller, höchstens 2 pro Gebäude.' },
      { fed: true, text: 'Genug Essen und Wasser für alle', tip: 'Steht neben 🥫 oder 💧 eine rote Zahl, verbraucht ihr mehr, als nachkommt. Baue Gärten, schick Arbeiter hinein oder verbessere den Brunnen. Sind die Vorräte leer, arbeitet niemand mehr.' },
    ],
    reward: { holz: 150, stein: 100, nahrung: 100 },
    outro: [
      'Zum ersten Mal seit dem Fieber gibt es genug für alle. Sascha hilft Kurt im Garten, Viktor und Emil reparieren die Pumpe am Brunnen. Abends wird am Feuer sogar gelacht.',
      'Nur Kurt ist unruhig. Jede Nacht steht er auf dem Wachturm und starrt Richtung Stadt. „Es sind zu viele geworden“, sagt er leise. „Und sie kommen näher.“',
    ],
  },
  {
    id: 'horde', title: 'Die lange Nacht', who: 'Kurt',
    intro: [
      'Kurt kommt vom Wachturm herunter, das Fernglas noch in der Hand. „Am Stadtrand sammeln sie sich. Dutzende. Das Licht und der Rauch locken sie an.“',
      '„Heute Nacht kommen sie“, sagt er. „Nicht einzeln wie im Wald – als Horde, eine Welle nach der anderen. Sie werden auf die Palisade einschlagen, bis sie bricht.“',
      'Wachtürme schießen auf alles, was in ihre Nähe kommt – je höher die Stufe, desto härter. Bau sie dorthin, wo die Infizierten herkommen: zum Tor, Richtung Stadt.',
    ],
    goals: [
      { build: 'wachturm', n: 2, text: 'Baue einen zweiten Wachturm 🗼', tip: 'Ein Turm allein hält keine Horde auf. Bau einen zweiten nah an der Palisade beim Tor – die Infizierten kommen aus der Stadt.' },
      { event: 'dusk', text: 'Bereit? Lass die Nacht kommen', glow: '.nightbtn', tip: 'Wenn du so weit bist, tippe unten auf „🌙 Nacht beginnen“. Lass die Palisade nicht brechen – sonst plündern sie unsere Vorräte.' },
      { event: 'horde', text: 'Überstehe die Horde (3 Wellen)', tip: 'Stell dich an die Palisade, am besten ans Tor, und kämpf mit. Die Wachtürme helfen dir. Oben siehst du, wie viel die Palisade noch aushält.' },
    ],
    reward: { schrott: 150, medizin: 20, holz: 150 },
    outro: [
      'Als der Himmel im Osten grau wird, liegt Stille über dem Wald. Die Palisade ist zerkratzt und eingedellt, aber sie steht. Alle neun haben überlebt.',
      'Lena verbindet Saschas Arm – ein Kratzer, zum Glück kein Biss. Dann zählt sie die Medizin und runzelt die Stirn. „Das reicht nicht lange. Wenn noch jemand verletzt wird …“',
      'Viktor zeigt auf die Karte. „In der Innenstadt gibt es eine Apotheke. Mitten im dichtesten Gebiet.“',
    ],
  },
  {
    id: 'apotheke', title: 'Die Apotheke', who: 'Lena',
    intro: [
      'Lena stellt die letzten Fläschchen auf den Tisch. „Verbände, ein bisschen Jod, zwei Schachteln Schmerzmittel. Das ist alles.“',
      'Viktor tippt auf die Karte: „Die Apotheke am Marktplatz. Mitten in der Innenstadt, wo die Hochhäuser stehen. Dort ist es voll von ihnen – aber niemand hat sie je geplündert.“',
      'Lena sieht dich ernst an: „Da drin wirst du gebissen, ganz sicher. Ein Biss reißt manchmal eine Wunde 🩸, die nicht von selbst heilt – dann hältst du weniger aus. Komm zurück, und ich flicke dich in der Krankenstation zusammen. Dafür brauche ich Medizin.“',
    ],
    goals: [
      { build: 'sanitaet', level: 2, text: 'Baue die Krankenstation auf Stufe 2 aus', tip: 'Stell dich vor die Krankenstation ⛑️ und tippe auf ⬆. Auf Stufe 2 stellt sie mehr Medizin her – die wirst du brauchen.' },
      { event: 'apotheke', to: 'apotheke', text: 'Finde die Apotheke in der Innenstadt', tip: 'Folge dem Pfeil – das grüne Kreuz der Apotheke leuchtet schon von Weitem. Lock die Infizierten einzeln weg, statt in die Menge zu laufen. Wirst du schwach: zurück in die Zuflucht.' },
      { event: 'medizin', to: 'apotheke', text: 'Plündere den Apothekenschrank', tip: 'Der Schrank steht neben der Tür. Durchsuchen geht nur, wenn kein Infizierter in der Nähe ist – räum erst die Straße frei.' },
      { event: 'zurueck', to: 'camp', text: 'Bring die Medizin in die Zuflucht', tip: 'Der Pfeil zeigt den Heimweg. Lauf lieber um Gruppen herum.' },
      { event: 'versorgt', text: 'Lass dich in der Krankenstation versorgen', tip: 'Stell dich vor die Krankenstation ⛑️. Lena versorgt jede Wunde 🩸 für 5 💊. Ohne Wunden schaut sie nur kurz nach dir.' },
    ],
    reward: { medizin: 40, schrott: 120, nahrung: 80 },
    outro: [
      'Lena näht, du beißt die Zähne zusammen. „Hält“, sagt sie zufrieden. Zum ersten Mal ist der Medizinschrank der Zuflucht voll.',
      'Beim Auspacken fällt Viktor ein abgegriffenes Notizbuch zwischen den Schachteln auf. Auf dem Umschlag steht: „Dr. H. Albrecht – Gesundheitsamt Velden“.',
      'Viktor blättert, dann setzt er sich langsam hin. „Er hat die ersten Fälle aufgeschrieben. Alle Kranken in der ersten Woche … wohnten am Wasserwerk.“',
    ],
  },
  {
    id: 'notizen', title: 'Notizen eines Arztes', who: 'Viktor',
    intro: [
      'Die ganze Nacht hat Viktor über dem Notizbuch gesessen. Am Morgen legt er es vor dich auf den Tisch. „Hier fehlen Seiten“, sagt er. „Herausgerissen. Sauber, mit Absicht.“',
      'Auf der Innenseite des Umschlags steht in krakeliger Schrift: „Wer das findet: Die Seiten sind dort, wo ich war. Amt – Wagen – Werk.“',
      'Lena verschränkt die Arme. „Viktor, du weißt etwas. Das sehe ich dir seit Wochen an.“ Viktor schweigt lange. „Erst die Seiten“, sagt er schließlich. „Dann erzähle ich alles.“',
      'Kurt brummt: „Ein toter Arzt schickt uns quer durch die Stadt. Na wunderbar.“',
    ],
    goals: [
      { event: 'buch', text: 'Lies Dr. Albrechts Notizbuch', tip: 'Tippe unten rechts auf das Notizbuch 📓. Lies, was er geschrieben hat. Dann verstehst du, wonach wir suchen.', glow: '.nbbtn' },
      { event: 'seite2', to: 'amt', text: 'Finde die Seite im Gesundheitsamt', tip: 'Das Gesundheitsamt. Folge dem Pfeil. Dort hat er eine Seite hinterlassen – such neben der Tür, wo es funkelt.' },
      { event: 'seite3', to: 'auto', text: 'Durchsuche Albrechts Auto', tip: 'Sein Wagen steht im Westen, mitten auf der Straße. Dort lauern mehrere Infizierte. Erledige sie zuerst – solange einer neben dem Wagen steht, kannst du nicht suchen.' },
      { event: 'seite4', to: 'albrecht', text: 'Finde Dr. Albrecht', tip: 'Er wollte nach Norden, zum Werk. Weit ist er nicht gekommen. Du erkennst ihn am weißen Kittel. Mach es kurz.' },
      { event: 'viktor', to: 'camp', text: 'Bring die Seiten zu Viktor', tip: 'Komm zurück ans Feuer. Ich warte.' },
      { event: 'funk', to: 'funk', text: 'Funke den Leuchtturm an', tip: 'Emil hat die Antenne neu ausgerichtet. Stell dich vor den Funkturm 📡. Vielleicht hören sie uns diesmal.' },
    ],
    reward: { schrott: 250, stein: 150, medizin: 15 },
    outro: [
      'Viktor liest die letzte Seite zweimal. Dann legt er das Buch ins Feuer – und zieht es im letzten Moment wieder heraus. „Ich war der Schichtleiter“, sagt er leise. „Ich hatte den Schlüssel zu Halle 3. Ich bin nicht hingegangen. Ich hatte Angst. Und dann war es zu spät.“',
      'Lange sagt niemand etwas. Dann legt Lena ihm eine Hand auf die Schulter. „Du hast deine Familie gerettet. Das zählt auch.“',
      'In der Nacht rauscht der Funkturm. Emil dreht an den Knöpfen, bis eine Stimme durchkommt: „…hier Nordkap. Wir hören euch.“ Mara. Als Emil vom Wasserwerk erzählt, ist es still in der Leitung. „Bringt die Notizen“, sagt sie dann. „Und alles, was ihr über Halle 3 findet. Die Brücke an der B7 hält noch. Aber nicht mehr lange.“',
      'Kurt sieht in die Runde. „Zweihundert Kilometer. Zu Fuß schaffen wir das nie.“ Emil grinst zum ersten Mal seit Tagen. „Am Schulhof steht ein alter Bus …“',
    ],
  },
  {
    id: 'bus', title: 'Der Bus', who: 'Emil', act: 'Akt III',
    intro: [
      'Am Morgen nach dem Funkspruch sitzt Emil schon über einer Zeichnung, als die anderen aufwachen. Ein Bus, mit Pfeilen und Zahlen daneben. „Grundschule Velden, Westseite“, sagt er. „Der Schulbus steht da seit dem ersten Tag auf dem Hof. Ich habe ihn gesehen, als ich zu euch kam.“',
      '„Ein Bus, der seit Wochen im Regen steht“, brummt Kurt. „Keine Räder, leere Batterie, und im Tank wohnen Mäuse.“ Emil zuckt mit den Schultern. „Räder, Motor, Batterie. Drei Abschnitte. Für jeden brauche ich Schrott – und Ruhe zum Schrauben. Wenn ich am Motor arbeite, hört man das bis in die Innenstadt.“',
      'Lena sieht von einem zum anderen. „Neun Leute, zweihundert Kilometer und eine Brücke, die nicht mehr lange hält. Wenn wir gehen, dann mit diesem Bus.“ Sie sieht dich an. „Pass auf Emil auf, ja? Er schraubt – du hältst ihm den Rücken frei.“',
      'Viktor sagt nichts. Er sitzt etwas abseits und dreht einen kleinen Schlüssel zwischen den Fingern.',
    ],
    goals: [
      { build: 'werkstatt', level: 3, text: 'Baue die Werkstatt auf Stufe 3 aus', tip: 'Für einen Busmotor brauche ich richtiges Werkzeug: Wagenheber, Schweißgerät, Drehmomentschlüssel. Stell dich vor die Werkstatt 🛠️ und tippe auf ⬆. Steht sie noch auf Stufe 1, dann zweimal.' },
      { event: 'schulhof', to: 'schule', text: 'Bring Emil zum Schulhof', tip: 'Ich komme mit. Die Schule liegt im Westen, den gelben Bus kann man kaum übersehen. Geh nicht zu schnell, ich bin kein Läufer. Auf dem Hof stehen ein paar von denen – erst wegräumen, dann schrauben.' },
      { event: 'bus1', to: 'schule', text: 'Abschnitt 1: Räder und Bremsen (🔩 60)', tip: 'Stell dich dicht an den Bus und bleib kurz stehen, dann lege ich los. Solange einer von denen am Bus ist, kann ich nicht arbeiten. Oben siehst du, wie weit ich bin.' },
      { event: 'bus2', to: 'schule', text: 'Abschnitt 2: Motor (🔩 110 · 💧 40)', tip: 'Jetzt der Motor. Der macht Lärm – es kommen mehr. Der Kühler braucht 💧 40. Fehlt Schrott? Hinter dem Bus stehen zwei Kisten des Hausmeisters. Und zu Hause arbeitet der Schrottplatz weiter.' },
      { event: 'bus3', to: 'schule', text: 'Abschnitt 3: Batterie und Licht (🔩 90)', tip: 'Zum Schluss mein Fach: Batterie, Kabel, Scheinwerfer. Wenn das Licht angeht, sieht man uns in der halben Stadt. Halt durch, das ist der letzte Abschnitt.' },
      { event: 'busda', to: 'schule', text: 'Steig ein – Emil fährt heim', tip: 'Er läuft! Stell dich an die Tür und steig ein, ich fahre. Und ich bremse nicht für die da.' },
    ],
    reward: { holz: 150, nahrung: 100, medizin: 30 },
    outro: [
      'Der Bus steht vor dem Tor: gelb, verbeult, ein Scheinwerfer flackert. Sascha klettert als Erste hinein und lässt sich auf die hinterste Bank fallen. „Platz für alle!“, ruft sie.',
      'Kurt geht einmal um den Bus herum und tritt gegen einen Reifen. „Hält“, brummt er. Aus seinem Mund ist das ein Lob.',
      'Lena zählt Sitze, Decken und Wasserkanister. „Für die Fahrt brauchen wir Vorräte für mindestens drei Tage. Und Medizin. Ich will niemanden unterwegs verlieren.“',
      'In der Nacht meldet sich Mara. „Ein Bus? Gut. Die Brücke an der B7 trägt noch – aber auf eurer Seite sammeln sie sich.“ Eine Pause. „Habt ihr etwas über Halle 3?“',
      'Alle sehen Viktor an. Er legt den kleinen Schlüssel auf den Tisch. Am Ring hängt ein verblasster Anhänger: „H3“. „Ich habe ihn nie weggeworfen“, sagt er leise. „Morgen gehen wir ins Wasserwerk. Und diesmal gehe ich mit.“',
    ],
  },
  {
    id: 'werk', title: 'Das Wasserwerk', who: 'Viktor', act: 'Akt III',
    intro: [
      'Im Morgengrauen steht Viktor schon am Tor, den Schlüssel „H3“ in der Faust. Er hat nicht geschlafen.',
      'Lena stellt sich ihm in den Weg. „Halle 3 ist seit Wochen zu. Wenn da drin etwas ausgetreten ist, hängt es noch in der Luft.“ Sie zeigt auf die Krankenstation. „Ihr geht da nicht ohne Atemfilter rein. Gebt mir richtiges Material, dann baue ich euch welche.“',
      'Kurt brummt: „Das Werk liegt ganz im Norden, hinter dem Wasserturm. Am Tor standen damals Männer mit Waffen. Die stehen da vielleicht immer noch. Nur nicht mehr lebendig.“',
      'Emil kritzelt etwas auf einen Zettel. „In jedem Werk gibt es einen Leitstand und ein Schichtbuch. Da steht drin, wer wann welches Ventil geschaltet hat. Wenn ihr wissen wollt, was passiert ist – holt das Buch.“',
      '„Ich gehe vor“, sagt Viktor. Mehr sagt er nicht.',
    ],
    goals: [
      { build: 'sanitaet', level: 3, text: 'Baue die Krankenstation auf Stufe 3 aus', tip: 'Lena braucht Werkzeug, Stoff und 💊 30 für die Filter. Medizin findest du in Kisten, die Krankenstation stellt auch welche her. Stell dich vor die Krankenstation ⛑️ und tippe auf ⬆. Ich warte. Ich habe lange genug gewartet.' },
      { event: 'werkfilter', to: 'sanitaet', text: 'Hol die Atemfilter bei Lena (😷 3)', tip: 'Stell dich vor die Krankenstation. Lena gibt dir drei Filter. Jeder hält etwa zwanzig Sekunden. Am Werk siehst du oben, wie viel Luft bleibt.' },
      { event: 'werktor', to: 'werk', text: 'Bring Viktor zum Wasserwerk', tip: 'Ganz im Norden, hinter dem Wasserturm. Am Tor stand der Werkschutz. Was davon übrig ist, steht da noch. Räum sie weg. Ich bleibe hinter dir.' },
      { event: 'werkbuch', to: 'leitstand', text: 'Hol das Schichtbuch aus dem Leitstand', tip: 'Siehst du den grünen Dunst? Da drin atmest du nur durch den Filter. Das Buch liegt vor dem Leitstand, links. Der Pfeil zeigt es. Bleib kurz stehen. Ich warte am Tor.' },
      { event: 'werkventil', to: 'ventil', text: 'Dreh den Hauptschieber zu', tip: 'Das rote Rad an der Rohrleitung, hinten in der Gasse. Stell dich davor und bleib stehen. Kommt einer, lass los. Was du geschafft hast, bleibt. Wenn es zu ist, zieht der Nebel ab.' },
      { event: 'werkhalle', to: 'halle', text: 'Öffne Halle 3 mit Viktor', tip: 'Jetzt komme ich mit. Es ist mein Schlüssel. Bleib neben mir an der Tür.' },
      { event: 'werkheim', to: 'camp', text: 'Bring Viktor zurück ans Feuer', tip: 'Die anderen müssen es wissen. Alle.' },
    ],
    reward: { nahrung: 100, wasser: 50, schrott: 200, medizin: 30 },
    outro: [
      'Am Feuer liest Viktor das Schichtbuch vor. Seine Stimme ist ruhig, seine Hände nicht. „Vier Tage vor den ersten Kranken. Fremde in Schutzanzügen, ein Lkw in Halle 3. Und jemand hat Linie 3 umgestellt. Linie 3 versorgt die Siedlung am Werk.“',
      'Lena wird blass. „Albrechts erste zwölf Kranke …“ Viktor nickt. „Das war kein Unfall. Ein Feldversuch. An uns.“',
      'Kurt spuckt ins Feuer. „Und du hattest den Schlüssel.“ – „Ja“, sagt Viktor. „Darum bin ich heute gegangen.“ Kurt sieht ihn lange an. Dann schiebt er ihm wortlos seinen Becher hin.',
      'Emil dreht die Ampulle im Licht. „Die Kühlakkus waren noch kalt. Die Box lief auf Notstrom, bis vor ein paar Tagen. Was da drin ist – jemand wollte, dass es lange hält.“',
      { if: 'pistole', text: 'Du legst die Dienstpistole aus dem Spind daneben. Emil klopft auf das leere Magazin. „Ohne Munition ist das ein Briefbeschwerer. Gib mir Schrott und Zeit.“' },
      'In der Nacht ruft Mara. Als Emil „Feldversuch“ sagt, ist es lange still in der Leitung. „Bringt das Buch“, sagt sie dann. „Und die Ampulle. Über die B7, so schnell ihr könnt. Auf eurer Seite der Brücke werden es jeden Tag mehr.“',
    ],
  },
  {
    id: 'bruecke', title: 'Die Brücke an der B7', who: 'Kurt', act: 'Akt III',
    intro: [
      'Am Morgen nach dem Wasserwerk klettert Kurt vom Wachturm, das Fernglas noch in der Hand. „Die B7“, sagt er. „Am Werk vorbei, hinterm Wasserturm raus nach Osten, dann über den Fluss. Ich bin die Strecke dreißig Jahre gefahren.“',
      '„Und?“, fragt Lena. Kurt reicht ihr das Glas. „Die Brücke ist in der Mitte weggebrochen. Und davor stehen sie. Nicht zehn, nicht zwanzig. Die ganze Zufahrt ist voll, bis rauf auf die Fahrbahn.“',
      'Emil rechnet halblaut. „Durchkämpfen geht nicht. Aber sie hören. Am Schulhof kamen sie zum Motor. Also machen wir Lärm – nur woanders.“ Er tippt auf die Karte. „Autobatterie, Lautsprecher, ein alter Wecker als Zünder. Ich löse sie von hier aus per Funk aus. Dafür braucht der Funkturm mehr Reichweite.“',
      'Viktor legt das Schichtbuch und die Ampulle in eine Blechkiste und schließt sie ab. Lena sieht ihm dabei zu. „Mara will das so dringend haben“, sagt sie leise. „Komisch, dass sie nie fragt, wie es uns geht.“',
    ],
    goals: [
      { build: 'funkturm', level: 2, text: 'Baue den Funkturm auf Stufe 2 aus', tip: 'Emils Sender reicht nicht bis zum Fluss. Stell dich vor den Funkturm 📡 und tippe auf ⬆. Ohne Funk keine Zündung. Ohne Zündung kein Plan.' },
      { event: 'koeder', to: 'werkstatt', text: 'Hol die Lärmköder bei Emil (🔩 120)', tip: 'Emil hockt in der Werkstatt 🛠️ über seinen Kabeln. Stell dich davor, dann gibt er dir drei Stück. Den Schrott dafür musst du ihm geben. Er hat keinen mehr.' },
      { event: 'k1', to: 'k1', text: 'Stell den ersten Köder auf (📢 1/3)', tip: 'Raus auf die B7, am Wasserturm vorbei nach Osten. Der erste Platz ist das Autowrack an der Böschung. Stell dich in den leuchtenden Ring, bleib kurz stehen, dann geh auf Abstand. Zur Seite, nicht zurück auf die Straße. Emil zündet, wenn du weg bist.' },
      { event: 'k2', to: 'k2', text: 'Stell den zweiten Köder auf (📢 2/3)', tip: 'Siehst du, wie sie abziehen? Wie Kühe zur Tränke. Der zweite Platz ist näher dran, an der Notrufsäule. Lauf nicht in die Menge, die drücken dich um. Die Einzelnen, die rauskommen, nimmst du dir vor.' },
      { event: 'k3', to: 'k3', text: 'Stell den letzten Köder an die Brücke (📢 3/3)', tip: 'Jetzt wird es eng. Der letzte Platz ist an der Treppe unter dem Brückenpfeiler. Wenn der heult, ziehen die letzten von der Fahrbahn runter. Und dann nichts wie weg da.' },
      { event: 'kopf', to: 'kopf', text: 'Räum den Brückenkopf frei', tip: 'Ein paar sind stehen geblieben. Die mit den Ohrenschützern, Straßenwärter. Die haben schon zu Lebzeiten nichts gehört. Die musst du selbst wegräumen. Dann geh vor an den Brückenkopf.' },
      { event: 'posten', to: 'posten', text: 'Durchsuche den Sperrposten an der Brücke', tip: 'Der Container mit dem Schlagbaum. Da saß jemand, als alles anfing. Bleib kurz davor stehen. Und sieh dir die Kante an. Ich will wissen, wie breit das Loch ist.' },
      { event: 'b7heim', to: 'camp', text: 'Zurück zur Zuflucht', tip: 'Die Sirenen halten nicht ewig. Wenn sie still sind, kommen die zurück auf die Straße. Ab nach Hause.' },
    ],
    reward: { nahrung: 150, wasser: 100, schrott: 150 },
    outro: [
      'Als ihr zurückkommt, hört man die Sirenen noch bis zum Lagerfeuer. Dann wird erst eine still, dann die zweite.',
      'Kurt legt das Fernglas weg. „Die Straße ist frei. Für ein paar Tage. Dann stehen sie wieder da. Die laufen dem Lärm nach, nicht dem Verstand.“',
      'Emil hat mit Kreide eine Skizze auf den Tisch gemalt: zwei Striche, dazwischen ein Loch. „Weggebrochen ist da nichts“, brummt Kurt. „Die haben sie gesprengt.“ Emil nickt nur. „Vier Meter. Zwei Stahlträger und eine Seilwinde aus der Werkstatt, dann kommen wir rüber. Mit dem Bus. Ein einziges Mal.“',
      'Viktor liest das Dienstbuch vom Sperrposten. Bei „Kanal 7“ hält er inne. Emil nimmt ihm das Buch aus der Hand, liest und sieht zum Funkgerät hinüber. „Kanal 7“, sagt er. „Auf dem funkt Mara.“ – „Auf dem hat damals jeder gefunkt“, brummt Kurt. Aber er klingt nicht überzeugt.',
      { if: 'pistole', text: 'Emil schiebt dir sechs Patronen über den Tisch, jede von Hand gefeilt. „Für die Dienstpistole. Nicht für die da draußen. Für den Notfall.“' },
      'In der Nacht ruft Mara. Emil erzählt von der Brücke, aber nicht vom Dienstbuch. „Gut“, sagt sie. „Dann kommt. Alle. Bringt das Buch und die Ampulle.“ Lena nimmt ihm das Mikrofon ab. „Und wenn wir nicht kommen?“ Es bleibt lange still. Dann rauscht es nur noch.',
      'Niemand schläft gut in dieser Nacht. Neun Menschen, ein Bus, eine Brücke mit einem Loch. Und eine Frage, die keiner laut stellen will: Gehen wir – oder bleiben wir?',
      'Fortsetzung folgt: Kapitel 14 – Bleiben oder gehen …',
    ],
  },
];

// Erzählung am Kapitelende: Absätze mit { if } nur, wenn das Ereignis passiert ist (z. B. Pistole gefunden)
export const outroText = (chapter, seen = []) => (chapter.outro ?? []).filter(p => typeof p === 'string' || seen.includes(p.if)).map(p => (typeof p === 'string' ? p : p.text));

// So viele Überlebende leben in der Zuflucht, wenn Kapitel ch beginnt (du, Lena, Kurt + wer dazukam)
export const peopleAt = ch => 3 + CHAPTERS.slice(0, ch).reduce((n, c) => n + (c.joins ?? 0), 0);
// Ab diesem Kapitel essen, trinken und arbeiten die Überlebenden (vorher kümmert sich die Story nicht darum)
export const MOUTHS = CHAPTERS.findIndex(c => c.id === 'maeuler');
// Ab diesem Kapitel können Bisse Wunden reißen (Krankenstation versorgt sie)
export const WOUNDS = CHAPTERS.findIndex(c => c.id === 'apotheke');
// Ab diesem Kapitel gibt es Dr. Albrechts Notizbuch 📓
export const NOTES_CH = CHAPTERS.findIndex(c => c.id === 'notizen');
// Ab diesem Kapitel gibt es den Schulbus (Kapitel 11)
export const BUS_CH = CHAPTERS.findIndex(c => c.id === 'bus');
// Ab diesem Kapitel gibt es das Wasserwerk mit Nebel und Werkschutz (Kapitel 12)
export const WERK_CH = CHAPTERS.findIndex(c => c.id === 'werk');
// Ab diesem Kapitel gibt es die B7-Brücke mit der Masse (Kapitel 13)
export const BRUECKE_CH = CHAPTERS.findIndex(c => c.id === 'bruecke');
// Kopfzeile: „Kapitel 11 · Der Bus“, nach dem letzten Kapitel „Fortsetzung folgt …“
export const chapterLabel = st => CHAPTERS[st.ch] ? `Kapitel ${st.ch + 1} · ${CHAPTERS[st.ch].title}` : 'Fortsetzung folgt …';

export const createStory = () => ({ v: 1, ch: 0, seen: [], introSeen: false, kills: 0, loots: 0 });

// Ist ein Ziel erfüllt? base = Spielstand aus base.js
export function goalDone(g, base, seen = [], kills = 0, loots = 0) {
  if (g.event) return seen.includes(g.event);
  if (g.kills) return kills >= g.kills;
  if (g.loots) return loots >= g.loots;
  if (g.start) return base.buildings.some(b => b.type === g.start);
  if (g.build) return base.buildings.filter(b => b.type === g.build && b.level >= (g.level ?? 1)).length >= (g.n ?? 1);
  if (g.hq) return hqLevel(base) >= g.hq;
  if (g.has) return (base.res[g.has] ?? 0) >= g.n;
  if (g.beds) return beds(base) >= g.beds;
  if (g.workers) return assigned(base) >= g.workers;
  if (g.fed) { const r = rates(base); return !hungry(base) && r.nahrung >= 0 && r.wasser >= 0; }
  return false;
}

// Stand des aktuellen Kapitels. Im Tutorial laufen die Ziele nacheinander: Steht schon etwas, das ein späteres Ziel
// verlangt (z. B. weil der Spielstand älter ist als das Tutorial), gelten alle davor auch als erledigt.
// Nur Gebautes zählt dafür – ein voller Steinhaufen oder ein früh geöffnetes Menü überspringt das Holzsammeln nicht.
export function status(st, base) {
  const chapter = CHAPTERS[st.ch];
  if (!chapter) return { chapter: null, goals: [], current: -1, complete: false, end: true };
  let done = chapter.goals.map(g => goalDone(g, base, st.seen, st.kills, st.loots ?? 0));
  if (chapter.tutorial) {
    const last = done.findLastIndex((d, i) => d && (chapter.goals[i].start || chapter.goals[i].build || chapter.goals[i].hq));
    done = done.map((d, i) => d || i < last);
  }
  const current = done.indexOf(false);
  return { chapter, goals: chapter.goals.map((g, i) => ({ ...g, done: done[i] })), current, complete: current === -1, end: false };
}

// Etwas ist passiert (gelaufen, Menü geöffnet …). Gibt true zurück, wenn es neu war.
export function event(st, name) {
  if (st.seen.includes(name)) return false;
  st.seen.push(name);
  return true;
}

// Ein Infizierter wurde besiegt
export function kill(st) { st.kills = (st.kills ?? 0) + 1; }
// Eine Kiste wurde durchsucht
export function loot(st) { st.loots = (st.loots ?? 0) + 1; }

// Kapitel abschließen: Belohnung ins Lager (höchstens bis es voll ist), nächstes Kapitel beginnt
export function claim(st, base) {
  const s = status(st, base);
  if (!s.complete) return null;
  const got = {};
  for (const [r, n] of Object.entries(s.chapter.reward ?? {})) {
    const add = Math.max(0, Math.min(n, capacity(base, r) - base.res[r]));
    base.res[r] += add; got[r] = Math.floor(add);
  }
  st.ch++; st.introSeen = false; st.kills = 0; st.loots = 0;
  return { chapter: s.chapter, got };
}

export const saveStory = st => JSON.stringify(st);
export function loadStory(text) {
  try {
    const d = JSON.parse(text);
    if (d?.v !== 1) return null;
    return { v: 1, ch: Math.max(0, Math.min(CHAPTERS.length, Math.floor(d.ch) || 0)), seen: Array.isArray(d.seen) ? d.seen.filter(x => typeof x === 'string') : [], introSeen: !!d.introSeen, kills: Math.max(0, Math.floor(d.kills) || 0), loots: Math.max(0, Math.floor(d.loots) || 0) };
  } catch { return null; }
}

// Für die Anzeige: Name des Gebäudes zu einem Ziel (für Hervorhebungen im Menü)
export const goalType = g => g.start ?? g.build ?? null;
export const typeName = id => TYPES[id]?.name ?? id;
