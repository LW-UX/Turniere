-- WM27 nach dem Test auf den Spielplan mit freien Gruppenplätzen zurücksetzen.
do $$
declare affected integer;
begin
  -- Dieselbe Sperrreihenfolge wie beim Speichern einer laufenden Partie.
  perform 1 from public.tournaments where id = 'dart-2027' for update;
  perform 1 from public.matches
    where tournament_id = 'dart-2027' order by match_no for update;

  delete from dart_predictions.tips where tournament_id = 'dart-2027';
  delete from dart_predictions.live_runs where tournament_id = 'dart-2027';

  update public.matches
  set legs_a = null, legs_b = null, prediction_closes_at = null,
      slot_a = case when stage = 'group' then slot_a end,
      slot_b = case when stage = 'group' then slot_b end
  where tournament_id = 'dart-2027';

  update public.tournament_slots s
  set player_id = null, group_rank = null, final_rank = null,
      placeholder_name = 'Spieler ' || numbered.n
  from (values ('A1',1), ('A2',2), ('A3',3), ('A4',4),
               ('B1',5), ('B2',6), ('B3',7), ('B4',8)) numbered(slot,n)
  where s.tournament_id = 'dart-2027' and s.slot = numbered.slot;
  get diagnostics affected = row_count;
  if affected <> 8 then
    raise exception 'Die acht WM27-Gruppenplätze konnten nicht wiederhergestellt werden.';
  end if;
end $$;
