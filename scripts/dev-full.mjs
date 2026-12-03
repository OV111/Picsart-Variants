#!/usr/bin/env node
/**
 * One-command local dev: Postgres + backend (watch) + frontend (Vite).
 * Usage: npm run dev:full
 */
import { spawn, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isWindows = process.platform === 'win32';

const COLORS = {
  db: '\x1b[32m',
  api: '\x1b[35m',
  web: '\x1b[36m',
  reset: '\x1b[0m',
};

const children = [];
let shuttingDown = false;

function log(tag, message) {
  const color = COLORS[tag] ?? '';
  const prefix = `${color}[${tag}]${COLORS.reset}`;
  process.stdout.write(`${prefix} ${message}\n`);
}

function pipe(stream, tag) {
  let buffer = '';
  stream.setEncoding('utf8');
  stream.on('data', (chunk) => {
    buffer += chunk;
    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';
    for (const line of lines) log(tag, line);
  });
  stream.on('end', () => {
    if (buffer) log(tag, buffer);
  });
}

function killTree(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  if (isWindows) {
    spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], {
      stdio: 'ignore',
    });
  } else {
    child.kill('SIGTERM');
  }
}

function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  log('db', 'shutting down…');
  for (const child of children) killTree(child);
  process.exitCode = code;
  setTimeout(() => process.exit(code), 600);
}

function start(tag, args, cwd) {
  const child = spawn('npm', args, {
    cwd,
    shell: isWindows,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, FORCE_COLOR: '1' },
  });

  children.push(child);
  pipe(child.stdout, tag);
  pipe(child.stderr, tag);

  child.on('error', (error) => {
    log(tag, `failed to start: ${error.message}`);
    shutdown(1);
  });

  child.on('exit', (code, signal) => {
    if (shuttingDown) return;
    log(tag, `exited (${code ?? signal ?? 'unknown'})`);
    shutdown(code ?? 1);
  });

  return child;
}

function ensureEnv(file, example, label) {
  if (existsSync(file)) return true;
  const hint = existsSync(example)
    ? `copy ${path.relative(root, example)} to ${path.relative(root, file)}`
    : 'create it';
  log('db', `${label} is missing — ${hint}`);
  return false;
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

// 1. Database
log('db', 'starting Postgres…');
const db = spawnSync('docker', ['compose', 'up', '-d', 'postgres'], {
  cwd: root,
  stdio: 'inherit',
  shell: isWindows,
});

if (db.status !== 0) {
  log('db', 'could not start Postgres. Is Docker running?');
  process.exit(db.status ?? 1);
}
log('db', 'Postgres is up on localhost:5433');

// 2. Config check
let ready = true;
ready = ensureEnv(path.join(root, 'backend', '.env'), path.join(root, 'backend', '.env.example'), 'backend/.env') && ready;
ready = ensureEnv(path.join(root, 'frontend', '.env'), path.join(root, 'frontend', '.env.example'), 'frontend/.env') && ready;
if (!ready) {
  log('db', 'fill in the missing env files, then run npm run dev:full again.');
  process.exit(1);
}

// 3. Backend + frontend
log('api', 'starting backend (watch)…');
start('api', ['run', 'start:dev'], path.join(root, 'backend'));

log('web', 'starting frontend…');
start('web', ['run', 'dev'], path.join(root, 'frontend'));

log('db', 'all services launched — API http://localhost:3000 · Web http://localhost:5173');
log('db', 'press Ctrl+C to stop everything');
