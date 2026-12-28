-- Gewertete Aufnahmen auswerten. Öffentliche Ansichten erhalten aggregierte Kennzahlen.
alter table dart_predictions.live_runs add column statistics jsonb;

create function dart_predictions.dart_statistics(shots jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  with ordered as (
    select v.*, row_number() over (partition by v.leg, v.player order by shot.ordinality) as turn,
      sum(v.darts) over (partition by v.leg, v.player) as leg_darts
    from jsonb_array_elements(shots) with ordinality shot
    cross join lateral jsonb_to_record(shot.value) as v(
      leg integer, player integer, starter integer, points integer, darts integer,
      attempts integer, checkout boolean, bust boolean
    )
  ), summary as (
    select coalesce(leg, 0) as leg, player, jsonb_build_object(
      'points', sum(points), 'darts', sum(darts), 'visits', count(*), 'busts', count(*) filter (where bust),
      'firstNinePoints', sum(points) filter (where turn <= 3), 'firstNineDarts', sum(darts) filter (where turn <= 3),
      'highScore', max(points), 'checkouts', count(*) filter (where checkout), 'checkoutPoints', coalesce(sum(points) filter (where checkout), 0),
      'highestCheckout', coalesce(max(points) filter (where checkout), 0), 'bestLeg', min(leg_darts) filter (where checkout),
      'doubleAttempts', coalesce(sum(attempts), 0), 'missingDoubleAttempts', count(*) filter (where attempts is null),
      'legsAgainstThrow', count(*) filter (where checkout and player <> starter),
      'scores100', count(*) filter (where points >= 100), 'scores140', count(*) filter (where points >= 140),
      'scores26OrLess', count(*) filter (where points <= 26),
      'bands', array[count(*) filter (where points = 180), count(*) filter (where points between 160 and 179),
        count(*) filter (where points between 140 and 159), count(*) filter (where points between 100 and 139),
        count(*) filter (where points between 60 and 99), count(*) filter (where points between 1 and 59),
        count(*) filter (where points = 0)]
    ) as stats
    from ordered group by grouping sets ((leg, player), (player))
  ), sides as (
    select n, jsonb_agg(summary.stats order by player.id) as stats
    from generate_series(0, (select max(leg) from ordered)) n cross join generate_series(0, 1) player(id)
    left join summary on summary.leg = n and summary.player = player.id
    group by n
  )
  select jsonb_build_object('match', (select stats from sides where n = 0),
    'legs', (select jsonb_agg(stats order by n) from sides where n > 0));
$$;

-- Die Schreibfunktion hat den Ablauf bereits geprüft. Die Auswertung zählt die
-- Wertungsdarts und ordnet die Aufnahmen nach Anwurf und Checkouts den Legs zu.
create function dart_predictions.dart_run_statistics(start_points integer, starter integer, visits jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  visit jsonb;
  field text;
  ring text;
  total integer;
  thrown integer;
  checkout boolean;
  bust boolean;
  rest integer[] := array[start_points, start_points];
  leg_number integer := 1;
  leg_starter integer := starter;
  active integer := starter;
  shots jsonb := '[]'::jsonb;
begin
  for visit in select value from jsonb_array_elements(visits) loop
    if visit ? 'fields' then
      total := 0;
      thrown := jsonb_array_length(visit->'fields');
      for field in select jsonb_array_elements_text(visit->'fields') loop
        ring := left(field, 1);
        total := total + case ring when 'M' then 0
          else substring(field, 2)::integer * case ring when 'D' then 2 when 'T' then 3 else 1 end end;
      end loop;
      checkout := ring = 'D' and total = rest[active + 1];
    else
      total := (visit->>'total')::integer;
      checkout := visit ? 'checkoutDarts';
      thrown := (visit->>'checkoutDarts')::integer;
    end if;
    bust := rest[active + 1] - total < 2 and not checkout;
    shots := shots || jsonb_build_object('leg', leg_number, 'player', active, 'starter', leg_starter,
      'points', case when bust then 0 else total end, 'darts', case when checkout then thrown else 3 end,
      'attempts', (visit->>'doubleAttempts')::integer, 'checkout', checkout, 'bust', bust);
    if checkout then
      rest := array[start_points, start_points];
      leg_number := leg_number + 1;
      leg_starter := 1 - leg_starter;
      active := leg_starter;
    else
      if not bust then rest[active + 1] := rest[active + 1] - total; end if;
      active := 1 - active;
    end if;
  end loop;
  return dart_predictions.dart_statistics(shots);
end;
$$;

create function dart_predictions.publish_dart_statistics()
returns trigger language plpgsql set search_path = '' as $$
begin
  update dart_predictions.live_runs r
  set statistics = dart_predictions.dart_run_statistics(t.start_points, new.starter, new.visits)
  from public.tournaments t where r.run_id = new.run_id and t.id = new.tournament_id;
  return null;
end;
$$;

create trigger publish_dart_statistics
after insert or update of status on dart_predictions.live_runs
for each row when (new.tournament_id = 'dart-2027' and new.status = 'finished')
execute function dart_predictions.publish_dart_statistics();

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

revoke all on function dart_predictions.dart_statistics(jsonb),
  dart_predictions.dart_run_statistics(integer, integer, jsonb), dart_predictions.publish_dart_statistics()
from public, anon, authenticated;

-- Bereits bestätigte Partien mit vorhandenem Aufnahmeverlauf nachberechnen.
update dart_predictions.live_runs r
set statistics = dart_predictions.dart_run_statistics(t.start_points, r.starter, r.visits)
from public.tournaments t
where t.id = r.tournament_id and r.tournament_id = 'dart-2027' and r.status = 'finished';
