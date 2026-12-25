-- Die Ausgaben haben eigene Teilnehmer, Rangfolgen und Gewinnziele.
create table public.tournaments (
  id text primary key,
  name text not null,
  season integer not null,
  status text not null check (status in ('planned','active','finished')),
  start_points integer check (start_points > 0),
  unique (name, season)
);

create table public.players (
  id text primary key,
  display_name text not null check (btrim(display_name) <> '')
);

create table public.tournament_slots (
  tournament_id text not null references public.tournaments(id),
  slot text not null,
  group_code text not null,
  player_id text references public.players(id),
  group_rank integer check (group_rank > 0),
  final_rank integer check (final_rank > 0),
  primary key (tournament_id, slot),
  unique (tournament_id, player_id),
  unique (tournament_id, group_code, group_rank),
  unique (tournament_id, final_rank),
  unique (tournament_id, slot, group_code),
  check (player_id is not null or (group_rank is null and final_rank is null))
);

create table public.matches (
  tournament_id text not null references public.tournaments(id),
  match_no integer not null check (match_no > 0),
  stage text not null check (stage in ('group','semifinal','placement','final')),
  group_code text,
  placement integer,
  wins_needed integer not null check (wins_needed > 0),
  slot_a text,
  slot_b text,
  source_a text,
  source_b text,
  legs_a integer,
  legs_b integer,
  primary key (tournament_id, match_no),
  foreign key (tournament_id, slot_a) references public.tournament_slots(tournament_id, slot),
  foreign key (tournament_id, slot_b) references public.tournament_slots(tournament_id, slot),
  foreign key (tournament_id, slot_a, group_code) references public.tournament_slots(tournament_id, slot, group_code),
  foreign key (tournament_id, slot_b, group_code) references public.tournament_slots(tournament_id, slot, group_code),
  check ((stage = 'group') = (group_code is not null)),
  check ((stage = 'placement') = (placement is not null)),
  check (placement >= 3 and placement % 2 = 1),
  check (slot_a <> slot_b and source_a <> source_b),
  check ((stage = 'group' and slot_a is not null and slot_b is not null and source_a is null and source_b is null)
      or (stage <> 'group' and source_a is not null and source_b is not null)),
  check ((legs_a is null and legs_b is null) or
    (legs_a is not null and legs_b is not null and slot_a is not null and slot_b is not null
     and least(legs_a, legs_b) >= 0 and greatest(legs_a, legs_b) = wins_needed and legs_a <> legs_b))
);
create unique index once_per_group on public.matches
  (tournament_id, group_code, least(slot_a,slot_b), greatest(slot_a,slot_b)) where stage = 'group';
create unique index once_per_place on public.matches (tournament_id, placement) where stage = 'placement';

-- Bis zur Freigabe einer Website-Schnittstelle bleiben die Tabellen privat.
alter table public.tournaments enable row level security;
alter table public.players enable row level security;
alter table public.tournament_slots enable row level security;
alter table public.matches enable row level security;
revoke all on public.tournaments, public.players, public.tournament_slots, public.matches
  from public, anon, authenticated;

insert into public.tournaments (id, name, season, status, start_points) values
  ('dart-2026','Kapuziner-Dart-WM',2026,'finished',null),
  ('dart-2027','Kapuziner-Dart-WM',2027,'planned',301);

insert into public.players (id, display_name) values
  ('ele','Ele'), ('jona','Jona'), ('nick','Nick'), ('niggl','Niggl'),
  ('jonas','Jonas'), ('sarhani','Sarhani'), ('felix','Felix');

insert into public.tournament_slots (tournament_id, group_code, slot, player_id, group_rank, final_rank)
select 'dart-2026', 'A', player, player, qualifying, finishing from (values
  ('ele',1,3), ('jona',2,4), ('nick',3,2), ('niggl',4,1),
  ('jonas',5,5), ('sarhani',6,6), ('felix',7,7)
) as archive(player, qualifying, finishing);

insert into public.matches (tournament_id,match_no,stage,group_code,wins_needed,slot_a,slot_b,legs_a,legs_b)
select 'dart-2026', n, 'group', 'A', 2, a, b, x, y from (values
  (1,'sarhani','jona',0,2), (2,'niggl','jonas',2,1), (3,'nick','ele',0,2),
  (4,'felix','sarhani',1,2), (5,'jona','niggl',0,2), (6,'jonas','nick',1,2),
  (7,'ele','felix',2,0), (8,'sarhani','niggl',0,2), (9,'jona','jonas',1,2),
  (10,'nick','felix',2,1), (11,'ele','sarhani',1,2), (12,'niggl','nick',1,2),
  (13,'felix','jona',0,2), (14,'jonas','ele',0,2), (15,'sarhani','nick',0,2),
  (16,'niggl','felix',2,1), (17,'jona','ele',2,1), (18,'sarhani','jonas',0,2),
  (19,'nick','jona',0,2), (20,'ele','niggl',2,1), (21,'felix','jonas',0,2)
) as results(n,a,b,x,y);

-- Quellen bezeichnen den Gruppenrang oder den Ausgang einer Partie derselben Ausgabe.
insert into public.matches (tournament_id,match_no,stage,placement,wins_needed,slot_a,slot_b,source_a,source_b,legs_a,legs_b) values
  ('dart-2026',22,'semifinal',null,3,'nick','jona','rank:A:3','rank:A:2',3,2),
  ('dart-2026',23,'semifinal',null,3,'ele','niggl','rank:A:1','rank:A:4',1,3),
  ('dart-2026',24,'placement',3,2,'jona','ele','loser:22','loser:23',1,2),
  ('dart-2026',25,'final',null,3,'nick','niggl','winner:22','winner:23',1,3);

insert into public.tournament_slots (tournament_id, group_code, slot)
select 'dart-2027', g, g || n from (values ('A'),('B')) groups(g)
cross join generate_series(1,4) numbers(n);

-- Die Nummerierung ist eine Planreferenz und legt keine Spielzeiten fest.
insert into public.matches (tournament_id,match_no,stage,group_code,wins_needed,slot_a,slot_b)
select 'dart-2027', row_number() over (order by a.slot,b.slot), 'group', a.group_code, 2, a.slot, b.slot
from public.tournament_slots a join public.tournament_slots b
  on a.tournament_id=b.tournament_id and a.group_code=b.group_code and a.slot<b.slot
where a.tournament_id='dart-2027';

insert into public.matches (tournament_id,match_no,stage,placement,wins_needed,source_a,source_b) values
  ('dart-2027',13,'semifinal',null,3,'rank:A:1','rank:B:2'),
  ('dart-2027',14,'semifinal',null,3,'rank:B:1','rank:A:2'),
  ('dart-2027',15,'placement',7,2,'rank:A:4','rank:B:4'),
  ('dart-2027',16,'placement',5,2,'rank:A:3','rank:B:3'),
  ('dart-2027',17,'placement',3,2,'loser:13','loser:14'),
  ('dart-2027',18,'final',null,3,'winner:13','winner:14');
