-- Turnierleitung, gemeinsame Dart-Aufnahmen und offizieller Spielstand für 2027.
create table dart_predictions.scorekeepers (
  tournament_id text not null,
  player_id text not null,
  primary key (tournament_id, player_id),
  foreign key (tournament_id, player_id) references dart_predictions.roster on delete cascade
);
insert into dart_predictions.scorekeepers values ('dart-2027', 'ludwig');

create table dart_predictions.live_runs (
  run_id uuid primary key,
  tournament_id text not null,
  match_no integer not null,
  player_a text not null references public.players(id),
  player_b text not null references public.players(id),
  revision integer not null check (revision > 0),
  status text not null check (status in ('active', 'finished', 'cancelled')),
  visits jsonb not null,
  starter integer not null check (starter in (0, 1)),
  stand jsonb not null,
  previous_stand jsonb,
  publish_at timestamptz not null,
  started_at timestamptz not null default clock_timestamp(),
  finished_at timestamptz,
  foreign key (tournament_id, match_no) references public.matches(tournament_id, match_no)
);
create unique index dart_one_live_run on dart_predictions.live_runs (tournament_id) where status = 'active';
create unique index dart_one_finished_run on dart_predictions.live_runs (tournament_id, match_no) where status = 'finished';
alter table dart_predictions.scorekeepers enable row level security;
alter table dart_predictions.live_runs enable row level security;
revoke all on dart_predictions.scorekeepers, dart_predictions.live_runs from public, anon, authenticated;

create function dart_predictions.can_score(tournament text, token text)
returns boolean language sql stable set search_path = '' as $$
  select tournament = 'dart-2027' and exists (
    select 1 from dart_predictions.scorekeepers
    where tournament_id = tournament and player_id = dart_predictions.session_player(tournament, token)
  );
$$;

-- Die Finalrunde verwendet dieselbe Rangfolge wie die Website. Geteilte Plätze bleiben offen.
create function dart_predictions.resolve_dart_slot(tournament text, source text)
returns text language sql stable set search_path = '' as $$
  with input as (select split_part(source, ':', 2) as group_or_match),
  scores as (
    select m.slot_a as slot, m.legs_a as won, m.legs_b as lost
    from public.matches m, input
    where m.tournament_id = tournament and m.group_code = input.group_or_match
    union all
    select m.slot_b, m.legs_b, m.legs_a from public.matches m, input
    where m.tournament_id = tournament and m.group_code = input.group_or_match
  ), totals as (
    select slot, sum(won) as won, sum(won - lost) as difference,
      sum(case when won > lost then case when lost = 0 then 3 else 2 end
               when won = 1 then 1 else 0 end) as points
    from scores group by slot
  ), ranks as (
    select slot, rank() over (order by points desc, difference desc, won desc) as place from totals
  )
  select case when split_part(source, ':', 1) = 'rank' then (
    select case when count(*) = 1 then min(slot) end from ranks
    where place::text = split_part(source, ':', 3)
      and (select count(*) = 12 and count(won) = 12 from scores)
  ) else (
    select case when (m.legs_a > m.legs_b) = (split_part(source, ':', 1) = 'winner') then m.slot_a else m.slot_b end
    from public.matches m, input
    where m.tournament_id = tournament and m.match_no::text = input.group_or_match and m.legs_a is not null
  ) end;
$$;

create function dart_predictions.double_finish(rest integer)
returns boolean language sql immutable set search_path = '' as $$
  select rest between 2 and 40 and rest % 2 = 0 or rest = 50;
$$;

-- Punktzahlen aller einzelnen Darts, inklusive Fehlwurf.
create function dart_predictions.dart_points()
returns integer[] language sql immutable set search_path = '' as $$
  select array(select distinct n * ring from generate_series(1, 20) n cross join generate_series(1, 3) ring)
    || array[0, 25, 50];
$$;

create function dart_predictions.sum_dart_chances(
  remaining integer, total integer, darts integer, checkout boolean, points integer[]
)
returns integer language plpgsql immutable set search_path = '' as $$
declare
  opportunity integer := dart_predictions.double_finish(remaining)::integer;
  hit integer;
  next_chances integer;
  best integer := -1;
begin
  if darts = 1 then
    if checkout then
      if total = remaining and dart_predictions.double_finish(total) then return opportunity; end if;
    elsif total = any(points) and (total <> remaining or total between 1 and 20 or total in (25, 0)
      or total between 3 and 60 and total % 3 = 0) then
      return opportunity;
    end if;
    return -1;
  end if;
  foreach hit in array points loop
    if remaining - hit < 2 or total - hit not between 0 and 60 * (darts - 1) then continue; end if;
    next_chances := dart_predictions.sum_dart_chances(remaining - hit, total - hit, darts - 1, checkout, points);
    if next_chances >= 0 then best := greatest(best, opportunity + next_chances); end if;
    exit when best = darts;
  end loop;
  return best;
end;
$$;

create function dart_predictions.replay_darts(start_points integer, wins_needed integer, starter integer, visits jsonb)
returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  points integer[] := dart_predictions.dart_points();
  totals integer[] := array(select distinct a + b + c from unnest(points) a, unnest(points) b, unnest(points) c);
  visit jsonb;
  field text;
  ring text;
  hit integer;
  thrown integer;
  requested integer;
  chances integer;
  remaining integer;
  left_score integer;
  total integer;
  checkout boolean;
  bust boolean;
  rest integer[] := array[start_points, start_points];
  legs integer[] := array[0, 0];
  leg_starter integer := starter;
  active integer := starter;
begin
  if jsonb_typeof(visits) is distinct from 'array' or pg_column_size(visits) > 65536
    or jsonb_array_length(visits) > 600 then return null; end if;

  for visit in select value from jsonb_array_elements(visits) loop
    if active is null or jsonb_typeof(visit) <> 'object'
      or coalesce(visit->>'doubleAttempts', '') !~ '^[0-3]$'
      or jsonb_typeof(visit->'doubleAttempts') <> 'number' then return null; end if;
    requested := (visit->>'doubleAttempts')::integer;
    remaining := rest[active + 1];
    left_score := remaining;
    checkout := false;
    bust := false;
    chances := 0;
    if visit ? 'fields' then
      if (visit - array['fields', 'doubleAttempts']) <> '{}'::jsonb or jsonb_typeof(visit->'fields') <> 'array'
        or jsonb_array_length(visit->'fields') not between 1 and 3 then return null; end if;
      thrown := 0;
      for field in select jsonb_array_elements_text(visit->'fields') loop
        if checkout or bust or field is null or field !~ '^(MISS|[SD]25|[SDT]([1-9]|1[0-9]|20))$'
          then return null; end if;
        thrown := thrown + 1;
        chances := chances + dart_predictions.double_finish(left_score)::integer;
        ring := left(field, 1);
        hit := case ring when 'M' then 0
                 else substring(field, 2)::integer * case ring when 'D' then 2 when 'T' then 3 else 1 end end;
        left_score := left_score - hit;
        checkout := left_score = 0 and ring = 'D';
        bust := left_score < 2 and not checkout;
      end loop;
      if thrown <> 3 and not (bust or checkout) then return null; end if;
    else
      if (visit - array['total', 'checkoutDarts', 'doubleAttempts']) <> '{}'::jsonb
        or coalesce(visit->>'total', '') !~ '^[0-9]{1,3}$'
        or jsonb_typeof(visit->'total') <> 'number' then return null; end if;
      total := (visit->>'total')::integer;
      if not (total = any(totals)) then return null; end if;
      left_score := remaining - total;
      checkout := visit ? 'checkoutDarts';
      bust := left_score < 2 and not checkout;
      if checkout then
        if left_score <> 0 or coalesce(visit->>'checkoutDarts', '') !~ '^[1-3]$'
          or jsonb_typeof(visit->'checkoutDarts') <> 'number' then return null; end if;
        thrown := (visit->>'checkoutDarts')::integer;
        chances := dart_predictions.sum_dart_chances(remaining, total, thrown, true, points);
      elsif requested > 0 then
        if remaining > 170 then return null; end if;
        if bust then
          select max(dart_predictions.sum_dart_chances(remaining, total, n, false, points))
          into chances from generate_series(1, 3) n;
          -- Wie im Zähler bleibt bei einem Sammelwert ohne exakte Wurffolge der Restscore maßgeblich.
          if chances < 0 then
            select coalesce(4 - min(n), 0) into chances from generate_series(1, 3) n
            where dart_predictions.sum_dart_chances(remaining, remaining, n, true, points) >= 0;
          end if;
        else
          chances := dart_predictions.sum_dart_chances(remaining, total, 3, false, points);
        end if;
      end if;
    end if;
    if requested < checkout::integer or requested > chances then return null; end if;
    if not bust then rest[active + 1] := left_score; end if;
    if checkout then
      legs[active + 1] := legs[active + 1] + 1;
      if legs[active + 1] = wins_needed then
        active := null;
      else
        rest := array[start_points, start_points];
        leg_starter := 1 - leg_starter;
        active := leg_starter;
      end if;
    else
      active := 1 - active;
    end if;
  end loop;
  return jsonb_build_object('rest', rest, 'legs', legs, 'active', active,
    'leg', legs[1] + legs[2] + (active is not null)::integer);
end;
$$;

create function public.dart_live_snapshot(p_tournament text, p_token text)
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
        and (r.status = 'finished' or r.status = 'active' and access.can_write)
      where m.tournament_id = p_tournament and p_tournament = 'dart-2027'
    ), '[]'::jsonb),
    'live', (
      select (case when r.publish_at > now() and r.previous_stand is not null then r.previous_stand else r.stand end)
        || jsonb_build_object('id', r.match_no, 'names', array[a.display_name, b.display_name])
      from dart_predictions.live_runs r
      join public.players a on a.id = r.player_a
      join public.players b on b.id = r.player_b
      where r.tournament_id = p_tournament and p_tournament = 'dart-2027'
        and (r.status = 'active' or r.status = 'finished' and r.finished_at > now() - interval '30 seconds')
      order by (r.status = 'active') desc, r.finished_at desc
      limit 1
    )
  ) from access;
$$;

create function public.dart_live_save(
  p_tournament text, p_token text, p_match integer, p_players text[], p_run uuid,
  p_revision integer, p_status text, p_visits jsonb, p_starter integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  game public.matches%rowtype;
  existing dart_predictions.live_runs%rowtype;
  start_points integer;
  a text;
  b text;
  stand jsonb;
  visible jsonb;
  changed_at timestamptz;
begin
  if not coalesce(dart_predictions.can_score(p_tournament, p_token), false) then
    return jsonb_build_object('error', 'forbidden');
  end if;
  -- Serialisiert Ergebnisse und Startversuche auch zwischen verschiedenen Partien.
  select t.start_points into start_points from public.tournaments t
  where t.id = p_tournament and t.status <> 'finished' for update;
  if start_points is null then return jsonb_build_object('error', 'closed'); end if;
  if p_run is null or p_match is null or p_revision is null or p_revision <= 0
    or p_status is null or p_status not in ('active', 'finished', 'cancelled')
    or p_starter is null or p_starter not in (0, 1)
    or coalesce(array_length(p_players, 1), 0) <> 2
  then return jsonb_build_object('error', 'invalid_score'); end if;

  select * into existing from dart_predictions.live_runs where run_id = p_run;
  if found then
    if existing.tournament_id is distinct from p_tournament or existing.match_no is distinct from p_match
      or array[existing.player_a, existing.player_b] is distinct from p_players
    then return jsonb_build_object('error', 'fixture_changed'); end if;
    if existing.revision = p_revision and existing.status = p_status
      and existing.starter = p_starter and existing.visits = p_visits
    then return jsonb_build_object('saved', true); end if;
    if existing.revision + 1 <> p_revision or existing.status <> 'active' then
      return jsonb_build_object('error', 'conflict');
    end if;
  elsif p_revision <> 1 or p_status <> 'active' or p_visits is distinct from '[]'::jsonb then
    return jsonb_build_object('error', 'conflict');
  end if;

  -- Dieselbe Spielzeile wie die Tippabgabe sperren, bevor der Tippschluss gesetzt wird.
  select * into game from public.matches where tournament_id = p_tournament and match_no = p_match for update;
  if not found or game.legs_a is not null then return jsonb_build_object('error', 'closed'); end if;
  select s.player_id into a from public.tournament_slots s where s.tournament_id = p_tournament and s.slot = game.slot_a for share;
  select s.player_id into b from public.tournament_slots s where s.tournament_id = p_tournament and s.slot = game.slot_b for share;
  if a is null or b is null or array[a, b] is distinct from p_players then return jsonb_build_object('error', 'fixture_changed'); end if;

  if p_status = 'cancelled' then
    if p_visits is distinct from '[]'::jsonb or p_starter <> existing.starter then
      return jsonb_build_object('error', 'invalid_score');
    end if;
    update dart_predictions.live_runs set status = p_status, visits = p_visits, revision = p_revision,
      previous_stand = null where run_id = p_run;
    return jsonb_build_object('saved', true);
  end if;

  if exists (select 1 from dart_predictions.live_runs
             where tournament_id = p_tournament and status = 'active' and run_id <> p_run)
  then return jsonb_build_object('error', 'another_live'); end if;
  stand := dart_predictions.replay_darts(start_points, game.wins_needed, p_starter, p_visits);
  if stand is null or p_status = 'finished' and stand->>'active' is not null then
    return jsonb_build_object('error', 'invalid_score');
  end if;

  changed_at := clock_timestamp();
  visible := case when existing.publish_at > changed_at and existing.previous_stand is not null
                  then existing.previous_stand else existing.stand end;
  if p_status = 'finished' or stand = visible then visible := null; end if;
  insert into dart_predictions.live_runs (run_id, tournament_id, match_no, player_a, player_b,
    revision, status, visits, starter, stand, previous_stand, publish_at, finished_at)
  values (p_run, p_tournament, p_match, a, b, p_revision, p_status, p_visits, p_starter, stand, visible,
    changed_at + case when visible is null then interval '0' else interval '15 seconds' end,
    case when p_status = 'finished' then changed_at end)
  on conflict (run_id) do update set
    revision = excluded.revision, status = excluded.status, visits = excluded.visits, starter = excluded.starter,
    stand = excluded.stand, previous_stand = excluded.previous_stand, publish_at = excluded.publish_at,
    finished_at = excluded.finished_at;

  update public.matches set prediction_closes_at = least(prediction_closes_at, changed_at)
  where tournament_id = p_tournament and match_no = p_match;
  if p_status = 'finished' then
    update public.matches set legs_a = (stand->'legs'->>0)::integer, legs_b = (stand->'legs'->>1)::integer
    where tournament_id = p_tournament and match_no = p_match;
    update public.matches m
    set slot_a = coalesce(m.slot_a, dart_predictions.resolve_dart_slot(p_tournament, m.source_a)),
        slot_b = coalesce(m.slot_b, dart_predictions.resolve_dart_slot(p_tournament, m.source_b))
    where m.tournament_id = p_tournament and m.stage <> 'group' and m.legs_a is null
      and (m.slot_a is null or m.slot_b is null);
  end if;
  return jsonb_build_object('saved', true);
end;
$$;

revoke all on function dart_predictions.can_score(text, text), dart_predictions.resolve_dart_slot(text, text),
  dart_predictions.double_finish(integer), dart_predictions.dart_points(),
  dart_predictions.sum_dart_chances(integer, integer, integer, boolean, integer[]),
  dart_predictions.replay_darts(integer, integer, integer, jsonb),
  public.dart_live_snapshot(text, text), public.dart_live_save(text, text, integer, text[], uuid, integer, text, jsonb, integer)
from public, anon, authenticated;
grant execute on function public.dart_live_snapshot(text, text),
  public.dart_live_save(text, text, integer, text[], uuid, integer, text, jsonb, integer) to anon;
