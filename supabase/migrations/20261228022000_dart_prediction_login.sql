-- Eigenständige Zugangsdaten und Tipps für die Kapuziner-Dart-WM.
create schema dart_predictions;
revoke all on schema dart_predictions from public, anon, authenticated;
create extension if not exists pgcrypto with schema extensions;

alter table public.matches add column prediction_closes_at timestamptz;

create table dart_predictions.accounts (
  tournament_id text not null references public.tournaments(id),
  player_id text not null references public.players(id),
  pin_hash text not null,
  failed_attempts integer not null default 0,
  blocked_until timestamptz,
  primary key (tournament_id, player_id)
);

create table dart_predictions.sessions (
  token_hash bytea primary key,
  tournament_id text not null,
  player_id text not null,
  expires_at timestamptz not null default (now() + interval '90 days'),
  foreign key (tournament_id, player_id) references dart_predictions.accounts on delete cascade
);

create table dart_predictions.tips (
  tournament_id text not null,
  player_id text not null references public.players(id),
  match_no integer not null,
  player_a text not null references public.players(id),
  player_b text not null references public.players(id),
  legs_a integer not null,
  legs_b integer not null,
  primary key (tournament_id, player_id, match_no),
  foreign key (tournament_id, match_no) references public.matches(tournament_id, match_no),
  check (legs_a >= 0 and legs_b >= 0 and legs_a <> legs_b)
);

alter table dart_predictions.accounts enable row level security;
alter table dart_predictions.sessions enable row level security;
alter table dart_predictions.tips enable row level security;
revoke all on all tables in schema dart_predictions from public, anon, authenticated;

-- Nur die Verwaltung darf Codes für tatsächlich besetzte Plätze hinterlegen.
create function dart_predictions.set_pin(p_tournament text, p_player text, p_pin text)
returns void language plpgsql set search_path = '' as $$
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' or not exists (
    select 1 from public.tournament_slots
    where tournament_id = p_tournament and player_id = p_player
  ) then
    raise exception 'Ungültiger Code oder Spieler';
  end if;
  insert into dart_predictions.accounts (tournament_id, player_id, pin_hash)
  values (p_tournament, p_player, extensions.crypt(p_pin, extensions.gen_salt('bf', 10)))
  on conflict (tournament_id, player_id) do update
  set pin_hash = excluded.pin_hash, failed_attempts = 0, blocked_until = null;
  delete from dart_predictions.sessions where tournament_id = p_tournament and player_id = p_player;
end;
$$;

create function dart_predictions.session_player(p_tournament text, p_token text)
returns text language sql stable set search_path = '' as $$
  select s.player_id
  from dart_predictions.sessions s
  join public.tournament_slots slot using (tournament_id, player_id)
  where s.tournament_id = p_tournament
    and s.expires_at > now()
    and s.token_hash = case when p_token ~ '^[0-9a-f]{64}$' then extensions.digest(p_token, 'sha256') end;
$$;

create function public.dart_prediction_login(p_tournament text, p_player text, p_pin text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  account dart_predictions.accounts%rowtype;
  attempts integer;
  token text;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then
    return jsonb_build_object('error', 'invalid');
  end if;
  select a.* into account
  from dart_predictions.accounts a
  join public.tournament_slots slot using (tournament_id, player_id)
  where a.tournament_id = p_tournament and a.player_id = p_player
  for update of a;
  if not found then return jsonb_build_object('error', 'invalid'); end if;
  if account.blocked_until > clock_timestamp() then
    return jsonb_build_object('error', 'blocked');
  end if;
  if extensions.crypt(p_pin, account.pin_hash) <> account.pin_hash then
    attempts := case when account.blocked_until is null then account.failed_attempts + 1 else 1 end;
    update dart_predictions.accounts
    set failed_attempts = attempts,
        blocked_until = case when attempts >= 5 then clock_timestamp() + interval '15 minutes' end
    where tournament_id = p_tournament and player_id = p_player;
    return jsonb_build_object('error', case when attempts >= 5 then 'blocked' else 'invalid' end);
  end if;
  update dart_predictions.accounts set failed_attempts = 0, blocked_until = null
  where tournament_id = p_tournament and player_id = p_player;
  delete from dart_predictions.sessions where tournament_id = p_tournament and player_id = p_player and expires_at <= now();
  token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into dart_predictions.sessions (token_hash, tournament_id, player_id)
  values (extensions.digest(token, 'sha256'), p_tournament, p_player);
  return jsonb_build_object('token', token);
end;
$$;

create function public.dart_prediction_logout(p_tournament text, p_token text)
returns void language sql security definer set search_path = '' as $$
  delete from dart_predictions.sessions
  where tournament_id = p_tournament
    and token_hash = case when p_token ~ '^[0-9a-f]{64}$' then extensions.digest(p_token, 'sha256') end;
$$;

create function public.dart_prediction_snapshot(p_tournament text, p_token text)
returns jsonb language sql stable security definer set search_path = '' as $$
  with viewer as (
    select dart_predictions.session_player(p_tournament, p_token) as id
  ), fixtures as (
    select m.*, a.player_id as player_a, b.player_id as player_b
    from public.matches m
    left join public.tournament_slots a on a.tournament_id = m.tournament_id and a.slot = m.slot_a
    left join public.tournament_slots b on b.tournament_id = m.tournament_id and b.slot = m.slot_b
    where m.tournament_id = p_tournament
  )
  select jsonb_build_object(
    'viewer', (select id from viewer),
    'players', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name, 'canLogin', a.player_id is not null)
                       order by p.display_name, p.id)
      from public.tournament_slots slot
      join public.players p on p.id = slot.player_id
      left join dart_predictions.accounts a using (tournament_id, player_id)
      where slot.tournament_id = p_tournament
    ), '[]'::jsonb),
    'matches', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', m.match_no, 'winsNeeded', m.wins_needed,
        'players', jsonb_build_array(m.player_a, m.player_b),
        'legs', case when m.legs_a is not null then jsonb_build_array(m.legs_a, m.legs_b) end,
        'closed', coalesce(m.prediction_closes_at <= now(), false) or m.legs_a is not null
      ) order by m.match_no)
      from fixtures m
    ), '[]'::jsonb),
    'tips', coalesce((
      select jsonb_agg(jsonb_build_object(
        'player', t.player_id, 'match', t.match_no,
        'score', case when m.legs_a is not null or t.player_id = viewer.id
                      then jsonb_build_array(t.legs_a, t.legs_b) end
      ))
      from dart_predictions.tips t join fixtures m using (tournament_id, match_no)
      join public.tournament_slots slot using (tournament_id, player_id)
      cross join viewer
      where t.player_a = m.player_a and t.player_b = m.player_b
    ), '[]'::jsonb)
  );
$$;

create function public.dart_prediction_save(
  p_tournament text, p_token text, p_match integer, p_player_a text, p_player_b text, p_legs_a integer, p_legs_b integer
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  player text := dart_predictions.session_player(p_tournament, p_token);
  game public.matches%rowtype;
  a text;
  b text;
begin
  if player is null then return jsonb_build_object('error', 'signed_out'); end if;
  select * into game from public.matches where tournament_id = p_tournament and match_no = p_match for share;
  if not found or game.legs_a is not null or game.prediction_closes_at <= clock_timestamp()
    or not exists (select 1 from public.tournaments where id = p_tournament and status <> 'finished')
  then return jsonb_build_object('error', 'closed'); end if;
  select player_id into a from public.tournament_slots where tournament_id = p_tournament and slot = game.slot_a for share;
  select player_id into b from public.tournament_slots where tournament_id = p_tournament and slot = game.slot_b for share;
  if a is null or b is null or a is distinct from p_player_a or b is distinct from p_player_b then
    return jsonb_build_object('error', 'fixture_changed');
  end if;
  if p_legs_a is null or p_legs_b is null or least(p_legs_a, p_legs_b) < 0
    or greatest(p_legs_a, p_legs_b) <> game.wins_needed or p_legs_a = p_legs_b
  then return jsonb_build_object('error', 'invalid_score'); end if;
  insert into dart_predictions.tips (tournament_id, player_id, match_no, player_a, player_b, legs_a, legs_b)
  values (p_tournament, player, p_match, a, b, p_legs_a, p_legs_b)
  on conflict (tournament_id, player_id, match_no) do update
  set player_a = excluded.player_a, player_b = excluded.player_b, legs_a = excluded.legs_a, legs_b = excluded.legs_b;
  return jsonb_build_object('saved', true);
end;
$$;

revoke all on all functions in schema dart_predictions from public, anon, authenticated;
revoke all on function
  public.dart_prediction_login(text, text, text),
  public.dart_prediction_logout(text, text),
  public.dart_prediction_snapshot(text, text),
  public.dart_prediction_save(text, text, integer, text, text, integer, integer)
from public, anon, authenticated;
grant execute on function
  public.dart_prediction_login(text, text, text),
  public.dart_prediction_logout(text, text),
  public.dart_prediction_snapshot(text, text),
  public.dart_prediction_save(text, text, integer, text, text, integer, integer)
to anon;
