-- Jeder aktive Teilnehmer der Ausgabe 2027 kann mit seiner bestehenden Anmeldung zählen.
create or replace function dart_predictions.can_score(tournament text, token text)
returns boolean language sql stable set search_path = '' as $$
  select tournament = 'dart-2027'
    and dart_predictions.session_player(tournament, token) is not null;
$$;

revoke all on function dart_predictions.can_score(text, text) from public, anon, authenticated;
