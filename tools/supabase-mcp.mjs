#!/usr/bin/env node
import { open, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const projectRef = 'xorbetoycdlxmilyqqvj';
const command = process.argv[2] || 'check';
const write = ['apply-migration', 'provision-dart-pins'].includes(command);
const resource = `https://mcp.supabase.com/mcp?project_ref=${projectRef}&read_only=${!write}&features=database,development`;
const tokenFile = join(homedir(), '.config', 'turniere', 'supabase-access-token');

if (!write && !['verify-import', 'verify-live', 'public-live-snapshot', 'status', 'check', 'list-tools', 'list-migrations', 'publishable-keys'].includes(command)) fail('Unbekannter Befehl.');

if (command === 'public-live-snapshot') {
  const config = await readFile(new URL('../js/prediction-config.js', import.meta.url), 'utf8');
  const key = config.match(/const turnierePredictionKey = ("[^"]+");/)?.[1];
  if (!key) fail('Der öffentliche Schlüssel für die Website fehlt.');
  const response = await fetch(`https://${projectRef}.supabase.co/rest/v1/rpc/dart_live_snapshot`, {
    method: 'POST',
    headers: { apikey: JSON.parse(key), 'content-type': 'application/json' },
    body: JSON.stringify({ p_tournament: 'dart-2027', p_token: null })
  });
  if (!response.ok) fail(`Öffentlicher Spielstand nicht verfügbar (HTTP ${response.status}).`);
  console.log(JSON.stringify(await response.json()));
  process.exit(0);
}

let accessToken;
try {
  accessToken = (await readFile(tokenFile, 'utf8')).trim();
} catch {
  fail('Der lokale Supabase-Zugriffsschlüssel fehlt.');
}

let requestId = 0;
let sessionId;

async function rpc(method, params, notification = false) {
  const response = await fetch(resource, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${accessToken}`,
      accept: 'application/json, text/event-stream',
      'content-type': 'application/json',
      ...(sessionId ? { 'mcp-session-id': sessionId } : {})
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      ...(notification ? {} : { id: ++requestId }),
      method,
      ...(params === undefined ? {} : { params })
    })
  });

  if (!response.ok) {
    fail(`Supabase-Verbindung fehlgeschlagen (HTTP ${response.status}).`);
  }

  sessionId ||= response.headers.get('mcp-session-id');
  if (notification || response.status === 202) return null;

  const body = await response.text();
  const dataLine = body.split(/\r?\n/).find((line) => line.startsWith('data:'));
  const message = JSON.parse(dataLine ? dataLine.slice(5).trim() : body);
  if (message.error) {
    fail(command === 'provision-dart-pins' ? 'Supabase konnte die Codes nicht hinterlegen.'
      : message.error.message || 'Supabase-MCP-Fehler.');
  }
  return message.result;
}

function fail(message) {
  console.error(message);
  process.exit(1);
}

if (command === 'status') {
  const response = await fetch(`https://api.supabase.com/v1/projects/${projectRef}`, {
    headers: { authorization: `Bearer ${accessToken}` }
  });
  if (!response.ok) {
    const { message } = await response.json().catch(() => ({}));
    fail(`Projektstatus nicht verfügbar (HTTP ${response.status}). ${message || ''}`);
  }
  const { id, status } = await response.json();
  if (id !== projectRef) fail('Unerwartete Projekt-ID.');
  console.log(id, status);
  process.exit(0);
}

await rpc('initialize', {
  protocolVersion: '2025-03-26',
  capabilities: {},
  clientInfo: { name: 'Codex Turniere', version: '1.0' }
});
await rpc('notifications/initialized', undefined, true);

if (command === 'provision-dart-pins') {
  if (process.argv[3] !== '--approved') fail('Nach Freigabe der Spieler-Zuordnung --approved angeben.');
  const file = join(homedir(), '.config', 'turniere', 'dart-2027-pins.json');
  let codes;
  try {
    const handle = await open(file, 'r');
    try {
      const info = await handle.stat();
      if (!info.isFile() || (info.mode & 0o077) !== 0 || info.uid !== process.getuid()) {
        fail('Die lokale PIN-Datei muss privat sein und dem aktuellen Benutzer gehören.');
      }
      codes = JSON.parse(await handle.readFile('utf8'));
    } finally { await handle.close(); }
  } catch { fail('Die lokale PIN-Datei konnte nicht gelesen werden.'); }
  if (!Array.isArray(codes) || !codes.length || new Set(codes.map(row => row?.player)).size !== codes.length
    || !codes.every(row => typeof row?.player === 'string' && !/[^a-z0-9_-]/.test(row.player) && row.player.length > 0
      && typeof row.pin === 'string' && row.pin.length === 4 && !/[^0-9]/.test(row.pin))) {
    fail('Die PIN-Datei enthält ungültige Zuordnungen.');
  }
  const entries = codes.map(({ player, pin }) => `('${player}', '${pin}')`).join(', ');
  const query = `do $$
    declare entry record; existing_hash text;
    begin
      lock table dart_predictions.accounts in share row exclusive mode;
      for entry in select * from (values ${entries}) as codes(player, pin) loop
        if not exists (select 1 from dart_predictions.roster where tournament_id = 'dart-2027' and player_id = entry.player and active) then
          raise exception 'Teilnehmer nicht in dieser Saison';
        end if;
        select pin_hash into existing_hash from dart_predictions.accounts
          where tournament_id = 'dart-2027' and player_id = entry.player;
        if not found then
          perform dart_predictions.set_pin('dart-2027', entry.player, entry.pin);
        elsif extensions.crypt(entry.pin, existing_hash) <> existing_hash then
          raise exception 'Teilnehmer hat bereits einen anderen Code';
        end if;
      end loop;
    end $$;`;
  try {
    const result = await rpc('tools/call', { name: 'execute_sql', arguments: { query } });
    if (result.isError) fail('Die Codes konnten nicht zugeordnet werden.');
  } catch { fail('Die Verbindung beim Hinterlegen der Codes ist fehlgeschlagen.'); }
  console.log(`${codes.length} Spieler-Codes für 2027 hinterlegt.`);
} else if (command === 'apply-migration') {
  const filename = process.argv[3] || '';
  if (!/^\d{14}_[a-z][a-z0-9_]*\.sql$/.test(filename) || process.argv[4] !== '--approved') {
    fail('Nach Nutzerfreigabe den Migrationsdateinamen und --approved angeben.');
  }
  const query = await readFile(new URL('../supabase/migrations/' + filename, import.meta.url), 'utf8');
  const name = filename.slice(15, -4);
  const result = await rpc('tools/call', { name: 'apply_migration', arguments: { name, query } });
  if (result.isError) fail(result.content[0].text);
  console.log(projectRef, result.content[0].text);
} else if (command === 'verify-import' || command === 'verify-live') {
  const query = command === 'verify-import'
    ? await readFile(new URL('../tests/check-kapuziner.sql', import.meta.url), 'utf8')
    : `with live_functions as (
        select pg_get_functiondef('public.dart_live_save(text,text,integer,text[],uuid,integer,text,jsonb,integer)'::regprocedure) as save,
          pg_get_functiondef('public.dart_live_snapshot(text,text)'::regprocedure) as snapshot
      )
      select (
        select count(*) from public.matches m
        join public.tournament_slots a on a.tournament_id = m.tournament_id and a.slot = m.slot_a
        join public.tournament_slots b on b.tournament_id = m.tournament_id and b.slot = m.slot_b
        where m.tournament_id = 'dart-2027' and m.group_code is distinct from 'TEST'
          and a.player_id is not null and b.player_id is not null
      ) as resolved_fixtures,
        (select count(*) from public.matches where tournament_id = 'dart-2027' and group_code = 'TEST') as test_fixtures,
        (select count(*) from public.tournament_slots where tournament_id = 'dart-2027' and group_code = 'TEST') as test_slots,
        (select count(*) from public.players where starts_with(id, 'dart-test-')) as test_players,
        (select count(*) from dart_predictions.tips where tournament_id = 'dart-2027' and match_no in (91, 92, 93)) as test_tips,
        (select count(*) from dart_predictions.live_runs where tournament_id = 'dart-2027' and match_no in (91, 92, 93)) as test_runs,
        (select count(*) from dart_predictions.tips where tournament_id = 'dart-2027') as wm27_tips,
        (select count(*) from dart_predictions.live_runs where tournament_id = 'dart-2027') as wm27_runs,
        (select count(*) from public.matches
          where tournament_id = 'dart-2027' and legs_a is not null) as wm27_results,
        (select count(*) from public.matches
          where tournament_id = 'dart-2027' and prediction_closes_at is not null) as wm27_tip_deadlines,
        (select count(*) from public.matches
          where tournament_id = 'dart-2027' and stage <> 'group'
            and (slot_a is not null or slot_b is not null)) as wm27_assigned_playoffs,
        (select json_object_agg(s.slot, p.display_name order by s.slot)
          from public.tournament_slots s join public.players p on p.id = s.player_id
          where s.tournament_id = 'dart-2027' and s.group_code in ('A', 'B')) as drawn_slots,
        (select count(*)
          from public.matches m
          join public.tournament_slots a on a.tournament_id = m.tournament_id and a.slot = m.slot_a
          join public.tournament_slots b on b.tournament_id = m.tournament_id and b.slot = m.slot_b
          where m.tournament_id = 'dart-2027' and m.group_code in ('A', 'B')
            and a.player_id is not null and b.player_id is not null and m.legs_a is null
            and (m.prediction_closes_at is null or m.prediction_closes_at > now())) as open_group_fixtures,
        coalesce(has_function_privilege('anon', to_regprocedure('public.dart_live_snapshot(text,text)'), 'EXECUTE'), false) as viewer_can_read_score,
        coalesce(has_table_privilege('anon', to_regclass('dart_predictions.live_runs'), 'SELECT'), false) as viewer_can_read_visits,
        exists (select 1 from information_schema.columns where table_schema = 'dart_predictions'
          and table_name = 'live_runs' and column_name = 'statistics') as aggregated_statistics,
        strpos(save, 'stand := stand || jsonb_build_object(''statistics''') > 0
          and strpos(save, 'stand := stand || jsonb_build_object(''statistics''') < strpos(save, 'visible := case')
          and strpos(save, 'interval ''5 seconds''') > 0
          and strpos(snapshot, 'then r.previous_stand else r.stand end') > 0 as statistics_follow_delayed_stand,
        strpos(save, '''player_busy''') > 0 and strpos(snapshot, '''lives''') > 0 as parallel_live_runs
      from live_functions`;
  const result = await rpc('tools/call', { name: 'execute_sql', arguments: { query } });
  if (result.isError) fail(result.content[0].text);
  console.log(result.content[0].text);
} else if (command === 'list-tools') {
  console.log(JSON.stringify(await rpc('tools/list', {}), null, 2));
} else {
  const name = {
    check: 'list_tables',
    'list-migrations': 'list_migrations',
    'publishable-keys': 'get_publishable_keys'
  }[command];
  const args = command === 'check' ? { schemas: ['public'] } : {};
  const result = await rpc('tools/call', { name, arguments: args });
  if (result.isError) fail(result.content[0].text);
  console.log(projectRef, result.content[0].text);
}
