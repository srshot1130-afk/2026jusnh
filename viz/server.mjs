#!/usr/bin/env node
// 픽셀 사무실 서버 — state/events.jsonl 을 감시해 SSE 로 전송 (외부 패키지 없음)
//   npm run office        → http://localhost:4000
//   npm run office:demo   → 가짜 이벤트 재생 (state/demo-events.jsonl 사용, 실제 기록과 분리)
// 옵션: --port 4000 --host 127.0.0.1 --demo --speed 1
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const PUBLIC = path.join(HERE, 'public');

const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf(`--${name}`);
  return i >= 0 && argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[i + 1] : def;
};
const DEMO = argv.includes('--demo');
const PORT = Number(opt('port', process.env.PORT || 4000));
const HOST = opt('host', process.env.HOST || '127.0.0.1');
const SPEED = Number(opt('speed', process.env.DEMO_SPEED || 1));
const EVENTS_FILE = path.join(ROOT, 'state', DEMO ? 'demo-events.jsonl' : 'events.jsonl');
const HISTORY_LIMIT = 800;

fs.mkdirSync(path.dirname(EVENTS_FILE), { recursive: true });
if (DEMO) fs.writeFileSync(EVENTS_FILE, '');
if (!fs.existsSync(EVENTS_FILE)) fs.writeFileSync(EVENTS_FILE, '');

function channelName() {
  try {
    const y = fs.readFileSync(path.join(ROOT, 'config', 'channel.yaml'), 'utf8');
    return (y.match(/^\s*name:\s*"?([^"\n#]+?)"?\s*(?:#.*)?$/m) || [])[1] || '쇼츠 제작팀';
  } catch { return '쇼츠 제작팀'; }
}

const parseLines = (text) => text.split('\n').filter(Boolean).flatMap((l) => {
  try { return [JSON.parse(l)]; } catch { return []; }
});

// ── 파일 꼬리 읽기 ────────────────────────────────
const clients = new Set();
let offset = fs.statSync(EVENTS_FILE).size;
let partial = '';

function broadcast(event, data) {
  const msg = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
  for (const res of clients) res.write(msg);
}

function poll() {
  let size;
  try { size = fs.statSync(EVENTS_FILE).size; } catch { return; }
  if (size < offset) { // 파일이 비워짐
    offset = 0; partial = '';
    broadcast('reset', {});
  }
  if (size === offset) return;
  const fd = fs.openSync(EVENTS_FILE, 'r');
  const buf = Buffer.alloc(size - offset);
  fs.readSync(fd, buf, 0, buf.length, offset);
  fs.closeSync(fd);
  offset = size;
  const text = partial + buf.toString('utf8');
  const cut = text.lastIndexOf('\n');
  partial = cut >= 0 ? text.slice(cut + 1) : text;
  for (const ev of parseLines(cut >= 0 ? text.slice(0, cut) : '')) broadcast('ev', ev);
}
try { fs.watch(EVENTS_FILE, () => poll()); } catch { /* 감시 불가 환경은 주기 확인으로 대체 */ }
setInterval(poll, 500);

// ── HTTP ─────────────────────────────────────────
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream; charset=utf-8', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    const all = parseLines(fs.readFileSync(EVENTS_FILE, 'utf8'));
    res.write(`event: history\ndata: ${JSON.stringify(all.slice(-HISTORY_LIMIT))}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (url.pathname === '/api/config') {
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ channel: channelName(), demo: DEMO, file: path.relative(ROOT, EVENTS_FILE) }));
    return;
  }
  const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).replace(/^\/+/, '');
  const file = path.resolve(PUBLIC, rel);
  if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
});

setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 15000);

server.listen(PORT, HOST, async () => {
  console.log(`픽셀 사무실: http://localhost:${PORT}${DEMO ? '  (데모 모드)' : ''}`);
  console.log(`이벤트 파일: ${path.relative(ROOT, EVENTS_FILE)}`);
  if (DEMO) {
    const { runDemo } = await import('./demo.mjs');
    runDemo(EVENTS_FILE, { speed: SPEED });
  }
});
