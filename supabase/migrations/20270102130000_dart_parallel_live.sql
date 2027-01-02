-- Zwei Dartscheiben: Bis zu zwei Partien laufen gleichzeitig, jede mit eigenem Stand und eigener Freigabefrist.
drop index dart_predictions.dart_one_live_run;
create unique index dart_one_live_run on dart_predictions.live_runs (tournament_id, match_no) where status = 'active';

do $$
declare
  definition text := pg_get_functiondef(
    'public.dart_live_save(text,text,integer,text[],uuid,integer,text,jsonb,integer)'::regprocedure
  );
  old_check constant text := $old$  if exists (select 1 from dart_predictions.live_runs
             where tournament_id = p_tournament and status = 'active' and run_id <> p_run)
  then return jsonb_build_object('error', 'another_live'); end if;$old$;
  -- Die Turnierzeile ist gesperrt, zwei gleichzeitige Starts sehen sich also gegenseitig.
  new_check constant text := $new$  if exists (select 1 from dart_predictions.live_runs
             where tournament_id = p_tournament and match_no = p_match and status = 'active' and run_id <> p_run)
  then return jsonb_build_object('error', 'conflict'); end if;
  if exists (select 1 from dart_predictions.live_runs
             where tournament_id = p_tournament and status = 'active' and run_id <> p_run
               and (player_a in (a, b) or player_b in (a, b)))
  then return jsonb_build_object('error', 'player_busy'); end if;
  if (select count(*) from dart_predictions.live_runs
      where tournament_id = p_tournament and status = 'active' and run_id <> p_run) >= 2
  then return jsonb_build_object('error', 'another_live'); end if;$new$;
begin
  if length(definition) - length(replace(definition, old_check, '')) <> length(old_check) then
    raise exception 'Die Prüfung auf eine laufende Partie ist in dart_live_save nicht eindeutig vorhanden.';
  end if;
  execute replace(definition, old_check, new_check);
end;
$$;

-- „lives“ enthält die laufenden und gerade beendeten Partien in Nummernfolge, höchstens zwei.
-- „live“ bleibt für das iPhone-Widget und noch geöffnete ältere Seiten bestehen.
create or replace function public.dart_live_snapshot(p_tournament text, p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with access as (select dart_predictions.can_score(p_tournament, p_token) as can_write),
  live_games as (
    select (case when r.publish_at > now() and r.previous_stand is not null then r.previous_stand else r.stand end)
        || jsonb_build_object('id', r.match_no, 'names', array[a.display_name, b.display_name],
          'group', m.group_code, 'round', m.stage, 'placement', m.placement, 'finished', r.status = 'finished') as stand,
      match_no, r.status = 'active' as active, r.started_at, r.finished_at
    from dart_predictions.live_runs r
    join public.matches m using (tournament_id, match_no)
    join public.players a on a.id = r.player_a
    join public.players b on b.id = r.player_b
    where r.tournament_id = p_tournament and p_tournament = 'dart-2027'
      and (r.status = 'active' or r.status = 'finished' and r.finished_at > now() - interval '30 seconds')
    order by (r.status = 'active') desc, r.finished_at desc, r.started_at
    limit 2
  )
  select jsonb_build_object(
    'canWrite', access.can_write,
    'slots', coalesce((
      select jsonb_object_agg(s.slot, p.display_name)
      from public.tournament_slots s join public.players p on p.id = s.player_id
      where s.tournament_id = p_tournament and p_tournament = 'dart-2027'
    ), '{}'::jsonb),
    'fixtures', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.match_no, 'slots', array[m.slot_a, m.slot_b], 'players', array[a.player_id, b.player_id],
        'names', array[pa.display_name, pb.display_name], 'winsNeeded', m.wins_needed,
        'legs', case when m.legs_a is not null then array[m.legs_a, m.legs_b] end,
        'closed', coalesce(m.prediction_closes_at <= now(), false) or m.legs_a is not null,
        'statistics', r.statistics,
        'run', case when access.can_write and r.run_id is not null then jsonb_build_object('id', r.run_id, 'revision', r.revision,
          'starter', r.starter, 'visits', r.visits, 'startedAt', extract(epoch from r.started_at) * 1000,
          'finishedAt', extract(epoch from r.finished_at) * 1000) end
      ) order by m.match_no)
      from public.matches m
      left join public.tournament_slots a on a.tournament_id = m.tournament_id and a.slot = m.slot_a
      left join public.tournament_slots b on b.tournament_id = m.tournament_id and b.slot = m.slot_b
      left join public.players pa on pa.id = a.player_id
      left join public.players pb on pb.id = b.player_id
      left join dart_predictions.live_runs r on r.tournament_id = m.tournament_id and r.match_no = m.match_no
        and r.player_a = a.player_id and r.player_b = b.player_id
        and (r.status = 'finished' or r.status = 'active' and access.can_write)
      where m.tournament_id = p_tournament and p_tournament = 'dart-2027'
    ), '[]'::jsonb),
    'live', (select stand from live_games order by active desc, finished_at desc, started_at limit 1),
    'lives', coalesce((select jsonb_agg(stand order by match_no) from live_games), '[]'::jsonb)
  ) from access;
$$;
