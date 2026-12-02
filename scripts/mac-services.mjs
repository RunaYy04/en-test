import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const require = createRequire(path.join(root, 'server/package.json'));
const env = require('dotenv').parse(fs.readFileSync(path.join(root, 'server/.env')));
const local = path.join(root, '.local');
const data = path.join(local, 'postgres');
const pidFile = path.join(local, 'minio.pid');
const devPidFile = path.join(local, 'dev.pid');
const action = process.argv[2];

function run(command, args, options = {}) {
  const result = spawnSync(command, args, {
    encoding: 'utf8',
    ...options,
  });
  if (result.error) throw result.error;
  if (result.status !== 0) {
    throw new Error(result.stderr?.trim() || `${path.basename(command)} failed`);
  }
  return result.stdout.trim();
}

async function portInUse(port) {
  return new Promise((resolve) => {
    const socket = net.connect({ host: '127.0.0.1', port: Number(port) });
    socket.setTimeout(1000);
    const finish = (used) => {
      socket.destroy();
      resolve(used);
    };
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
    socket.once('timeout', () => finish(false));
  });
}

function minioPid(binary) {
  if (!fs.existsSync(pidFile)) return null;
  const pid = Number(fs.readFileSync(pidFile, 'utf8').trim());
  if (!Number.isSafeInteger(pid) || pid <= 0) return null;
  const result = spawnSync('ps', ['-p', String(pid), '-o', 'command='], { encoding: 'utf8' });
  return result.stdout?.trim().startsWith(`${binary} server ${path.join(local, 'minio')} `)
    ? pid
    : null;
}

function devPid() {
  if (!fs.existsSync(devPidFile)) return null;
  const pid = Number(fs.readFileSync(devPidFile, 'utf8').trim());
  if (!Number.isSafeInteger(pid) || pid <= 0) return null;
  const result = spawnSync('ps', ['-p', String(pid), '-o', 'pgid=', '-o', 'command='], { encoding: 'utf8' });
  const cwd = spawnSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8' });
  return result.stdout?.trim().startsWith(`${pid} `) &&
    result.stdout.includes('pnpm') && result.stdout.trim().endsWith(' run all') &&
    cwd.stdout?.split('\n').includes(`n${root.replace(/\/$/, '')}`) ? pid : null;
}

async function startDev() {
  if (!devPid()) {
    for (const port of [8080, 3000, 3001]) {
      if (await portInUse(port)) throw new Error(`Development port ${port} is already occupied.`);
    }
    const log = fs.openSync(path.join(local, 'dev.log'), 'a', 0o600);
    const child = spawn('pnpm', ['run', 'all'], {
      cwd: root,
      detached: true,
      stdio: ['ignore', log, log],
    });
    child.on('error', (error) => { console.error(error.message); process.exitCode = 1; });
    fs.closeSync(log);
    if (!child.pid) throw new Error('Unable to start development servers.');
    fs.writeFileSync(devPidFile, String(child.pid), { mode: 0o600 });
    child.unref();
  }
  const urls = ['http://127.0.0.1:8080/', 'http://127.0.0.1:3000/api/v1/course/list',
    'http://127.0.0.1:3001/ai/v1/prompt/list'];
  for (let attempt = 0; attempt < 60; attempt++) {
    const checks = await Promise.all(urls.map(async (url) => {
      try {
        return (await fetch(url, { signal: AbortSignal.timeout(1000) })).ok;
      } catch { return false; }
    }));
    if (checks.every(Boolean)) {
      console.log('Web, server and AI ready. Open http://localhost:8080/');
      console.log('Development logs: .local/dev.log');
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('Development servers did not become ready. Check .local/dev.log.');
}

function sqlIdentifier(value) {
  return `"${value.replaceAll('"', '""')}"`;
}

function sqlLiteral(value) {
  return `'${value.replaceAll("'", "''")}'`;
}

async function main() {
  if (process.platform !== 'darwin') throw new Error('This command is for macOS.');
  if (!['start', 'dev', 'stop'].includes(action)) throw new Error('Usage: node scripts/mac-services.mjs start|dev|stop');

  const pgBin = path.join(run('brew', ['--prefix', 'postgresql@18']), 'bin');
  const minio = path.join(run('brew', ['--prefix', 'minio']), 'bin/minio');
  const pgCtl = path.join(pgBin, 'pg_ctl');
  const pgRunning = fs.existsSync(path.join(data, 'PG_VERSION')) &&
    spawnSync(pgCtl, ['-D', data, 'status'], { stdio: 'ignore' }).status === 0;
  const pid = minioPid(minio);

  if (action === 'stop') {
    const runningDev = devPid();
    if (runningDev) {
      process.kill(-runningDev, 'SIGTERM');
      fs.rmSync(devPidFile, { force: true });
    }
    if (pid) {
      process.kill(pid, 'SIGTERM');
      fs.rmSync(pidFile, { force: true });
    }
    if (pgRunning) run(pgCtl, ['-D', data, '-m', 'fast', '-w', 'stop']);
    console.log('Project development servers, PostgreSQL and MinIO stopped. Local data is retained.');
    return;
  }

  const urls = [env.DATABASE_URL, env.AI_DATABASE_URL].map((value) => new URL(value));
  const primary = urls[0];
  for (const url of urls) {
    if (!['postgres:', 'postgresql:'].includes(url.protocol) ||
        !['localhost', '127.0.0.1'].includes(url.hostname) ||
        (url.port || '5432') !== (primary.port || '5432') ||
        url.username !== primary.username || url.password !== primary.password) {
      throw new Error('Both database URLs must use the same local PostgreSQL port and credentials.');
    }
  }
  if (!primary.username || !primary.password) throw new Error('Database credentials are missing.');
  if (!['localhost', '127.0.0.1'].includes(env.MINIO_ENDPOINT) || env.MINIO_USE_SSL !== '0') {
    throw new Error('Local MinIO requires a loopback endpoint and MINIO_USE_SSL=0.');
  }

  const pgPort = primary.port || '5432';
  const minioPort = env.MINIO_PORT || '9000';
  if (!pgRunning && await portInUse(pgPort)) throw new Error(`PostgreSQL port ${pgPort} is already occupied.`);
  if (!pid && await portInUse(minioPort)) throw new Error(`MinIO port ${minioPort} is already occupied.`);
  if (!pid && await portInUse(9001)) throw new Error('MinIO console port 9001 is already occupied.');

  fs.mkdirSync(local, { recursive: true, mode: 0o700 });
  if (!fs.existsSync(path.join(data, 'PG_VERSION'))) {
    run(path.join(pgBin, 'initdb'), [
      '-D', data,
      '-U', decodeURIComponent(primary.username),
      '--encoding=UTF8',
      '--locale=en_US.UTF-8',
      '--auth-local=trust',
      '--auth-host=scram-sha-256',
      '--pwfile=/dev/stdin',
    ], { input: `${decodeURIComponent(primary.password)}\n` });
    console.log('Initialized project PostgreSQL data directory.');
  }
  if (!pgRunning) {
    run(pgCtl, [
      '-D', data,
      '-l', path.join(local, 'postgres.log'),
      '-o', `-h 127.0.0.1 -p ${Number(pgPort)}`,
      '-w', 'start',
    ]);
  }

  const psqlArgs = ['-h', '127.0.0.1', '-p', pgPort, '-U', decodeURIComponent(primary.username),
    '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-At'];
  const pgEnv = { ...process.env, PGPASSWORD: decodeURIComponent(primary.password) };
  for (const url of urls) {
    const name = decodeURIComponent(url.pathname.slice(1));
    if (!name) throw new Error('Database name is missing.');
    const exists = run(path.join(pgBin, 'psql'), psqlArgs, {
      env: pgEnv,
      input: `SELECT 1 FROM pg_database WHERE datname = ${sqlLiteral(name)};\n`,
    });
    if (!exists) {
      run(path.join(pgBin, 'psql'), psqlArgs, {
        env: pgEnv,
        input: `CREATE DATABASE ${sqlIdentifier(name)};\n`,
      });
      console.log(`Created database: ${name}`);
    }
  }
  console.log(`PostgreSQL ready at 127.0.0.1:${pgPort}.`);

  if (!pid) {
    const log = fs.openSync(path.join(local, 'minio.log'), 'a', 0o600);
    const child = spawn(minio, [
      'server', path.join(local, 'minio'),
      '--address', `127.0.0.1:${minioPort}`,
      '--console-address', '127.0.0.1:9001',
    ], {
      detached: true,
      stdio: ['ignore', log, log],
      env: {
        ...process.env,
        MINIO_ROOT_USER: env.MINIO_ACCESS_KEY,
        MINIO_ROOT_PASSWORD: env.MINIO_SECRET_KEY,
        MINIO_BROWSER: 'on',
      },
    });
    child.on('error', (error) => { console.error(error.message); process.exitCode = 1; });
    fs.closeSync(log);
    if (!child.pid) throw new Error('Unable to start MinIO.');
    fs.writeFileSync(pidFile, String(child.pid), { mode: 0o600 });
    child.unref();
  }
  for (let attempt = 0; attempt < 30; attempt++) {
    let ready = false;
    try {
      const response = await fetch(`http://127.0.0.1:${minioPort}/minio/health/ready`, {
        signal: AbortSignal.timeout(1000),
      });
      ready = response.ok;
    } catch { /* MinIO may still be starting. */ }
    if (ready) {
      console.log(`MinIO ready at 127.0.0.1:${minioPort}; console at http://127.0.0.1:9001.`);
      if (action === 'dev') await startDev();
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error('MinIO did not become ready. Check .local/minio.log.');
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
