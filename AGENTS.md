# Turniere

- Eigenständige Website für private Turniere. Die PadelLiga bleibt getrennt. Keine Übernahme von Konten, Spieldaten oder Verbindungsdaten aus anderen Projekten.
- Nur Supabase-Projekt `xorbetoycdlxmilyqqvj` über `tools/supabase-mcp.mjs` verwenden. Datenbankänderungen vorab zur Freigabe vorlegen. Bei Verbindungsproblemen den Nutzer informieren. Keine Ausweichlösung über den Supabase-Browser oder selbst erstellte OAuth-Abläufe.
- Keine Geheimnisse im Repository, Chat oder Browsercode. GitHub-Pushes führt der Nutzer selbst durch. Alle übrigen technischen Schritte übernimmt Codex.
- Dauerhafte Entscheidungen und den Stand der Einrichtung in README.md aktuell halten. Archivierte Ergebnisse und Platzierungen gemäß Spielzettel erhalten. Regeln pro Ausgabe getrennt behandeln.

## Gestaltung

- Vor Änderungen an der Oberfläche zuerst hier und dann im OG-Design der PadelLiga nach einer passenden Komponente suchen. Referenzen sind `../Padel-Liga/branding/og-design.css`, `../Padel-Liga/style.css` und das zugehörige Markup in `index.html` oder `js/app.js` des Referenzprojekts.
- Passende Klassen, Markup, Variablen und Interaktionen möglichst unverändert lokal wiederverwenden. Bei kleinen Unterschieden nur die Variante ergänzen. Wenn Struktur oder Verhalten nicht passen, lieber eine kleine eigene Komponente als viele Überschreibungen. Keine Laufzeitabhängigkeit von der PadelLiga.
