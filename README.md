# Turniere

Die Turnierübersicht liegt unter `/turniere/`. Unter `/turniere/kapuziner-dart-wm/` öffnet sich der Spielplan. Die weiteren Ansichten sind direkt über die Unterpfade `statistik/`, `tippspiel/`, `tippabgabe/` und `profil/` erreichbar. WM 2027 ist die Standardausgabe. Die archivierten Ansichten liegen unter `wm26/`, zum Beispiel `wm26/statistik`. Bisherige Links mit `?saison=2026` und Sprungmarken wie `/turniere/#statistik` führen zur entsprechenden Ansicht. Weitere Turniere bekommen jeweils einen eigenen Unterordner und einen Link in der Übersicht.

Die lokale Vorschau startet über `index.html`. Für die direkte Vorschau der Dart-WM lässt sich auch `kapuziner-dart-wm/index.html` öffnen. Die Dart-WM nutzt das OG-Design mit Bebas Neue, DM Sans und DM Mono, die animierte Navigation, eine Rangliste, Partien und Spielerprofile.

## OG-Design

Vor neuen Oberflächenelementen zuerst im Projekt und im OG-Design der PadelLiga nach passenden Komponenten suchen. Die Referenz für Farben, Schriften, Radien und Abstände ist `../Padel-Liga/branding/og-design.css`. Komponenten und ihre Verwendung finden sich in `../Padel-Liga/style.css`, `../Padel-Liga/index.html` und `../Padel-Liga/js/app.js`. Passende Klassen und Strukturen lokal übernehmen. Wenn viele Sonderregeln nötig würden, ist eine kleine eigene Komponente sinnvoller. Die Referenz wird nur beim Entwickeln benötigt.

Hier enthält `branding/og-design.css` die verwendeten Markenwerte. In `style.css` liegen die gemeinsamen Bausteine für Navigation, Überschriften, Widgets, Partiekarten, Tabellen und Dialoge. Ein Klick auf den Hintergrund schließt einen Dialog wie der Schließen-Button. Die Partiekarten nutzen das kompakte Raster für Einzelduelle. `statistics.css` ergänzt die Statistikansichten mit Mini-Ranglisten, Formanzeigen und Profilwerten.

Limettengelb kennzeichnet die aktuelle Partie, aktive Menüs und hervorgehobene Buttons. Das OG-Blau dient als Sekundärfarbe für Dart-Spitznamen, Halbfinalplätze und Hervorhebungen im Spielverlauf.

Auf Mobilgeräten füllen die Menüs in den Partiedetails und im Tippspiel die verfügbare Breite mit zwei gleich breiten Einträgen und dem üblichen Menüabstand.

Die Kapuziner-Dart-WM verwendet zwei limettengrüne Dartpfeile als Favicon und Homescreen-Symbol. Die PNG-Dateien und Web-App-Manifeste liegen im Turnierordner `kapuziner-dart-wm/`. Jede Ansicht beider Ausgaben hinterlegt ihre Adresse als Startpunkt. Wer etwa die Statistik der WM 2026 zum Homescreen hinzufügt, öffnet über den Eintrag wieder diese Ansicht.

## Umfang

Das Repository Turniere ist unabhängig von der PadelLiga. Saisonwechsel, Teilnehmer und Ergebnisse gehören zum jeweiligen Turnier.

Links oben steht die Wortmarke „KAPUZINER DART-WM“. Die Dart-WM öffnet direkt den Spielplan. Die Navigation enthält Spielplan, Statistik, Tippspiel und Profil. Alte Links zu Start, Rangliste und Spielern öffnen den Spielplan. Die Saisonwahl rechts oben verwendet den Standard-Dropdown-Pfeil, zeigt „WM 2027“ vor „WM 2026“ und behält beim Wechsel die geöffnete Seite bei.

Spielerprofile öffnen sich direkt über Namen in den Partien, Ranglisten und Top 3. Noch offene Zuordnungen wie „Sieger HF 1“ bleiben reiner Text. „HF“ und die zugehörige Zahl stehen gemeinsam auf einer Zeile. Die Gruppentabellen zeigen die offizielle Platzierung mit festen Spaltenüberschriften. Die archivierte Vorrunde folgt dem Spielzettel. Die ewige Tabelle öffnet nach ihrer Gesamtwertung. In den sortierbaren Tabellen sortiert ein Klick auf eine Wertungsspalte absteigend und ein Klick auf „Spieler“ alphabetisch. Bei „Legs“ zählen zuerst mehr gewonnene, dann weniger verlorene Legs. „#“ zeigt den Platz in der gewählten Sortierung.

Die Website lädt den öffentlichen WM 2027-Spielplan mit der aktuellen Gruppenzuordnung, veröffentlichten Ergebnissen und Livestand aus Supabase. Das funktioniert auch beim direkten Öffnen der HTML-Datei mit Internetverbindung. Der WM 2027-Spielplan zeigt bis zum ersten Abruf einen Ladehinweis im Spielbanner. Scheitert der erste Abruf, zeigt die lokal geöffnete Datei die Beispielgruppen aus `js/seasons.js` mit einem Verbindungshinweis. Beim direkten Öffnen steht die Ansicht im Parameter `seite`, damit die Adresse auf dieselbe Datei verweist.

## Spielplan

Die Vorschau zeigt Gruppenpunkte nur vor Gruppenspielen. Vor allen Partien der Finalrunde stehen bei jedem Spieler die Gruppe und der erreichte Gruppenplatz. Das Banner zeigt eine laufende Partie oder die erste offene Partie in Nummernfolge. „Zum Auftakt“ und „Jetzt dran“ bezeichnen den geplanten Einsatz. Darunter stehen das letzte Ergebnis und bis zu zwei folgende Partien. Mobil stehen die Gegner vor und während der Partie untereinander. Im mobilen Live-Banner stehen je Spieler Name, gewonnene Legs und Restzahl in einer Zeile. Die Spielerzeilen haben beidseitig 15 % Abstand zum Rand, soweit die Bildschirmbreite es zulässt. Die mobile Live-Fußzeile zeigt das aktuelle Leg und bei Schreibzugriff den Dartzähler. Nach Turnierende entfällt die Partienvorschau unter dem Banner. Das Banner zeigt den Weltmeister mit Pokal und Finalergebnis. Für 2026 liegt das Siegerfoto als Hintergrund im Weltmeister-Banner. Das Bild ist über `championPhoto` der jeweiligen Saison zugeordnet.

Die Bannerüberschrift steht in der Akzentfarbe direkt auf dem Bild. In der Turnierübersicht, im Spielbanner und in den Partiedetails erscheint „Live“ rot mit einem pulsierenden Punkt. Bei reduzierter Bewegung steht der Punkt still. Dart-Spitznamen stehen im Banner unter den Spielernamen. Das „vs.“ zwischen den Spielern ist rund und öffnet bei einer feststehenden Paarung die Partiedetails. Die aktuelle Partie ist in der Partienliste oder im Turnierbaum hervorgehoben. In der Drei-Partien-Vorschau steht die Überschrift der aktuellen Partie in Limettengelb. Auf dem Desktop stehen die Bannerfußzeile und die Paarungen in der Vorschau mittig, mit dem Rechner-Symbol am rechten Rand.

Ein grauer Dart direkt neben dem Spielernamen markiert den Anwurf des laufenden Legs. In den Live-Partiedetails steht der Pfeil auf der Innenseite des Namens, beim linken Spieler rechts und beim rechten Spieler links. Im Spielbanner auf dem Desktop steht der Dart etwas kleiner rechts neben dem zentrierten Namen. Beim Wechsel des Anwurfs bleibt der Name an derselben Stelle. Das Spielbanner im Dart-WM-Spielplan zeigt die Restpunkte und „Am Wurf“ direkt bei den Spielern. Auf dem Desktop stehen die gewonnenen Legs links und rechts neben „vs.“ in derselben Schriftgröße wie die Spielernamen. Die Fußzeile nennt das aktuelle Leg. Auf der Turnierübersicht steht der Livestand im Link zur Dart-WM. Der Anfangsstand erscheint beim Start. Die lokale Vorschau gibt Änderungen fünf Sekunden nach der letzten Speicherung frei. Der gemeinsame Stand verwendet bis zur Freigabe und Anwendung der Migration `dart_live_delay_five_seconds` weiterhin zehn Sekunden. Die Website fragt den gemeinsamen Stand alle drei Sekunden ab. Das bestätigte gemeinsame Endergebnis bleibt noch 30 Sekunden im Banner sichtbar. Beim Zurücksetzen verschwindet der Livestand mit dem nächsten Abruf. In der lokalen Vorschau teilen sich Tabs mit gemeinsamem Browserspeicher die Anzeige.

Die Abschnitte „Gruppe A“, „Gruppe B“ und „Finalrunde“ sind im Spielplan durch zusätzlichen Abstand getrennt. Bis einschließlich 768 Pixel Breite stehen vor jedem dieser Abschnitte 4rem Abstand. In der archivierten Ausgabe 2026 fasst „Vorrunde“ die gemeinsame Gruppe zusammen. Unter dem Gruppennamen stehen links „Spielplan“ mit dem Partienfortschritt und rechts „Tabelle“ mit der Anzahl der Halbfinalplätze. Jeder Hinweis steht in derselben Zeile wie seine Zwischenüberschrift. Ein blauer Balken am linken Zeilenrand markiert die Halbfinalplätze, sobald die Plätze an der Grenze eindeutig sind. Bis einschließlich 768 Pixel Breite folgt die Tabelle direkt unter den Spielen ihrer Gruppe.

Nach der letzten Vorrundenpartie rückt die Finalrunde vor die Gruppen. Graue Linien verbinden im Turnierbaum beide Halbfinals links mit dem Finale rechts. Die Spieltitel stehen mittig und sind nur bei der aktuellen Partie limettengelb, sonst grau. Die Siegerzahl ist blau, der Pokal im Finale goldfarben. Offene Platzierungsspiele stehen in Spielreihenfolge. Darunter folgen entschiedene Spiele nach Platzierung, mit dem Spiel um Platz 7 ganz unten.

Über 768 Pixel Breite stehen die Platzierungsspiele links als Block vertikal zentriert neben dem Turnierbaum rechts. Sobald der Endstand feststeht, nimmt er die rechte Spalte ein. Links stehen dann der Turnierbaum und darunter die Platzierungsspiele. Bis einschließlich 768 Pixel Breite steht das Finale über den beiden Halbfinals. Darunter folgen die Platzierungsspiele und nach Turnierende der Endstand vor der Vorrunde.

Vorrundenkarten zeigen als Bezeichnung nur die laufende Partienummer. Offene Paarungen haben ein kleines „vs.“, gespielte Partien das groß gesetzte Ergebnis. In den weiteren Runden ersetzt die Spielbezeichnung die sichtbare Nummer, etwa „Halbfinale 1“, „Spiel um Platz 3“ oder „Finale“.

## Dartzähler

Im Dartzähler stehen die Spielernamen ohne Spitznamen.

Für 2027 öffnet ein Klick auf das Rechner-Symbol bei einer feststehenden Paarung die Anwurfauswahl. „Partie starten“ sperrt die Tippabgabe und markiert die Partie im Banner als laufend. Es läuft jeweils eine Partie. Der Anwurf lässt sich bis zur ersten Aufnahme wechseln und wechselt danach von Leg zu Leg. Bei einer laufenden Partie öffnet das Symbol den im Browser gespeicherten Stand erneut.

Der Button mit dem Rechner-Symbol steht auf allen Bildschirmbreiten am rechten Ende der jeweiligen Zeile.

Bis zur ersten ausgelosten Paarung lassen sich die Beispielpartien über den Rechner in den Zeilen oder im Spielbanner lokal testen. Der Teststand wird im Browser gespeichert. Für den gemeinsamen Liveticker öffnet derselbe Button bei einer feststehenden Paarung den Dartzähler oder bei fehlender Anmeldung das Profil.

Über das Zahnrad oben im Zähler lässt sich unter „Eingabemodus“ zwischen „Aufnahmesumme“ und „Einzeldart“ wechseln. Der Browser merkt sich die Auswahl. In der Summeneingabe können Punkte oder der neue Restscore eingegeben werden. In der Einzeldart-Eingabe werden Single, Double, Triple, 25, Bull und Miss erfasst. Die verfügbaren Zahlen für Doppelversuche stehen in einer Reihe, „Abbrechen“ darunter. Nach der Bestätigung wechselt der aktive Spieler. „Löschen“ leert die aktuelle Eingabe, „Rückgängig“ nimmt eine Eingabe oder Aufnahme zurück, auch über eine Leggrenze hinweg. Unter „Einstellungen“ lässt sich der Anwurf vor der ersten Aufnahme ändern. „Partie zurücksetzen“ beendet die laufende Zählung und entfernt nach Bestätigung alle Aufnahmen und Legs. Bis zur Ergebnisübernahme lässt sich die Partie so im Spielplan erneut starten. Die lokalen Tipps bleiben gespeichert und die Tippabgabe bleibt geschlossen.

Die Checkout-Anzeige berechnet gültige Double-Out-Wege bis 170 Rest und zeigt die bevorzugte Route mit bis zu zwei Alternativen. Bei Einzeldarts berücksichtigt sie die bereits geworfenen Darts. Die Rangfolge bevorzugt kurze Wege und gängige Doppel. Die sieben Restwerte 169, 168, 166, 165, 163, 162 und 159 sind in einer Aufnahme nicht checkbar. Die Regeln und Vergleichswege sind mit [DRA-Regeln, Abschnitt 6.3](https://australiandartsassociation.com.au/wp-content/uploads/2025/01/DRA-Rules-Final-Apr-1-2024.pdf#page=14), [DartNow](https://dartnow.app/checkout-chart) und [Dartcoach](https://www.dartcoach.de/download/dartcoach-checkout-tabelle.pdf#page=1) abgeglichen.

Der große Restscore aktualisiert sich schon beim Eingeben. In der Aufnahmenleiste steht die eingegebene Summe groß. Bei Einzeldarts beginnt die Leiste links mit 0 Punkten und zeigt nach jedem Dart die aktuelle Summe. Die Summe und die drei Dartfelder haben feste Plätze. Links hat die Summe zusätzlichen Innenabstand. Die Rundennummer erhöht sich erst, wenn der Spieler wieder am Wurf ist. In der Einzeldart-Eingabe erhöht jeder Pfeil den sichtbaren Dartzähler sofort. Bei Double und Triple steht ein kleines D oder T vor den Tasten 1 bis 20.

Die Schnellwerte links und rechts am Zahlenfeld übernehmen die Punktzahl direkt. Die Zifferntasten in der Mitte sammeln die Eingabe bis „OK“.

Das X in den Einstellungen führt zurück zur Zählansicht. Dort schließt das X den Dartzähler.

„Kein Score“ erfasst eine Aufnahme mit null Punkten. Überwerfen, Rest eins und null ohne Doppel werden ebenfalls als null Punkte angezeigt und mit drei Darts gewertet. Beim Checkout fragt der Zähler nur „Wie viele Darts aufs Doppel?“. In der Summeneingabe verwendet er für Average und Leglänge die kürzeste mit der angegebenen Zahl an Doppelversuchen mögliche Dartfolge. Nötige Umstellwürfe zählen zur Dartzahl der Aufnahme, aber nicht zu den Doppelversuchen. Bei Einzeldarts ergibt sich die Dartzahl aus den erfassten Würfen. Ein gültiges Doppel oder Bull auf genau null gewinnt das Leg. Ein Checkout zählt nur bis zum geworfenen Doppel. Der First Nine Average umfasst je Leg bis zu drei Aufnahmen pro Spieler. Für diese Wertungsweise wurde [DartsOn](https://dartson.app/help/x01-stats-explained/) zum Vergleich herangezogen.

Der Zähler erfasst in beiden Eingabemodi auch Darts auf ein Finish-Doppel oder das innere Bull, einschließlich Fehlversuchen. Bei Einzeldarts ergibt sich die Obergrenze aus dem Rest vor jedem geworfenen Dart. In der Summeneingabe wird sie aus dem Restscore und den möglichen Trefferfolgen für die Aufnahmesumme ermittelt. War kein Doppelversuch möglich, zählt der Zähler automatisch null. Sobald ein Versuch möglich war, muss die Versuchszahl bestätigt werden. Bei Aufnahmen ohne Checkout kann die Zahl der Versuche auch null sein. Bei „Kein Score“ berücksichtigt der Zähler einen möglichen Umstellwurf mit anschließendem Überwurf. Bei 11 Rest sind damit höchstens zwei Doppelversuche möglich. Die vorbereitete Migration `20261229223000_dart_no_score_double_attempts.sql` gleicht die serverseitige Prüfung daran an und wartet auf Freigabe.

Nach dem letzten Gewinnleg zeigt der Zähler das Ergebnis und die Partiedetails. „Ergebnis übernehmen“ bestätigt die Legzahlen für den Spielplan, die Gruppenwertung und die Tippwertung.

## Statistik

Ab WM 2027 öffnet ein Klick auf eine feststehende Paarung im Spielplan die Partiedetails. Vor und nach der Partie hat der Kopf dieselbe Höhe und Anordnung. In der Mitte steht vor der Partie „vs.“ und danach das Legergebnis. Im Live-Kopf stehen die Namen außen, die Restzahlen dazwischen und der Legstand in der Mitte. „Live · Leg“ mit der aktuellen Legnummer steht mittig über dem Ergebnis, „Am Wurf“ unter der aktiven Restzahl. Vor dem Start vergleichen sie die bisherigen Wurfstatistiken beider Spieler in der aktuellen Saison. Während der Partie aktualisieren sich „Statistik“ und „Spielverlauf“ mit dem veröffentlichten Livestand. Der gewählte Reiter bleibt geöffnet. In der lokalen Vorschau und für angemeldete Teilnehmer mit Zählrecht zeigt der Verlauf abgeschlossene Legs und das laufende Leg bis zur zuletzt freigegebenen Aufnahme. Gäste sehen im Reiter einen Hinweis zum Zugang. Die Migration `dart_live_statistics` (Version `20261230103238`) veröffentlicht die Live-Wurfstatistiken zusammen mit dem verzögerten Livestand. Der Lesetest `verify-live` prüft die gemeinsame Freigabe und erwartet nach der Umstellung eine Verzögerung von fünf Sekunden. Nach dem Abschluss öffnen die Partiedetails im Spielplan oder im Spielerprofil mit Legergebnis und den nebeneinanderstehenden Menübuttons „Statistik“ und „Spielverlauf“ im Stil der Hauptnavigation. Die Partiedetails öffnen mit „Statistik“. Ein Dartpfeil neben dem Legstand markiert die Seite mit Anwurf. „Break“ steht in Blau hinter dem Pfeil, wenn der Gegenspieler das Leg gewinnt. Für jede aufgezeichnete Aufnahme erscheinen beide Restpunktestände in Spielreihenfolge. Hervorgehoben wird der Spieler, der geworfen hat. Einträge markieren 180er, 140+, Checkouts und Überwürfe. Die Statistik vergleicht den 3-Dart-Average, die Aufnahmen mit 180, 100+, 60–99 und bis 26 Punkten, Checkout-Quote und höchstes Checkout mit gespiegelten Balken. Blaue Balken markieren den jeweils besseren Wert. Neben der Checkout-Quote stehen erfolgreiche Doppel und Versuche kleiner und grau als Treffer/Versuche. „Weitere Wurfstatistiken“ zeigt First Nine Average, Highscore, Checkouts 100+, Checkout-Average und Legs gegen Anwurf. „Darts und Aufnahmen“ zeigt gewertete Darts, Aufnahmen und das beste Leg. Der eigene Abschnitt „Aufnahmeverteilung“ zeigt alle Punktebereiche von 180 bis 0 als Balkenvergleich. Die 180er stehen zusätzlich in der Wurfstatistik. Fehlende Verlaufs- oder Statistikdaten werden im jeweiligen Reiter ausgewiesen. Vor und nach der Partie bleiben die Vergleichsbalken auch bei fehlenden Werten sichtbar und zeigen dann keine Füllung für den fehlenden Vergleich. Bei Checkout-Average, höchstem Checkout und Checkouts ab 100 füllt ein positiver Einzelwert seine Seite auch dann vollständig, wenn der Gegenseite der Wert fehlt.

Der Umschalter rechts neben „Statistik“ startet bei „Saison“. Nach einem Saisonwechsel oder Neuladen gilt wieder die Saisonansicht. „All-Time“ fasst alle abgeschlossenen Partien zusammen und zeigt am Ende die ewige Tabelle. Die Quoten ergeben sich aus den jeweiligen Gesamtzahlen. Die längste Siegesserie zählt innerhalb einer Ausgabe. Die Ranglisten zeigen zuerst die Top 3. Ein Chevron an der Überschrift klappt weitere Spieler mit einem Wert in der jeweiligen Kategorie auf. Namen öffnen je nach Ansicht das Saisonprofil oder die Karrierebilanz.

Die erste Reihe zeigt Legs pro Partie, Entscheidungslegs und Ergebnisse. Darauf folgen die Spiel- und Legbilanz und ab WM 2027 sowie in All-Time die Wurfstatistik. Sichtbare Statistikbereiche zeigen bei fehlenden Werten einen Gedankenstrich. Die Übersicht und die Ranglisten stehen in Reihen mit bis zu drei Widgets. Zwischen den Reihen und innerhalb jeder Reihe gilt `--section-gap`. Bis einschließlich 768 Pixel Breite stehen alle Widgets untereinander. Balken zeigen Quoten und Siegmarken die Länge der Serien. Gleichplatzierte stehen zusammen in einer Zeile, auch bei geteiltem Platz drei.

Die Übersicht zählt abgeschlossene Partien und Legs. Ergebnisse werden aus Sicht des Siegers zusammengefasst. Ein 2:1 im Best of 3 und ein 3:2 im Best of 5 zählen als Partien mit Entscheidungsleg. Wurfdaten liefern zusätzlich Rankings für 3-Dart-Average, First Nine Average, höchstes Checkout, Checkout-Quote, schnellstes Leg und 180er. Für 2026 sind die Legergebnisse vom Spielzettel vorhanden. Ohne Wurfdaten weist die Seite die Kennzahlen als fehlend aus.

Die Wurfstatistik zeigt auf der Statistikseite und im Profil drei Spalten für 3-Dart-Average, Checkout-Quote und Legs gegen den Anwurf. Das Diagramm-Icon neben dem großen Average öffnet die Aufnahmeverteilung. Auf der Statistikseite folgen sechs separate Ranglisten. In der ersten Reihe stehen höchster Score, höchstes Checkout und schnellstes Leg. In der zweiten Reihe stehen 3-Dart-Average, Checkout-Quote und Legs gegen den Anwurf. Die Break-Rangliste enthält Spieler mit mindestens einem gegen den Anwurf gewonnenen Leg. Ihr Balken zeigt den Anteil an ihren Legs mit Anwurfdaten. Supabase liefert die nötigen Zähler pro Spieler, Partie und Leg. Lokal zählt die Seite dieselben Legs aus dem bestätigten Aufnahmeverlauf. Fehlen Wurfdaten, erscheint ein Hinweis.

Saison- und Karriereprofile öffnen sich bis 600 Pixel Bildschirmbreite vollflächig und darüber als OG-Dialog. Der Kopf mit Monogramm, Name und Dart-Spitzname bleibt beim Scrollen sichtbar. Die Spitznamen stehen ausgabenübergreifend in `js/seasons.js`. Die Saisonplatzierung steht in der Saisonansicht. Ein Klick auf den Gegner wechselt das Profil.

Im persönlichen Profil und im Dialog erscheint bei mindestens zwei Saisonzuordnungen unter dem Namensheader ein Umschalter zwischen der gewählten Ausgabe und „All-Time“. Auf Mobilgeräten füllt er die Inhaltsbreite. Die erste Schaltfläche trägt den Turniernamen, etwa „WM 2027“. In der Saisonansicht steht die erreichte Platzierung über die gesamte Profilbreite im Arena-Banner. Die ersten drei Plätze erscheinen in Gold, Silber und Bronze. „All-Time“ fasst die persönliche Bilanz aus allen Ausgaben zusammen und berücksichtigt bereits gespielte Partien der laufenden Ausgabe. Der Spielverlauf zeigt zunächst alle Ausgaben gruppiert. Die Saisonauswahl rechts neben „Spielverlauf“ filtert nur die Partienliste im jeweiligen Profil. Die Platzierungen der Turnierbilanz stammen aus Ausgaben mit Endstand. Profile aus der ewigen Tabelle öffnen in „All-Time“.

Ab 46 rem verfügbarer Profilbreite steht links der Spielverlauf und rechts die Bilanz. In der All-Time-Ansicht belegen Turnierbilanz und Saisonprofile jeweils ein Drittel der Breite in der ersten und zweiten Spalte. Auf schmaleren Bildschirmen stehen sie untereinander. Drei Ringe zeigen die Siegquoten für Partien, Legs und Entscheidungslegs mit der Zahl der Siege und der Gesamtzahl. Darunter stehen die längste Siegesserie, Siege zu null und die Legdifferenz. Ohne gespielte Partien oder Entscheidungslegs bleibt die jeweilige Quote offen. Auf schmalen Bildschirmen stehen Spielverlauf, Bilanz und die drei Wurfstatistikbereiche untereinander. Bei Gleichstand teilen sich alle Betroffenen den Rang oder Rekord.

Die ewige Tabelle berücksichtigt unabhängig von der Saisonwahl jede bestätigte Partie beim nächsten Abruf des Spielstands. Titel, Finalteilnahmen und Podestplätze zählen mit dem Endstand der Ausgabe. In den lokalen Daten werden Spieler über ihren identischen Namen zusammengeführt. Für die Reihenfolge zählen Titel, Finalteilnahmen, Podestplätze, Siege und Legdifferenz, jeweils absteigend. Vollständig gleiche Bilanzen teilen sich den Platz. Ein Klick auf eine Zeile öffnet die Karrierebilanz mit Links zu den einzelnen Saisonprofilen. Die Beispielgruppen von 2027 bleiben außen vor.

Die Berechnungen in `js/statistics.js` nutzen Spielpläne, Legergebnisse und bestätigte Dartzähler-Aufnahmen. Die Tests laufen mit `node --test tests/*.test.cjs`.

Die Dartstatistik berechnet diese Kennzahlen aus den Aufnahmen und den bestätigten Ergebnissen. Angemeldete Teilnehmer können eine laufende Partie auf einem anderen Gerät weiterzählen.

| Bereich | Kennzahlen |
| --- | --- |
| Scoring | 3-Dart-Average, First Nine Average, höchste Aufnahme, 180er, Aufnahmen 100+ und Aufnahmen bis 26 |
| Finishing | Höchstes Checkout, Checkout-Quote, Checkouts ab 100 und schnellstes gewonnenes Leg nach Darts |
| Legs gegen den Anwurf | Anzahl, Legs mit Anwurfdaten und Anteil |

Die Zähler für 100+ und 140+ sind kumulativ. Eine 180 erhöht beide Zähler. Für „Aufnahmen bis 26“ zählen bei der WM 2027 Aufnahmen mit mehr als 100 Punkten Rest vor dem Wurf, die das Leg nicht beenden. Maßgeblich ist der gewertete Aufnahmescore einschließlich null. Ein Leg gegen den Anwurf gewinnt der Spieler, der im Leg als Zweiter angetreten ist.

Die Checkout-Quote teilt die erfolgreichen Checkouts durch alle Darts, die auf ein Finish-Doppel oder das innere Bull gezielt waren. Der erfolgreiche Dart zählt mit. Die Quote erscheint in den Partiedetails, auf der Statistikseite und in den Saison- und Karriereprofilen. Ohne Versuche oder bei älteren Aufnahmen mit unbekannter Versuchszahl bleibt die jeweilige Quote offen. All-Time berechnet Averages und Quoten aus den jeweiligen Gesamtsummen über abgeschlossene Ausgaben.

## Profil

Unter „Profil“ wählen Teilnehmer von 2027 ihren Namen und melden sich mit ihrem festen vierstelligen Code an. Nach fünf Fehlversuchen ist die Anmeldung für den Namen 15 Minuten gesperrt. Der Browser speichert die Sitzung für bis zu 90 Tage. Nach einer Abmeldung, nach Ablauf oder auf einem anderen Gerät verwendet der Spieler denselben Code.

Nach der Anmeldung stehen Monogramm, Name und Dart-Spitzname links im Profilkopf und „Abmelden“ am rechten Rand. In den Ranglisten, Partienlisten und im Turnierbaum erscheint der Name des angemeldeten Spielers in OG-Blau. Das persönliche Profil zeigt den Spielverlauf und die Statistik der ausgewählten Ausgabe. Anmeldung, Tippabgabe und Dartzähler verwenden dieselbe Sitzung. Die Anmeldung steht auf der über HTTP(S) geöffneten Website zur Verfügung. Beim direkten Öffnen der Datei stehen die lokalen Tipps zur Verfügung. Der lokale Dartzähler ist bei den Beispielgruppen verfügbar.

## Tippspiel

Unter der Überschrift „Tippspiel“ stehen die Menüpunkte „Tippübersicht“ und „Tippabgabe“. Die Matrix übernimmt das OG-Raster der PadelLiga mit festen Namen und der schmalen Gesamtspalte „Ω“. Die Partien stehen in Spielreihenfolge von links nach rechts. Beim Öffnen ist die zuletzt bestätigte Partie markiert und sichtbar. Ohne Ergebnis rückt die aktuelle Partie ins sichtbare Raster. Sobald ein Ergebnis vorliegt, erscheinen die Leg-Tipps mit Einzelwertung. „Auto“ kennzeichnet automatisch berechnete Tipps für die beteiligten Spieler. Das automatisch getippte Leg-Ergebnis steht grau und kursiv in der gleichen Schriftgröße wie „Auto“. OG-Blau hebt den Namen des angemeldeten Spielers hervor. Bis dahin bleibt der eigene Tipp sichtbar und abgegebene Tipps anderer Teilnehmer erscheinen als Strich. Die Summe bestimmt die Rangfolge, bei Gleichstand teilen sich die Teilnehmer den Rang.

In der Tippkarte stehen die Spielernamen außen und die einstelligen Plus/Minus-Zähler mittig in derselben Zeile. Ein gültiger Tipp erreicht auf genau einer Seite das Gewinnziel. Teilnehmer können offene Partien mit feststehender Paarung tippen. Bei ihren eigenen Partien erhalten sie für 2027 nach der Ergebnisbestätigung einen automatischen Tipp. In der archivierten WM 2026 sind keine Tipps erfasst.

Für den automatischen Tipp zählt das am häufigsten getippte exakte Ergebnis der übrigen Teilnehmer. Sind mehrere Ergebnisse gleich häufig, gewinnt das mit dem kleinsten Abstand zum durchschnittlichen Leg-Anteil aller Fremdtipps. Bleiben Tipps auf beide Sieger gleichauf, erhält jeder Beteiligte den gleichauf liegenden Tipp auf seinen eigenen Sieg. Bei gleich nahen Tipps auf denselben Sieger zählt der knappere Sieg. Ohne Fremdtipps gibt es keine Gutschrift. Der automatische Tipp zählt nach denselben Wertungsregeln wie ein abgegebener Tipp.

Für 2027 bringt das exakte Leg-Ergebnis vier Punkte, der richtige Sieger bei abweichendem Ergebnis zwei und ein falscher Sieger null. Bei festem Gewinnziel ist die Leg-Differenz bei richtigem Sieger nur dann korrekt, wenn auch das Ergebnis exakt ist. Das Leg-Ziel kommt aus der jeweiligen Partie.

Das gemeinsame Tippspiel liest Teilnehmer, Paarungen und Ergebnisse aus Supabase. Tipps gehören der angemeldeten Person. Bis zum Ergebnis erhalten andere Spieler nur die Information, ob ein Tipp abgegeben wurde. Der serverseitige Tippschluss ist je Partie über `matches.prediction_closes_at` einstellbar. Ein gespeichertes Ergebnis beendet die Tippabgabe ebenfalls. Der lokale Dartzähler sperrt die Tippabgabe in seinem Browser. Für den verbindlichen Tippschluss auf allen Geräten ist die Serverzeit der Partie maßgeblich.

Für 2027 sind Ludwig, Leon und Paul neu dabei. Jona, Ele, Jonas, Felix und Nick waren bereits 2026 dabei. Alle acht stehen in der Meldeliste und können sich mit ihrem persönlichen Code anmelden. Die Tippabgabe öffnet, sobald die jeweiligen Paarungen feststehen. Bei einer Absage kann der Zugang deaktiviert werden, und bestehende Tipps bleiben gespeichert.

## WM 2026

Der Spielzettel „Kapuziner Dart WM 2026“ enthält eine gemeinsame Vorrunde mit sieben Spielern. Jeder spielte einmal gegen jeden. Die vier Erstplatzierten erreichten die Halbfinals. Danach folgten das Spiel um Platz 3 und das Finale.

Die Rangfolge der Vorrunde und die endgültige Platzierung stammen separat vom Spielzettel. Die Vorrundentabelle zählt nur die 21 Vorrundenspiele. Endstand und Profile enthalten alle 25 Partien einschließlich der Finalrunde. Bei vier Spielern mit je vier Vorrundensiegen ist der Entscheid bei Gleichstand nicht dokumentiert. Die Platzierungen bleiben deshalb so erhalten, wie sie auf dem Zettel stehen.

## Vorläufiger Modus 2027

Acht Spieler treten in zwei Vierergruppen an. In jeder Gruppe spielt jeder einmal gegen jeden. Das ergibt zwölf Gruppenspiele und sechs weitere Partien.

| Runde | Begegnungen | Spielmodus |
| --- | --- | --- |
| Gruppenphase | Je sechs Partien in Gruppe A und B | 301 Double Out, Best of 3 (2 Gewinnlegs) |
| Halbfinale | A1 gegen B2 und B1 gegen A2 | 301 Double Out, Best of 5 (3 Gewinnlegs) |
| Platz 7 | Die beiden Gruppenvierten | 301 Double Out, Best of 3 (2 Gewinnlegs) |
| Platz 5 | Die beiden Gruppendritten | 301 Double Out, Best of 3 (2 Gewinnlegs) |
| Platz 3 | Die Verlierer der Halbfinals | 301 Double Out, Best of 3 (2 Gewinnlegs) |
| Finale | Die Sieger der Halbfinals | 301 Double Out, Best of 5 (3 Gewinnlegs) |

Die lokale Vorrunde läuft von Partie 1 bis 12 durch. Gruppe A spielt die ungeraden Partien, Gruppe B die geraden. Das Banner folgt der Spielreihenfolge über beide Gruppen hinweg. Pro Durchgang mit vier Partien spielt jeder einmal. In Supabase sind die Vorrundenpartien gruppenweise nummeriert. Die Anbindung ordnet sie anhand der beiden Gruppenplätze zu.

Unter dem Banner stehen die zuletzt abgeschlossene Partie, die aktuell anstehende oder laufende Partie und die nächste Partie, soweit vorhanden. Der Spielplan zeigt die aktuelle Paarung auch dann in der Leiste, wenn sie im Banner steht.

Nach Abschluss einer Gruppe werden eindeutig entschiedene Plätze den weiteren Partien zugeordnet. Bei geteilten Rängen bleiben die betroffenen Plätze offen. Die Halbfinals liefern die Paarungen für das Finale und das Spiel um Platz 3. Der Endstand ergibt sich aus dem Finale und den drei Platzierungsspielen.

In der Gruppenphase der WM 2027 bringt jeder Sieg drei Punkte und jede Niederlage null. Die Gruppentabellen zeigen wie bei der WM 2026 die Siege ohne eigene Punktespalte. Die Migration `dart_group_win_points` (Version `20261230103237`) verwendet die Punktewertung auch bei der serverseitigen Besetzung der Finalrunde. Bei Punktgleichheit zählen zuerst die Legdifferenz und dann die gewonnenen Legs. Bei vollständigem Gleichstand teilen sich die Spieler den Rang. Der Folgeplatz wird übersprungen. Die weitere Entscheidung bei Gleichstand um einen Qualifikationsplatz und die Ausspielregel sind noch offen.

## Datenzugriff

Im Supabase-Projekt `xorbetoycdlxmilyqqvj` ist die Migration `kapuziner_dart_wm` unter Version `20261225005118` eingerichtet. Der Erstimport ist mit `tests/check-kapuziner.sql` gegen die lokalen Daten geprüft. Für 2026 bleibt die nicht dokumentierte Startpunktzahl leer.

- `tournaments` trennt Ausgaben und Startpunktzahlen. `players` enthält die Spieler.
- `tournament_slots` verknüpft Gruppenplätze mit Teilnehmern, Vorrundenrang und Endplatz. Die Migration `dart_2027_slot_labels` (Version `20261225005512`) ergänzt `placeholder_name`. Für die Beispielgruppen sind die Plätze A1 bis A4 mit „Spieler 1“ bis „Spieler 4“ und B1 bis B4 mit „Spieler 5“ bis „Spieler 8“ beschriftet. Beim Zuweisen eines echten Spielers wird der Platzhalter im selben Schritt entfernt.
- `matches` enthält Paarungen, Gewinnziele und Legergebnisse. In der Finalrunde bezeichnet `rank:A:1` den Ersten der Gruppe A. `winner:13` und `loser:13` stehen für den Sieger und den Verlierer der Partie 13 derselben Ausgabe. Die Nummern sind keine Zeitplanung.

Die Turniertabellen haben aktivierte Zeilensicherheit und sind für direkte Browserzugriffe gesperrt. Der Spielplan von 2026 folgt dem geprüften Datenstand in `js/seasons.js`. Die Migration `dart_prediction_login` (Version `20261228011130`) legt gehashte Spieler-Codes, widerrufbare Browsersitzungen und gemeinsame Tipps im privaten Schema `dart_predictions` an. `dart_2027_roster` (Version `20261228012906`) ergänzt die Meldeliste unabhängig von der Gruppenauslosung. Das Tippspiel verwendet die vier freigegebenen Funktionen für Anmeldung, Abmeldung, Anzeige und Tippabgabe.

Die Migration `dart_own_match_predictions` (Version `20261228175540`) sperrt die Tippabgabe bei eigenen WM 2027-Partien und liefert die automatischen Tipps mit dem bestätigten Leg-Ergebnis. Frühere eigene Eingaben zählen bei der Ermittlung des automatischen Tipps nicht mit.

Die Migration `dart_live_score` (Version `20261228123958`) richtete die Speicherung in `live_runs` und die Funktionen `dart_live_snapshot` und `dart_live_save` ein. Seit der Migration `dart_score_for_participants` (Version `20261228171248`) kann jeder aktive Teilnehmer der Saison 2027 nach der Anmeldung im Profil eine feststehende Partie starten und zählen. Der Start setzt den gemeinsamen Tippschluss. Der Server prüft die Aufnahmefolge und schreibt beim Abschluss das daraus errechnete Legergebnis für Spielplan und Tippwertung. Ausgewertete Gruppenränge und Halbfinals besetzen die eindeutigen Paarungen der Finalrunde.

Das Publikum sieht den verzögerten laufenden Stand und das bestätigte Legergebnis. Einzelne Aufnahmen sind über die Schnittstelle für angemeldete, zählberechtigte Teilnehmer abrufbar. Der Lesetest `node tools/supabase-mcp.mjs verify-live` prüft die Datenbankrechte, die Gruppenzuordnung, die Zahl der feststehenden und offenen Partien sowie die Entfernung der fiktiven Testdaten.

Die Migration `dart_live_delay` (Version `20261229210139`) setzt die Freigabeverzögerung für den gemeinsamen Livestand auf zehn Sekunden. Die vorbereitete Migration `20261230142901_dart_live_delay_five_seconds.sql` verkürzt diese Frist auf fünf Sekunden und wartet auf Freigabe.

Die Migration `dart_trial_draw` (Version `20261229203747`) besetzt die acht WM 2027-Gruppenplätze vorübergehend für einen Test mit den zwölf regulären Gruppenspielen. Gruppe A besteht in Platzreihenfolge aus Paul, Felix, Nick und Jona. Gruppe B besteht aus Ele, Ludwig, Leon und Jonas. Dieselbe Migration entfernt die fiktiven Partien 91 bis 93 aus `dart_test_fixtures` samt ihren abhängigen Daten, Plätzen und Spielern. Nach dem Test werden die Gruppenzuordnung und die beim Test entstandenen Tipps, Aufnahmen, Ergebnisse, Tippschlusszeiten und Zuordnungen in der Finalrunde nach Freigabe zurückgesetzt.

Die Migration `dart_statistics` (Version `20261228125053`) ist eingerichtet. Sie berechnet bei der Ergebnisübernahme Kennzahlen pro Leg und Partie aus dem gespeicherten Aufnahmeverlauf. Die Migration ergänzt die Werte vorhandener bestätigter Partien und liefert die Kennzahlen für die gemeinsame Statistikansicht. `verify-live` bestätigt die Statistikspalte und die gesperrten direkten Leserechte auf die Aufnahmetabelle.

Die Migration `dart_checkouts100` (Version `20261228174857`) ergänzt die Anzahl der Checkouts ab 100 Punkten in den veröffentlichten Kennzahlen. Sie berechnet den Zähler auch für bereits bestätigte WM 2027-Partien mit gespeicherten Aufnahmen.

Die Migration `dart_scoring_visits` (Version `20261229211942`) berechnet „Aufnahmen bis 26“ für bestätigte WM 2027-Partien mit gespeichertem Aufnahmeverlauf neu und entfernt die Zähler für Trebleless Visits und Überwürfe aus den aggregierten Statistiken. Mit `node tools/supabase-mcp.mjs public-live-snapshot` lässt sich derselbe öffentliche Statistikstand abrufen, den die Website ohne Anmeldung erhält.

Die Aufnahmeverteilung verwendet 180, 140–179, 100–139, 60–99, 27–59, 1–26 und 0. Die Migration `dart_visit_distribution` (Version `20261230103220`) ist eingerichtet. Sie ergänzt die öffentlichen Statistiken um die exakte Anzahl der Aufnahmen mit 1 bis 26 Punkten und hat die Werte für bestätigte WM 2027-Partien aus den vorhandenen Aufnahmen nachberechnet. Für die vier zum Zeitpunkt der Migration bestätigten Partien wurden die neuen Werte im öffentlichen Statistikstand pro Partie und Leg geprüft.

Der lokale Helfer `tools/supabase-mcp.mjs` ist auf dieses Projekt beschränkt. `apply-migration` und `provision-dart-pins` verwenden den Schreibmodus und setzen die jeweilige Freigabe mit `--approved` voraus. Alle anderen Befehle lesen ausschließlich. Der persönliche Zugang bleibt außerhalb des Repositorys unter `~/.config/turniere/supabase-access-token`. Für die Codeausgabe liest der Helfer die private Datei `~/.config/turniere/dart-2027-pins.json` mit Einträgen aus Spieler-ID (`player`) und vierstelliger Zeichenfolge (`pin`). Bereits hinterlegte Codes bleiben bei einer Wiederholung gültig. Der Helfer gibt nur die Anzahl der zugeordneten Codes aus.

Die Schriften stehen unter der SIL Open Font License 1.1, siehe [Lizenz](fonts/OFL.txt).
