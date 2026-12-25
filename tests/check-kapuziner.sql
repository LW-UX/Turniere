-- Nur lesender Abgleich des Erstimports. Bei späteren Planänderungen den Stand berücksichtigen.
select
  (select json_agg(json_build_array(id,season,status,start_points) order by season)
    from public.tournaments where id in ('dart-2026','dart-2027')) as editions,
  (select json_agg(p.display_name order by group_rank) from public.tournament_slots s
    join public.players p on p.id=s.player_id where s.tournament_id='dart-2026') as preliminary,
  (select json_agg(p.display_name order by final_rank) from public.tournament_slots s
    join public.players p on p.id=s.player_id where s.tournament_id='dart-2026') as standings,
  (select json_agg(json_build_array(stage,wins_needed,a.display_name,b.display_name,legs_a,legs_b) order by match_no)
    from public.matches m join public.tournament_slots sa on (sa.tournament_id,sa.slot)=(m.tournament_id,m.slot_a)
    join public.tournament_slots sb on (sb.tournament_id,sb.slot)=(m.tournament_id,m.slot_b)
    join public.players a on a.id=sa.player_id join public.players b on b.id=sb.player_id
    where m.tournament_id='dart-2026') as results,
  (select json_object_agg(slot,placeholder_name order by slot) from public.tournament_slots
    where tournament_id='dart-2027' and player_id is null) as placeholders,
  (select json_agg(slot order by slot) from public.tournament_slots
    where tournament_id='dart-2027' and player_id is null and group_rank is null and final_rank is null) as vacancies,
  (select json_agg(json_build_array(match_no,stage,placement,wins_needed,coalesce(source_a,slot_a),coalesce(source_b,slot_b)) order by match_no)
    from public.matches where tournament_id='dart-2027' and legs_a is null and legs_b is null) as plan,
  (select json_agg(relname order by relname) from pg_class where relnamespace='public'::regnamespace
    and relname in ('tournaments','players','tournament_slots','matches') and relrowsecurity
    and not has_table_privilege('anon',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')
    and not has_table_privilege('authenticated',oid,'SELECT,INSERT,UPDATE,DELETE,TRUNCATE')) as protected_tables;
