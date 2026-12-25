-- Platzhalter gehören nur zum Startplatz. Bei Besetzung durch einen Spieler entfällt der Platzhalter.
alter table public.tournament_slots add column placeholder_name text
  check (placeholder_name is null or (player_id is null and btrim(placeholder_name) <> ''));

do $$
declare affected integer;
begin
  update public.tournament_slots s
     set placeholder_name = 'Spieler ' || numbered.n
    from (values ('A1',1),('A2',2),('A3',3),('A4',4),
                 ('B1',5),('B2',6),('B3',7),('B4',8)) numbered(slot,n)
   where s.tournament_id = 'dart-2027' and s.slot = numbered.slot
     and s.player_id is null and s.group_rank is null and s.final_rank is null;
  get diagnostics affected = row_count;
  if affected <> 8 then
    raise exception 'Für 2027 wurden nicht genau acht freie Startplätze gefunden.';
  end if;
end $$;
