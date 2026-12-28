-- Meldeliste und Auslosung der Saison 2027 getrennt führen.
create table dart_predictions.roster (
  tournament_id text not null references public.tournaments(id),
  player_id text not null references public.players(id),
  active boolean not null default true,
  primary key (tournament_id, player_id)
);

alter table dart_predictions.roster enable row level security;
revoke all on dart_predictions.roster from public, anon, authenticated;

-- Bereits besetzte Plätze behalten ihren Zugang.
insert into dart_predictions.roster (tournament_id, player_id)
select tournament_id, player_id
from public.tournament_slots
where player_id is not null;

insert into public.players (id, display_name) values
  ('ludwig', 'Ludwig'), ('leon', 'Leon'), ('paul', 'Paul')
on conflict (id) do nothing;

insert into dart_predictions.roster (tournament_id, player_id)
select 'dart-2027', roster.player_id
from (values
  ('ludwig'), ('leon'), ('paul'), ('jona'), ('ele'), ('jonas'), ('felix'), ('nick')
) as roster(player_id)
on conflict (tournament_id, player_id) do nothing;

create function dart_predictions.revoke_roster_sessions()
returns trigger language plpgsql set search_path = '' as $$
begin
  delete from dart_predictions.sessions
  where tournament_id = new.tournament_id and player_id = new.player_id;
  return new;
end;
$$;

revoke all on function dart_predictions.revoke_roster_sessions() from public, anon, authenticated;
create trigger revoke_roster_sessions after update of active on dart_predictions.roster
for each row when (old.active and not new.active) execute function dart_predictions.revoke_roster_sessions();

create or replace function dart_predictions.set_pin(p_tournament text, p_player text, p_pin text)
returns void language plpgsql set search_path = '' as $$
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' or not exists (
    select 1 from dart_predictions.roster
    where tournament_id = p_tournament and player_id = p_player and active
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

create or replace function dart_predictions.session_player(p_tournament text, p_token text)
returns text language sql stable set search_path = '' as $$
  select s.player_id
  from dart_predictions.sessions s
  join dart_predictions.roster roster using (tournament_id, player_id)
  where s.tournament_id = p_tournament
    and roster.active
    and s.expires_at > now()
    and s.token_hash = case when p_token ~ '^[0-9a-f]{64}$' then extensions.digest(p_token, 'sha256') end;
$$;

create or replace function public.dart_prediction_login(p_tournament text, p_player text, p_pin text)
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
  join dart_predictions.roster roster using (tournament_id, player_id)
  where a.tournament_id = p_tournament and a.player_id = p_player and roster.active
  for update of a for share of roster;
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

create or replace function public.dart_prediction_snapshot(p_tournament text, p_token text)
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
      select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.display_name, 'canLogin', roster.active and a.player_id is not null)
                       order by p.display_name, p.id)
      from dart_predictions.roster roster
      join public.players p on p.id = roster.player_id
      left join dart_predictions.accounts a using (tournament_id, player_id)
      where roster.tournament_id = p_tournament
        and (roster.active or exists (
          select 1 from public.tournament_slots slot
          where slot.tournament_id = roster.tournament_id and slot.player_id = roster.player_id
        ) or exists (
          select 1 from dart_predictions.tips tip
          where tip.tournament_id = roster.tournament_id and tip.player_id = roster.player_id
        ))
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
      join dart_predictions.roster using (tournament_id, player_id)
      cross join viewer
      where t.player_a = m.player_a and t.player_b = m.player_b
    ), '[]'::jsonb)
  );
$$;
