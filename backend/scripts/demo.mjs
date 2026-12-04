// Runs the backend for a live demo: the mock model and its own database, so the board and
// Library start empty and development data is never touched.
//
//   npm run demo            start (creates and migrates the demo database on first run)
//   npm run demo -- --fresh wipe the demo database first, e.g. after a rehearsal
import { spawnSync } from 'node:child_process';
import net from 'node:net';

const DEMO_DATABASE = 'variants_demo';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set; copy .env.example to .env first.');
  process.exit(1);
}

// Checked before the slow build: the usual cause is the dev backend still running.
const port = Number(process.env.PORT ?? 3000);
const portFree = await new Promise((resolve) => {
  const probe = net.createServer();
  probe.once('error', () => resolve(false));
  probe.once('listening', () => probe.close(() => resolve(true)));
  probe.listen(port);
});
if (!portFree) {
  console.error(
    `Port ${port} is already in use, most likely by the dev backend (npm run dev).\n` +
      'Stop it with Ctrl+C in its terminal, then run npm run demo again.',
  );
  process.exit(1);
}

const url = new URL(process.env.DATABASE_URL);
url.pathname = `/${DEMO_DATABASE}`;

// Set on this process: the commands below inherit it, and the server runs in it.
process.env.DATABASE_URL = url.toString();
process.env.GENERATION_PROVIDER = 'mock';

function run(command) {
  const result = spawnSync(command, { stdio: 'inherit', shell: true });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

// The URL above always names the demo database, so --fresh can never wipe development data.
if (process.argv.includes('--fresh')) {
  console.log(`Wiping ${DEMO_DATABASE}...`);
  run('npx prisma migrate reset --force --skip-seed');
} else {
  run('npx prisma migrate deploy');
}

run('npx nest build');

console.log(`Demo backend on database ${DEMO_DATABASE}, mock model.`);
// In this process rather than a child, so stopping the script always stops the server.
await import(new URL('../dist/main.js', import.meta.url).href);
