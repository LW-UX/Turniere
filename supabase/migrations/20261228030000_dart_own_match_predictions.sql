-- Eigene Partien werden aus Fremdtipps gewertet. Offene Fremdtipps bleiben verdeckt.
create or replace function public.dart_prediction_save(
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
  if p_tournament = 'dart-2027' and player in (a, b) then
    return jsonb_build_object('error', 'own_match');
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
  ), foreign_tips as (
    select t.*, m.legs_a as actual_a,
      -- 60 ist durch alle möglichen Gesamtlegzahlen bei zwei und drei Gewinnlegs teilbar.
      60 * t.legs_a / (t.legs_a + t.legs_b) as share_a
    from dart_predictions.tips t join fixtures m using (tournament_id, match_no)
    join dart_predictions.roster using (tournament_id, player_id)
    where t.player_a = m.player_a and t.player_b = m.player_b
      and (p_tournament <> 'dart-2027' or t.player_id not in (m.player_a, m.player_b))
  ), frequencies as (
    select match_no, legs_a, legs_b, share_a, count(*) as votes
    from foreign_tips
    where p_tournament = 'dart-2027' and actual_a is not null
    group by match_no, legs_a, legs_b, share_a
  ), candidates as (
    select *, sum(votes * share_a) over (partition by match_no) as total_share,
      sum(votes) over (partition by match_no) as total_votes
    from frequencies
  ), ranked_automatic_tips as (
    select c.match_no, side.player_id, c.legs_a, c.legs_b,
      row_number() over (
        partition by c.match_no, side.player_id
        order by c.votes desc, abs(c.share_a * c.total_votes - c.total_share),
          ((c.legs_a > c.legs_b) = side.first_player) desc, abs(c.legs_a - c.legs_b)
      ) as rank
    from candidates c join fixtures m using (match_no)
    cross join lateral (values (m.player_a, true), (m.player_b, false)) as side(player_id, first_player)
    join dart_predictions.roster roster on roster.tournament_id = m.tournament_id and roster.player_id = side.player_id
  ), entries as (
    select t.player_id, t.match_no,
      case when t.actual_a is not null or t.player_id = viewer.id then jsonb_build_array(t.legs_a, t.legs_b) end as score,
      false as automatic
    from foreign_tips t cross join viewer
    union all
    select t.player_id, t.match_no, jsonb_build_array(t.legs_a, t.legs_b), true
    from ranked_automatic_tips t
    where t.rank = 1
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
        'player', t.player_id, 'match', t.match_no, 'score', t.score, 'automatic', t.automatic
      ))
      from entries t
    ), '[]'::jsonb)
  );
$$;
