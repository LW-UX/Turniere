-- Public scores and final results exclude raw visits, including after match completion.
create or replace function public.dart_live_snapshot(p_tournament text, p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with access as (select dart_predictions.can_score(p_tournament, p_token) as can_write)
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
        'run', case when r.run_id is not null then jsonb_build_object('id', r.run_id, 'revision', r.revision,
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
        and access.can_write and r.status in ('active', 'finished')
      where m.tournament_id = p_tournament and p_tournament = 'dart-2027'
    ), '[]'::jsonb),
    'live', (
      select (case when r.publish_at > now() and r.previous_stand is not null then r.previous_stand else r.stand end)
        || jsonb_build_object('id', r.match_no, 'names', array[a.display_name, b.display_name],
          'group', m.group_code, 'round', m.stage, 'placement', m.placement, 'finished', r.status = 'finished')
      from dart_predictions.live_runs r
      join public.matches m using (tournament_id, match_no)
      join public.players a on a.id = r.player_a
      join public.players b on b.id = r.player_b
      where r.tournament_id = p_tournament and p_tournament = 'dart-2027'
        and (r.status = 'active' or r.status = 'finished' and r.finished_at > now() - interval '30 seconds')
      order by (r.status = 'active') desc, r.finished_at desc
      limit 1
    )
  ) from access;
$$;
