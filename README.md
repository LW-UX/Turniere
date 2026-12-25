# Kapuziner-Dart-WM

Die lokale Vorschau startet direkt über `index.html`. Sie nutzt das OG-Design mit Bebas Neue, DM Sans und DM Mono, die animierte Navigation, eine Rangliste, Partien und Spielerprofile. Alle Elemente funktionieren lokal ohne Netzwerkzugriff.

## OG-Design

Vor neuen Oberflächenelementen zuerst im Projekt und im OG-Design der PadelLiga nach passenden Komponenten suchen. Die Referenz für Farben, Schriften, Radien und Abstände ist `../Padel-Liga/branding/og-design.css`. Komponenten und ihre Verwendung finden sich in `../Padel-Liga/style.css`, `../Padel-Liga/index.html` und `../Padel-Liga/js/app.js`. Passende Klassen und Strukturen lokal übernehmen. Wenn viele Sonderregeln nötig würden, ist eine kleine eigene Komponente sinnvoller. Die Referenz wird nur beim Entwickeln benötigt.

Hier enthält `branding/og-design.css` die verwendeten Markenwerte. In `style.css` liegen die gemeinsamen Bausteine für Navigation, Überschriften, Widgets, Partiekarten, Tabellen und Dialoge. Die Partiekarten nutzen das kompakte Raster für Einzelduelle. `statistics.css` ergänzt die Statistikansichten mit Mini-Ranglisten, Formanzeigen und Profilwerten.

## Umfang

Das Repository Turniere ist unabhängig von der PadelLiga. Die Kapuziner-Dart-WM hat keine persönlichen Konten, Platzbuchungen, Artikel, Tippspiele oder zusätzlichen Spiele. Saisonwechsel, Teilnehmer und Ergebnisse gehören zum jeweiligen Turnier.

Links oben steht die Wortmarke „KAPUZINER DART-WM“. Die Website öffnet direkt den Spielplan. Die Navigation enthält Spielplan und Statistik. Alte Links zu Start, Rangliste und Spielern öffnen den Spielplan. Die Saisonwahl rechts oben zeigt die neueste Ausgabe zuerst und behält beim Wechsel die geöffnete Seite bei.

Spielerprofile öffnen sich direkt über Namen in den Partien, Ranglisten und Top 3. Noch offene Zuordnungen wie „Sieger HF 1“ bleiben reiner Text. Gruppentabellen mit Punktwertung sind standardmäßig nach Punkten sortiert. Die archivierten Tabellen öffnen in der Reihenfolge des Spielzettels, die ewige Tabelle nach ihrer Gesamtwertung. Ein Klick auf eine Wertungsspalte sortiert absteigend, ein Klick auf „Spieler“ alphabetisch. Bei „Legs“ zählen zuerst mehr gewonnene, dann weniger verlorene Legs. „#“ zeigt den Platz in der gewählten Sortierung.

Die lokale Seite verwendet `js/seasons.js`. Die abgeschlossene Ausgabe öffnet sich zuerst. Die geplante Ausgabe zeigt den vorläufigen Modus, bis die Teilnehmer und Gruppen feststehen.

## Spielplan

Das Banner zeigt die erste offene Partie in Nummernfolge. „Zum Auftakt“ und „Jetzt dran“ bezeichnen den geplanten Einsatz. Darunter stehen das letzte Ergebnis und bis zu zwei folgende Partien. Mobil stehen die Gegner im Banner untereinander. Nach Turnierende zeigt das Banner den Weltmeister mit Pokal und Finalergebnis.

Jede Vorrundengruppe bildet einen Abschnitt mit den Spielen links und der sortierbaren Tabelle rechts. Die Markierung der Halbfinalplätze erscheint in der Grundsortierung, sobald die Plätze an der Grenze eindeutig sind. Bis einschließlich 768 Pixel Breite folgt die Tabelle direkt unter den Spielen ihrer Gruppe.

Nach der letzten Vorrundenpartie rückt die Finalrunde vor die Gruppen. Der Turnierbaum verbindet beide Halbfinals links mit dem Finale rechts. Mobil steht das Finale über den beiden Halbfinals. Unter dem Turnierbaum stehen offene Platzierungsspiele in Spielreihenfolge. Darunter folgen entschiedene Spiele nach Platzierung, mit dem Spiel um Platz 7 ganz unten. Rechts neben dem Turnierbaum steht bei abgeschlossenen Ausgaben der Endstand, mobil folgt er auf die Finalrunde einschließlich der Platzierungsspiele und steht vor der Vorrunde.

Die Gruppennamen stehen in den Abschnittsüberschriften. Vorrundenkarten zeigen als Bezeichnung nur die laufende Partienummer. Offene Paarungen haben ein kleines „vs.“, gespielte Partien das groß gesetzte Ergebnis. In den weiteren Runden ersetzt die Spielbezeichnung die sichtbare Nummer, etwa „Halbfinale 1“, „Spiel um Platz 3“ oder „Finale“.

## Statistik

Der Umschalter rechts neben „Statistik“ startet bei „Saison“. Nach einem Saisonwechsel oder Neuladen gilt wieder die Saisonansicht. „All-Time“ fasst alle abgeschlossenen Ausgaben zusammen und zeigt am Ende die ewige Tabelle. Die Quoten ergeben sich aus den jeweiligen Gesamtzahlen. Die längste Siegesserie zählt innerhalb einer Ausgabe. Namen in den Top 3 öffnen je nach Ansicht das Saisonprofil oder die Karrierebilanz.

Beide Ansichten haben vier eigenständige Reihen mit je drei Widgets ohne Zwischenüberschriften. Auf die Übersicht folgen die Top 3 zu Partien, Legs sowie knappen und klaren Siegen. Zwischen den Reihen und innerhalb jeder Reihe gilt `--section-gap`. Bis einschließlich 768 Pixel Breite stehen alle Widgets untereinander. Balken zeigen Quoten und Siegmarken die Länge der Serien. Gleichplatzierte stehen zusammen in einer Zeile, auch bei geteiltem Platz drei.

Die Übersicht zählt abgeschlossene Partien und Legs. Ergebnisse werden aus Sicht des Siegers zusammengefasst. Ein 2:1 im Best of 3 und ein 3:2 im Best of 5 zählen als Partien mit Entscheidungsleg. Wurfdaten werden nicht erfasst.

Saison- und Karriereprofile öffnen sich als einspaltiger OG-Dialog mit maximal 440 Pixeln Breite und ohne äußeren Rahmen. Der Kopf mit Name, Saison oder Karriere und Platz bleibt beim Scrollen sichtbar. Im Spielverlauf steht das Ergebnis aus Sicht des geöffneten Spielers. Ein Klick auf den Gegner wechselt das Profil.

Die Spielerprofile zeigen die Bilanz der Saison, Quoten, Siege zu null, die längste Siegesserie und die letzten fünf Partien in aufsteigender Spielnummer. Quoten ohne gespielte Partien oder Entscheidungslegs bleiben offen. Bei Gleichstand teilen sich alle Betroffenen den Rang oder Rekord.

Die ewige Tabelle zählt unabhängig von der Saisonwahl alle Ausgaben mit Endstand. In den lokalen Daten werden Spieler über ihren identischen Namen zusammengeführt. Für die Reihenfolge zählen Titel, Finalteilnahmen, Podestplätze, Siege und Legdifferenz, jeweils absteigend. Vollständig gleiche Bilanzen teilen sich den Platz. Ein Klick auf eine Zeile öffnet die Karrierebilanz mit Links zu den einzelnen Saisonprofilen. Die Beispielgruppen von 2027 bleiben außen vor.

Die Berechnungen in `js/statistics.js` nutzen nur die lokalen Spielpläne und Ergebnisse. Die Tests laufen mit `node --test tests/*.test.cjs`.

## Saison 2026

Der Spielzettel „Kapuziner Dart WM 2026“ enthält eine gemeinsame Vorrunde mit sieben Spielern. Jeder spielte einmal gegen jeden. Die vier Erstplatzierten erreichten die Halbfinals. Danach folgten das Spiel um Platz 3 und das Finale.

Die Rangfolge der Vorrunde und die endgültige Platzierung stammen separat vom Spielzettel. Die Vorrundentabelle zählt nur die 21 Vorrundenspiele. Endstand und Profile enthalten alle 25 Partien einschließlich der Finalrunde. Bei vier Spielern mit je vier Vorrundensiegen ist der Entscheid bei Gleichstand nicht dokumentiert. Die Platzierungen bleiben deshalb so erhalten, wie sie auf dem Zettel stehen.

## Vorläufiger Modus 2027

Acht Spieler treten in zwei Vierergruppen an. In jeder Gruppe spielt jeder einmal gegen jeden. Das ergibt zwölf Gruppenspiele und sechs weitere Partien.

| Runde | Begegnungen | Spielmodus |
| --- | --- | --- |
| Gruppenphase | Je sechs Partien in Gruppe A und B | 301, Best of 3 (2 Gewinnlegs) |
| Halbfinale | A1 gegen B2 und B1 gegen A2 | 301, Best of 5 (3 Gewinnlegs) |
| Platz 7 | Die beiden Gruppenvierten | 301, Best of 3 (2 Gewinnlegs) |
| Platz 5 | Die beiden Gruppendritten | 301, Best of 3 (2 Gewinnlegs) |
| Platz 3 | Die Verlierer der Halbfinals | 301, Best of 3 (2 Gewinnlegs) |
| Finale | Die Sieger der Halbfinals | 301, Best of 5 (3 Gewinnlegs) |

Die lokale Vorrunde läuft von Partie 1 bis 12 durch. Gruppe A spielt die ungeraden Partien, Gruppe B die geraden. Das Banner folgt der Spielreihenfolge über beide Gruppen hinweg. Pro Durchgang mit vier Partien spielt jeder einmal. In Supabase sind die Vorrundenpartien noch gruppenweise nummeriert. Für einen späteren Abgleich müssen Gruppe und beide Startplätze berücksichtigt werden.

Nach Abschluss einer Gruppe werden eindeutig entschiedene Plätze den weiteren Partien zugeordnet. Bei geteilten Rängen bleiben die betroffenen Plätze offen. Die Halbfinals liefern die Paarungen für das Finale und das Spiel um Platz 3. Der Endstand ergibt sich aus dem Finale und den drei Platzierungsspielen.

Für die Gruppentabellen gilt lokal die Wertung der PadelLiga. Ein 2:0 bringt drei Punkte, ein 2:1 zwei, ein 1:2 einen und ein 0:2 keinen Punkt. Bei Punktgleichheit zählen zuerst die Legdifferenz und dann die gewonnenen Legs. Bei vollständigem Gleichstand teilen sich die Spieler den Rang. Der Folgeplatz wird übersprungen. Die weitere Entscheidung bei Gleichstand um einen Qualifikationsplatz, die Ausspielregel und die Berechtigung zur Ergebniseingabe sind noch offen.

## Datenzugriff

Im Supabase-Projekt `xorbetoycdlxmilyqqvj` ist die Migration `kapuziner_dart_wm` unter Version `20261225005118` eingerichtet. Der Erstimport ist mit `tests/check-kapuziner.sql` gegen die lokalen Daten geprüft. Für 2026 bleibt die nicht dokumentierte Startpunktzahl leer.

- `tournaments` trennt Ausgaben und Startpunktzahlen. `players` enthält die Spieler.
- `tournament_slots` verknüpft Gruppenplätze mit Teilnehmern, Vorrundenrang und Endplatz. Die Migration `dart_2027_slot_labels` (Version `20261225005512`) ergänzt `placeholder_name`. Für die Beispielgruppen sind die Plätze A1 bis A4 mit „Spieler 1“ bis „Spieler 4“ und B1 bis B4 mit „Spieler 5“ bis „Spieler 8“ beschriftet. Beim Zuweisen eines echten Spielers wird der Platzhalter im selben Schritt entfernt.
- `matches` enthält Paarungen, Gewinnziele und Legergebnisse. In der Finalrunde bezeichnet `rank:A:1` den Ersten der Gruppe A. `winner:13` und `loser:13` stehen für den Sieger und den Verlierer der Partie 13 derselben Ausgabe. Die Nummern sind keine Zeitplanung.

Alle vier Tabellen haben aktivierte Zeilensicherheit und sind für direkte Browserzugriffe gesperrt. Die lokale Website verwendet weiterhin den geprüften Datenstand in `js/seasons.js`. Eine Live-Anbindung und Ergebniseingabe sind noch offen.

Der lokale Helfer `tools/supabase-mcp.mjs` ist auf dieses Projekt beschränkt. Nur `apply-migration` mit freigegebener Datei aus `supabase/migrations` und `--approved` verwendet den Schreibmodus. Alle anderen Befehle lesen ausschließlich. Der persönliche Zugang bleibt außerhalb des Repositorys unter `~/.config/turniere/supabase-access-token`.

Die Schriften stehen unter der SIL Open Font License 1.1, siehe [Lizenz](fonts/OFL.txt).
