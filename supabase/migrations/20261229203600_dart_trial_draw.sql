-- Vorübergehende Auslosung für WM27. Die Partien 1 bis 18 sind bereits angelegt.
do $$
declare affected integer;
begin
  -- Tippabgabe und Live-Zähler sperren dieselben Partien vor Schreibzugriffen.
  perform 1 from public.matches
    where tournament_id = 'dart-2027' order by match_no for update;

  if (select count(*) from dart_predictions.roster where tournament_id = 'dart-2027' and active) <> 8 then
    raise exception 'Die aktive WM27-Meldeliste umfasst nicht genau acht Spieler.';
  end if;

  update public.tournament_slots s
  set player_id = draw.player_id, placeholder_name = null
  from (values ('A1','paul'), ('A2','felix'), ('A3','nick'), ('A4','jona'),
               ('B1','ele'), ('B2','ludwig'), ('B3','leon'), ('B4','jonas')) draw(slot,player_id)
  join dart_predictions.roster r on r.tournament_id = 'dart-2027' and r.player_id = draw.player_id and r.active
  where s.tournament_id = r.tournament_id and s.slot = draw.slot
    and s.player_id is null and s.placeholder_name is not null;
  get diagnostics affected = row_count;
  if affected <> 8 then
    raise exception 'Die Auslosung benötigt acht freie Startplätze und die acht gemeldeten Spieler.';
  end if;

  delete from dart_predictions.tips t using public.matches m
  where (t.tournament_id, t.match_no) = (m.tournament_id, m.match_no)
    and m.tournament_id = 'dart-2027' and m.group_code = 'TEST';

  delete from dart_predictions.live_runs r using public.matches m
  where (r.tournament_id, r.match_no) = (m.tournament_id, m.match_no)
    and m.tournament_id = 'dart-2027' and m.group_code = 'TEST';

  delete from public.matches where tournament_id = 'dart-2027' and group_code = 'TEST';
  delete from public.tournament_slots where tournament_id = 'dart-2027' and group_code = 'TEST';
  delete from public.players where id in ('dart-test-nora', 'dart-test-kai', 'dart-test-mina',
    'dart-test-tom', 'dart-test-lea', 'dart-test-ben');
end $$;
