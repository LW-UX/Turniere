# Kapuziner-Dart-WM

Die lokale Vorschau startet direkt über `index.html`. Sie nutzt das OG-Design mit Bebas Neue und DM Sans, die animierte Navigation, eine Rangliste, Partien und Spielerprofile. Alle Elemente funktionieren lokal ohne Netzwerkzugriff.

## Umfang

Das Repository Turniere ist unabhängig von der PadelLiga. Die Kapuziner-Dart-WM hat keine persönlichen Konten, Platzbuchungen, Artikel, Tippspiele oder zusätzlichen Spiele. Saisonwechsel, Teilnehmer und Ergebnisse gehören zum jeweiligen Turnier.

Die lokale Seite verwendet `js/seasons.js`. Die abgeschlossene Ausgabe öffnet sich zuerst. Die geplante Ausgabe zeigt den vorläufigen Modus, bis die Teilnehmer und Gruppen feststehen.

## Saison 2026

Der Spielzettel „Kapuziner Dart WM 2026“ enthält eine gemeinsame Vorrunde mit sieben Spielern. Jeder spielte einmal gegen jeden. Die vier Erstplatzierten erreichten die Halbfinals. Danach folgten das Spiel um Platz 3 und das Finale.

Die Rangfolge der Vorrunde und die endgültige Platzierung stammen separat vom Spielzettel. Die Vorrundentabelle zählt nur die 21 Vorrundenspiele. Endstand und Profile enthalten alle 25 Partien einschließlich der Finalrunde. Bei vier Spielern mit je vier Vorrundensiegen ist der Entscheid bei Gleichstand nicht dokumentiert. Die Platzierungen bleiben deshalb so erhalten, wie sie auf dem Zettel stehen.

## Vorläufiger Modus 2027

Acht Spieler treten in zwei Vierergruppen an. In jeder Gruppe spielt jeder einmal gegen jeden. Das ergibt zwölf Gruppenspiele und sechs weitere Partien.

| Runde | Begegnungen | Spielmodus |
| --- | --- | --- |
| Gruppenphase | Je sechs Partien in Gruppe A und B | 301, zuerst 2 Gewinnlegs |
| Halbfinale | A1 gegen B2 und B1 gegen A2 | 301, zuerst 3 Gewinnlegs |
| Platz 7 | Die beiden Gruppenvierten | 301, zuerst 3 Gewinnlegs |
| Platz 5 | Die beiden Gruppendritten | 301, zuerst 3 Gewinnlegs |
| Platz 3 | Die Verlierer der Halbfinals | 301, zuerst 3 Gewinnlegs |
| Finale | Die Sieger der Halbfinals | 301, zuerst 3 Gewinnlegs |

Die Paarungen für Platz 7 und 5 sind als naheliegende Zuordnung vorgemerkt. Gruppenwertung, Gleichstand, Ausspielregel und Berechtigung zur Ergebniseingabe sind noch offen.

## Datenzugriff

Der lokale Helfer `tools/supabase-mcp.mjs` ist auf das Supabase-Projekt `xorbetoycdlxmilyqqvj` und lesende Abfragen beschränkt. Der persönliche Zugang liegt außerhalb des Repositorys unter `~/.config/turniere/supabase-access-token`. Die Website erhält keinen Zugriff auf diesen Schlüssel. Die Vorschau liest und schreibt keine Daten in Supabase.

Die Schriften stehen unter der SIL Open Font License 1.1, siehe [Lizenz](fonts/OFL.txt).
