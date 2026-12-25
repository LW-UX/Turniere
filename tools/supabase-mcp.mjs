#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';

const projectRef = 'xorbetoycdlxmilyqqvj';
const command = process.argv[2] || 'check';
const write = command === 'apply-migration';
const resource = `https://mcp.supabase.com/mcp?project_ref=${projectRef}&read_only=${!write}&features=database,development`;
const tokenFile = join(homedir(), '.config', 'turniere', 'supabase-access-token');

if (!['apply-migration', 'verify-import', 'status', 'check', 'list-tools', 'list-migrations', 'publishable-keys'].includes(command)) fail('Unbekannter Lesebefehl.');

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
  if (message.error) fail(message.error.message || 'Supabase-MCP-Fehler.');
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

if (write) {
  const filename = process.argv[3] || '';
  if (!/^\d{14}_[a-z][a-z0-9_]*\.sql$/.test(filename) || process.argv[4] !== '--approved') {
    fail('Nach Nutzerfreigabe den Migrationsdateinamen und --approved angeben.');
  }
  const query = await readFile(new URL('../supabase/migrations/' + filename, import.meta.url), 'utf8');
  const name = filename.slice(15, -4);
  const result = await rpc('tools/call', { name: 'apply_migration', arguments: { name, query } });
  if (result.isError) fail(result.content[0].text);
  console.log(projectRef, result.content[0].text);
} else if (command === 'verify-import') {
  const query = await readFile(new URL('../tests/check-kapuziner.sql', import.meta.url), 'utf8');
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
