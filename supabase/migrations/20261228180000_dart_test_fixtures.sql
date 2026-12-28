-- Temporäre WM27-Testpartien. Die Gruppe TEST gehört nicht zur Turnierwertung.
insert into public.players (id, display_name) values
  ('dart-test-nora', 'Nora'), ('dart-test-kai', 'Kai'),
  ('dart-test-mina', 'Mina'), ('dart-test-tom', 'Tom'),
  ('dart-test-lea', 'Lea'), ('dart-test-ben', 'Ben');

insert into public.tournament_slots (tournament_id, slot, group_code, player_id) values
  ('dart-2027', 'TEST-1', 'TEST', 'dart-test-nora'),
  ('dart-2027', 'TEST-2', 'TEST', 'dart-test-kai'),
  ('dart-2027', 'TEST-3', 'TEST', 'dart-test-mina'),
  ('dart-2027', 'TEST-4', 'TEST', 'dart-test-tom'),
  ('dart-2027', 'TEST-5', 'TEST', 'dart-test-lea'),
  ('dart-2027', 'TEST-6', 'TEST', 'dart-test-ben');

insert into public.matches (tournament_id, match_no, stage, group_code, wins_needed, slot_a, slot_b) values
  ('dart-2027', 91, 'group', 'TEST', 2, 'TEST-1', 'TEST-2'),
  ('dart-2027', 92, 'group', 'TEST', 2, 'TEST-3', 'TEST-4'),
  ('dart-2027', 93, 'group', 'TEST', 2, 'TEST-5', 'TEST-6');
