-- WM27 mit neun Spielern: Gruppe A mit fünf, Gruppe B mit vier Plätzen.
-- Die Partien 1 bis 16 folgen der Spielreihenfolge, 17 bis 22 bilden die Finalrunde.
do $$
declare
  affected integer;
  definition text := pg_get_functiondef('dart_predictions.resolve_dart_slot(text,text)'::regprocedure);
  old_complete constant text := 'count(*) = 12 and count(won) = 12';
begin
  -- Dieselbe Sperrreihenfolge wie beim Speichern einer laufenden Partie.
  perform 1 from public.tournaments where id = 'dart-2027' for update;
  perform 1 from public.matches where tournament_id = 'dart-2027' order by match_no for update;

  if exists (select 1 from public.tournament_slots where tournament_id = 'dart-2027' and player_id is not null)
    or exists (select 1 from public.matches where tournament_id = 'dart-2027' and legs_a is not null)
    or exists (select 1 from dart_predictions.tips where tournament_id = 'dart-2027')
    or exists (select 1 from dart_predictions.live_runs where tournament_id = 'dart-2027')
  then raise exception 'WM27 enthält bereits eine Auslosung, Ergebnisse, Tipps oder Spielverläufe.'; end if;

  insert into dart_predictions.roster (tournament_id, player_id) values ('dart-2027', 'niggl')
  on conflict (tournament_id, player_id) do update set active = true;
  if (select count(*) from dart_predictions.roster where tournament_id = 'dart-2027' and active) <> 9 then
    raise exception 'Die aktive WM27-Meldeliste umfasst nicht genau neun Spieler.';
  end if;

  insert into public.tournament_slots (tournament_id, group_code, slot) values ('dart-2027', 'A', 'A5');
  update public.tournament_slots s set placeholder_name = 'Spieler ' || numbered.n
  from (values ('A1',1), ('A2',2), ('A3',3), ('A4',4), ('A5',5),
               ('B1',6), ('B2',7), ('B3',8), ('B4',9)) numbered(slot,n)
  where s.tournament_id = 'dart-2027' and s.slot = numbered.slot;
  get diagnostics affected = row_count;
  if affected <> 9 then raise exception 'Für WM27 wurden nicht genau neun Gruppenplätze gefunden.'; end if;

  delete from public.matches where tournament_id = 'dart-2027';
  insert into public.matches (tournament_id, match_no, stage, group_code, wins_needed, slot_a, slot_b)
  select 'dart-2027', n, 'group', left(a, 1), 2, a, b from (values
    (1,'A1','A2'), (2,'B1','B2'), (3,'A3','A4'), (4,'B3','B4'),
    (5,'A1','A5'), (6,'A2','A3'), (7,'B1','B3'), (8,'A4','A5'),
    (9,'B2','B4'), (10,'A1','A3'), (11,'A2','A4'), (12,'B1','B4'),
    (13,'A3','A5'), (14,'B2','B3'), (15,'A1','A4'), (16,'A2','A5')
  ) as plan(n,a,b);
  insert into public.matches (tournament_id, match_no, stage, placement, wins_needed, source_a, source_b) values
    ('dart-2027',17,'semifinal',null,3,'rank:A:1','rank:B:2'),
    ('dart-2027',18,'semifinal',null,3,'rank:B:1','rank:A:2'),
    ('dart-2027',19,'placement',7,2,'rank:A:4','rank:B:4'),
    ('dart-2027',20,'placement',5,2,'rank:A:3','rank:B:3'),
    ('dart-2027',21,'placement',3,2,'loser:17','loser:18'),
    ('dart-2027',22,'final',null,3,'winner:17','winner:18');

  -- Eine Gruppe ist abgeschlossen, sobald alle ihre Partien ein Ergebnis haben, unabhängig von der Gruppengröße.
  if length(definition) - length(replace(definition, old_complete, '')) <> length(old_complete) then
    raise exception 'Die bisherige Abschlussprüfung der Gruppen ist nicht eindeutig vorhanden.';
  end if;
  execute replace(definition, old_complete, 'count(*) = count(won)');
end $$;
