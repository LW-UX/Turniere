-- Scoring-Aufnahmen der WM27 beginnen bei mehr als 100 Punkten Rest.
create or replace function dart_predictions.dart_statistics(shots jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  with ordered as (
    select v.*, row_number() over (partition by v.leg, v.player order by shot.ordinality) as turn,
      sum(v.darts) over (partition by v.leg, v.player) as leg_darts
    from jsonb_array_elements(shots) with ordinality shot
    cross join lateral jsonb_to_record(shot.value) as v(
      leg integer, player integer, starter integer, points integer, darts integer,
      attempts integer, checkout boolean, bust boolean, scoring boolean, trebleless boolean, estimated_trebleless boolean
    )
  ), summary as (
    select coalesce(leg, 0) as leg, player, jsonb_build_object(
      'points', sum(points), 'darts', sum(darts), 'visits', count(*), 'busts', count(*) filter (where bust),
      'firstNinePoints', sum(points) filter (where turn <= 3), 'firstNineDarts', sum(darts) filter (where turn <= 3),
      'highScore', max(points), 'checkouts', count(*) filter (where checkout), 'checkoutPoints', coalesce(sum(points) filter (where checkout), 0),
      'checkouts100', count(*) filter (where checkout and points >= 100),
      'highestCheckout', coalesce(max(points) filter (where checkout), 0), 'bestLeg', min(leg_darts) filter (where checkout),
      'doubleAttempts', coalesce(sum(attempts), 0), 'missingDoubleAttempts', count(*) filter (where attempts is null),
      'legsAgainstThrow', count(*) filter (where checkout and player <> starter),
      'scores100', count(*) filter (where points >= 100), 'scores140', count(*) filter (where points >= 140),
      'scores26OrLess', count(*) filter (where scoring and points <= 26),
      'treblelessVisits', count(*) filter (where scoring and trebleless),
      'treblelessEstimates', count(*) filter (where scoring and estimated_trebleless),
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

create or replace function dart_predictions.dart_run_statistics(start_points integer, starter integer, visits jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  visit jsonb;
  field text;
  ring text;
  total integer;
  thrown integer;
  checkout boolean;
  bust boolean;
  trebleless boolean;
  rest integer[] := array[start_points, start_points];
  leg_number integer := 1;
  leg_starter integer := starter;
  active integer := starter;
  shots jsonb := '[]'::jsonb;
begin
  for visit in select value from jsonb_array_elements(visits) loop
    if visit ? 'fields' then
      total := 0;
      trebleless := true;
      thrown := jsonb_array_length(visit->'fields');
      for field in select jsonb_array_elements_text(visit->'fields') loop
        ring := left(field, 1);
        trebleless := trebleless and field !~ '^T(1[7-9]|20)$';
        total := total + case ring when 'M' then 0
          else substring(field, 2)::integer * case ring when 'D' then 2 when 'T' then 3 else 1 end end;
      end loop;
      checkout := ring = 'D' and total = rest[active + 1];
    else
      total := (visit->>'total')::integer;
      trebleless := total <= 60;
      checkout := visit ? 'checkoutDarts';
      thrown := (visit->>'checkoutDarts')::integer;
    end if;
    bust := rest[active + 1] - total < 2 and not checkout;
    shots := shots || jsonb_build_object('leg', leg_number, 'player', active, 'starter', leg_starter,
      'points', case when bust then 0 else total end, 'darts', case when checkout then thrown else 3 end,
      'attempts', (visit->>'doubleAttempts')::integer, 'checkout', checkout, 'bust', bust,
      'scoring', rest[active + 1] > 100 and not checkout, 'trebleless', trebleless,
      'estimated_trebleless', not (visit ? 'fields'));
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

-- Bereits bestätigte Partien mit vorhandenem Aufnahmeverlauf nachberechnen.
update dart_predictions.live_runs r
set statistics = dart_predictions.dart_run_statistics(t.start_points, r.starter, r.visits)
from public.tournaments t
where t.id = r.tournament_id and r.tournament_id = 'dart-2027' and r.status = 'finished';
