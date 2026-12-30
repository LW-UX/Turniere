-- Ergänzt die Aufnahmeverteilung um die exakte Anzahl von Aufnahmen mit 1 bis 26 Punkten.
create or replace function dart_predictions.dart_statistics(shots jsonb)
returns jsonb language sql immutable set search_path = '' as $$
  with ordered as (
    select v.*, row_number() over (partition by v.leg, v.player order by shot.ordinality) as turn,
      sum(v.darts) over (partition by v.leg, v.player) as leg_darts
    from jsonb_array_elements(shots) with ordinality shot
    cross join lateral jsonb_to_record(shot.value) as v(
      leg integer, player integer, starter integer, points integer, darts integer,
      attempts integer, checkout boolean, scoring boolean
    )
  ), summary as (
    select coalesce(leg, 0) as leg, player, jsonb_build_object(
      'points', sum(points), 'darts', sum(darts), 'visits', count(*),
      'firstNinePoints', sum(points) filter (where turn <= 3), 'firstNineDarts', sum(darts) filter (where turn <= 3),
      'highScore', max(points), 'checkouts', count(*) filter (where checkout), 'checkoutPoints', coalesce(sum(points) filter (where checkout), 0),
      'checkouts100', count(*) filter (where checkout and points >= 100),
      'highestCheckout', coalesce(max(points) filter (where checkout), 0), 'bestLeg', min(leg_darts) filter (where checkout),
      'doubleAttempts', coalesce(sum(attempts), 0), 'missingDoubleAttempts', count(*) filter (where attempts is null),
      'legsAgainstThrow', count(*) filter (where checkout and player <> starter),
      'scores100', count(*) filter (where points >= 100), 'scores140', count(*) filter (where points >= 140),
      'scores26OrLess', count(*) filter (where scoring and points <= 26),
      'scores26OrLessScoringOnly', true,
      'visits1To26', count(*) filter (where points between 1 and 26),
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

-- Bereits bestätigte Partien mit vorhandenem Aufnahmeverlauf nachberechnen.
update dart_predictions.live_runs r
set statistics = dart_predictions.dart_run_statistics(t.start_points, r.starter, r.visits)
from public.tournaments t
where t.id = r.tournament_id and r.tournament_id = 'dart-2027' and r.status = 'finished';
