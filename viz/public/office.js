// 픽셀 사무실 — 탑뷰 32px 타일, 캐릭터·가구 모두 코드로 그린 오리지널 도트
'use strict';

const T = 32, COLS = 30, ROWS = 18, W = COLS * T, H = ROWS * T, S = 2;
const canvas = document.getElementById('office');
canvas.width = W * S; canvas.height = H * S;
const ctx = canvas.getContext('2d');
ctx.imageSmoothingEnabled = false;
const FONT = '"Noto Sans KR", "Malgun Gothic", "Apple SD Gothic Neo", "WenQuanYi Zen Hei", sans-serif';

// ── 팀 정의 ─────────────────────────────────────────
const TEAM = {
  producer: { label: '팀장',     color: '#8e6cc4', hair: '#4a3b35', skin: '#f1c9a5', pants: '#3d3550', style: 'short', acc: 'tie' },
  planner:  { label: '기획팀',   color: '#4a86d9', hair: '#2b2b2b', skin: '#f3d0b0', pants: '#2f3a55', style: 'spiky', acc: '' },
  writer:   { label: '작가팀',   color: '#4caf6a', hair: '#7a4a2a', skin: '#eec3a0', pants: '#35503d', style: 'bob',   acc: 'pencil' },
  designer: { label: '디자인팀', color: '#e0b23a', hair: '#c0603a', skin: '#f3d0b0', pants: '#5a4a2a', style: 'long',  acc: 'beret' },
  editor:   { label: '편집팀',   color: '#e07b39', hair: '#1e1e1e', skin: '#d9a87e', pants: '#4a3426', style: 'short', acc: 'headphones' },
  marketer: { label: '마케팅팀', color: '#e06aa0', hair: '#3b2a20', skin: '#f6d6bd', pants: '#55304a', style: 'pony',  acc: '' },
  reviewer: { label: '검수팀',   color: '#d9534f', hair: '#8a8a8a', skin: '#eec3a0', pants: '#3a2a2a', style: 'short', acc: 'glasses' },
};
const PIPE = ['planner', 'writer', 'designer', 'editor', 'marketer', 'reviewer'];
// 최종 정리(job.mjs finalize)에서 남기는 완료 이벤트만 '완성'으로 센다
const isFinal = (ev) => ev.agent === 'producer' && ev.status === 'done' && /업로드 대기|확인 대기/.test(ev.task || '');
const STATUS_KO = { start: '시작', working: '진행', handoff: '인계', done: '완료', rejected: '반려' };

// 책상 위치 (2칸 책상의 왼쪽 타일). 좌석 = 책상 아래 칸, 전달 지점 = 좌석 왼쪽 칸
const ZONES = {
  planner: { zx: 2, dy: 8 }, writer: { zx: 12, dy: 8 }, designer: { zx: 22, dy: 8 },
  editor: { zx: 2, dy: 13 }, marketer: { zx: 12, dy: 13 }, reviewer: { zx: 22, dy: 13 },
};
const DESKS = { producer: { dx: 3, dy: 2 } };
for (const [k, z] of Object.entries(ZONES)) DESKS[k] = { dx: z.zx + 2, dy: z.dy };
const seatTile = (id) => ({ tx: DESKS[id].dx, ty: DESKS[id].dy + 1 });
const seatPx = (id) => ({ x: DESKS[id].dx * T + 16, y: (DESKS[id].dy + 1) * T - 12 });
const dropTile = (id) => ({ tx: DESKS[id].dx - 1, ty: DESKS[id].dy + 1 });
const tilePx = (t) => ({ x: t.tx * T, y: t.ty * T - 8 });
const SPOTS = { coffee: { tx: 18, ty: 5 }, board: { tx: 14, ty: 4 }, meeting: { tx: 24, ty: 4 } };

// ── 지도 ───────────────────────────────────────────
const blocked = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
const wall = Array.from({ length: ROWS }, () => Array(COLS).fill(false));
const doors = [{ tx: 5, ty: 6 }, { tx: 25, ty: 6 }];
function mark(grid, x, y, w = 1, h = 1, v = true) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) grid[j][i] = v; }
function wallRect(x, y, w, h) { mark(wall, x, y, w, h); mark(blocked, x, y, w, h); }
wallRect(0, 0, COLS, 1); wallRect(0, ROWS - 1, COLS, 1); wallRect(0, 0, 1, ROWS); wallRect(COLS - 1, 0, 1, ROWS);
wallRect(8, 0, 1, 7); wallRect(0, 6, 9, 1);      // 팀장실
wallRect(21, 0, 1, 7); wallRect(21, 6, 9, 1);    // 회의실
for (const d of doors) { mark(wall, d.tx, d.ty, 1, 1, false); mark(blocked, d.tx, d.ty, 1, 1, false); }
mark(blocked, 9, 1, 12, 2);                        // 화이트보드
for (const d of Object.values(DESKS)) mark(blocked, d.dx, d.dy, 2, 1);
mark(blocked, 1, 1, 2, 1);                         // 책장
mark(blocked, 23, 2, 4, 2);                        // 회의 테이블
mark(blocked, 18, 4, 2, 1);                        // 커피 카운터
const PLANTS = [{ tx: 1, ty: 16 }, { tx: 28, ty: 16 }, { tx: 9, ty: 6 }, { tx: 7, ty: 1 }];
for (const p of PLANTS) mark(blocked, p.tx, p.ty);
mark(blocked, 20, 6);                              // 정수기
for (const z of Object.values(ZONES)) mark(blocked, z.zx + 5, z.dy);  // 부서 소품

function bfs(from, to) {
  if (blocked[to.ty]?.[to.tx]) return [];
  const key = (x, y) => y * COLS + x;
  const prev = new Map([[key(from.tx, from.ty), null]]);
  const q = [[from.tx, from.ty]];
  while (q.length) {
    const [x, y] = q.shift();
    if (x === to.tx && y === to.ty) break;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS || blocked[ny][nx] || prev.has(key(nx, ny))) continue;
      prev.set(key(nx, ny), key(x, y)); q.push([nx, ny]);
    }
  }
  if (!prev.has(key(to.tx, to.ty))) return [];
  const out = [];
  for (let k = key(to.tx, to.ty); k !== null; k = prev.get(k)) out.unshift({ tx: k % COLS, ty: Math.floor(k / COLS) });
  return out;
}

// ── 캐릭터 ─────────────────────────────────────────
const now = () => performance.now();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);

class Char {
  constructor(id) {
    this.id = id; this.look = TEAM[id];
    this.home = seatTile(id); this.tile = { ...this.home };
    const p = seatPx(id); this.x = p.x; this.y = p.y;
    this.atHome = true; this.pose = 'sit'; this.dir = 'up';
    this.mode = 'idle'; this.task = '';
    this.queue = []; this.running = false; this.path = []; this.onArrive = null;
    this.carry = null; this.alertUntil = 0; this.sayText = ''; this.sayUntil = 0; this.sayKind = '';
    this.hopStart = 0; this.phase = Math.random() * 1000; this.blinkAt = now() + rand(1500, 4000);
    this.nextIdle = now() + rand(4000, 12000);
  }
  enqueue(fn) { this.queue.push(fn); this.run(); }
  async run() {
    if (this.running) return;
    this.running = true;
    while (this.queue.length) {
      const fn = this.queue.shift();
      try { await fn(this); } catch (e) { console.error(e); }
    }
    this.running = false;
    this.nextIdle = now() + rand(6000, 15000);
  }
  say(text, ms = 1500, kind = '') { this.sayText = text; this.sayUntil = now() + ms; this.sayKind = kind; }
  walkTo(t, finalPx) {
    return new Promise((res) => {
      const pts = bfs(this.tile, t).map((tt) => ({ ...tilePx(tt), tile: tt }));
      if (finalPx) pts.push({ ...finalPx, tile: t });
      if (!pts.length) { res(); return; }
      this.path = pts; this.atHome = false; this.pose = 'walk'; this.onArrive = res;
    });
  }
  async goHome() {
    if (this.atHome) return;
    await this.walkTo(this.home, seatPx(this.id));
    this.atHome = true; this.pose = 'sit'; this.dir = 'up';
  }
  update(dt) {
    if (!this.path.length) return;
    const p = this.path[0];
    const speed = (this.queue.length > 1 ? 2.6 : 1) * 95 * dt / 1000;
    const dx = p.x - this.x, dy = p.y - this.y, dist = Math.hypot(dx, dy);
    this.phase += dt;
    if (dist <= speed) {
      this.x = p.x; this.y = p.y; this.tile = p.tile; this.path.shift();
      if (!this.path.length) { this.pose = 'stand'; const r = this.onArrive; this.onArrive = null; r && r(); }
    } else {
      this.x += dx / dist * speed; this.y += dy / dist * speed;
      this.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    }
  }
}

const chars = {};
for (const id of Object.keys(TEAM)) chars[id] = new Char(id);

// 대기 동작: 커피, 기지개, 보드 보기
const IDLE_ACTS = [
  async (c) => {
    await c.walkTo(SPOTS.coffee); c.dir = 'up'; c.pose = 'stand';
    await wait(1600); c.carry = 'mug'; c.say('커피 한 잔', 1400);
    await wait(900); await c.goHome(); await wait(2500); c.carry = null;
  },
  async (c) => {
    if (!c.atHome) return;
    c.pose = 'stretch'; c.dir = 'down'; c.say('으아…', 1200);
    await wait(1800); c.pose = 'sit'; c.dir = 'up';
  },
  async (c) => {
    await c.walkTo({ tx: Math.round(rand(10, 19)), ty: 3 }); c.dir = 'up'; c.pose = 'stand';
    c.say('보드 확인', 1300); await wait(1800); await c.goHome();
  },
];

// ── 칸반 ───────────────────────────────────────────
const BOARD = { x: 9 * T, y: 4, w: 12 * T, h: 90 };
const COLS_KO = ['대기', '진행', '검수', '완료'];
const cards = new Map();

function applyBoard(ev, animate) {
  if (!ev.job) return;
  let c = cards.get(ev.job);
  if (!c) { c = { id: ev.job, col: 0, dept: null, hold: false, x: null, y: null, tx: 0, ty: 0, at: 0 }; cards.set(ev.job, c); }
  const a = ev.agent, st = ev.status;
  if (a === 'producer') {
    if (isFinal(ev)) { c.col = 3; c.dept = null; c.hold = false; c.final = /확인 대기/.test(ev.task) ? '심의' : '대기'; }
    else if (st === 'rejected') c.hold = true;
  } else if (a === 'reviewer') {
    if (st === 'start' || st === 'working') { c.col = 2; c.dept = 'reviewer'; }
  } else if (PIPE.includes(a) && ['start', 'working', 'rejected'].includes(st)) {
    c.col = 1; c.dept = a;
  }
  c.at = Date.parse(ev.ts) || Date.now();
  layoutBoard(animate);
}

function layoutBoard(animate) {
  const colW = BOARD.w / 4;
  for (let col = 0; col < 4; col++) {
    let list = [...cards.values()].filter((c) => c.col === col).sort((a, b) => b.at - a.at);
    list.forEach((c, i) => {
      c.hidden = i >= 4;
      c.tx = BOARD.x + col * colW + 6; c.ty = BOARD.y + 22 + Math.min(i, 3) * 16;
      if (!animate || c.x === null) { c.x = c.tx; c.y = c.ty; }
    });
    BOARD['more' + col] = Math.max(0, list.length - 4);
  }
}

// ── 이벤트 처리 ────────────────────────────────────
const allEvents = [];
const logEl = document.getElementById('log');

function fmtTime(ts) {
  return new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(new Date(ts));
}
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

function logLine(ev) {
  const li = document.createElement('li');
  const who = TEAM[ev.agent]?.label || ev.agent;
  const extra = ev.to ? ` → ${TEAM[ev.to]?.label || ev.to}` : ev.by ? ` (by ${TEAM[ev.by]?.label || ev.by})` : '';
  li.innerHTML = `<span class="t">${fmtTime(ev.ts)}</span><span class="dot" style="background:${TEAM[ev.agent]?.color || '#888'}"></span>` +
    `<span>${esc(who)}</span><span class="st ${esc(ev.status)}">${STATUS_KO[ev.status] || esc(ev.status)}</span>` +
    `<span>${esc(ev.task)}${esc(extra)}</span>${ev.note ? `<span class="note">· ${esc(ev.note)}</span>` : ''}` +
    (ev.job ? `<span class="note">[${esc(ev.job)}]</span>` : '');
  return li;
}
function addLog(ev) {
  logEl.querySelector('.empty')?.remove();
  logEl.prepend(logLine(ev));
  while (logEl.children.length > 300) logEl.lastChild.remove();
}

const kstDay = (d) => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(d);
function fmtDur(ms) {
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}초`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}분 ${s % 60}초`;
  return `${Math.floor(m / 60)}시간 ${m % 60}분`;
}
function updateStats() {
  const jobs = new Map();
  for (const ev of allEvents) {
    if (!ev.job) continue;
    const j = jobs.get(ev.job) || { first: Date.parse(ev.ts), end: null };
    if (isFinal(ev)) j.end = Date.parse(ev.ts);
    jobs.set(ev.job, j);
  }
  const today = kstDay(new Date());
  const done = [...jobs.values()].filter((j) => j.end);
  const doneToday = done.filter((j) => kstDay(new Date(j.end)) === today);
  const basis = doneToday.length ? doneToday : done;
  document.getElementById('s-today').textContent = `${doneToday.length}편`;
  document.getElementById('s-avg').textContent = basis.length ? fmtDur(basis.reduce((s, j) => s + j.end - j.first, 0) / basis.length) : '-';
  document.getElementById('s-wip').textContent = `${[...jobs.values()].filter((j) => !j.end).length}편`;
  const last = allEvents[allEvents.length - 1];
  document.getElementById('s-last').textContent = last ? fmtTime(last.ts) : '-';
}

const nextOf = (id) => (id === 'producer' ? 'planner' : PIPE[PIPE.indexOf(id) + 1]);

function onLive(ev) {
  allEvents.push(ev); addLog(ev); applyBoard(ev, true); updateStats();
  const c = chars[ev.agent];
  if (!c) return;
  switch (ev.status) {
    case 'start':
    case 'working':
      if (ev.agent === 'producer' && /개설/.test(ev.task)) {
        c.enqueue(async (c) => {
          await c.walkTo(SPOTS.meeting); c.dir = 'up'; c.pose = 'stand';
          c.say('새 작업 회의', 1800); await wait(2000); await c.goHome();
        });
        break;
      }
      c.enqueue(async (c) => { await c.goHome(); c.mode = 'working'; c.task = ev.task; });
      break;
    case 'handoff': {
      const to = chars[ev.to] || chars[nextOf(ev.agent)];
      if (!to) break;
      c.enqueue(async (c) => {
        c.carry = 'paper'; c.say(ev.task, 1400);
        await c.walkTo(dropTile(to.id)); c.dir = 'right'; c.pose = 'stand';
        await wait(500); c.carry = null; c.say('부탁해요', 1200);
        to.say('받았습니다', 1400, 'ok');
        await wait(500); await c.goHome();
      });
      break;
    }
    case 'done':
      c.enqueue(async (c) => {
        await c.goHome(); c.mode = 'idle'; c.task = '';
        c.say('완료!', 1600, 'ok'); c.hopStart = now();
      });
      break;
    case 'rejected': {
      const by = chars[ev.by];
      if (by && by !== c) {
        by.enqueue(async (b) => {
          b.carry = 'red'; await b.walkTo(dropTile(c.id)); b.dir = 'right'; b.pose = 'stand';
          await wait(400); b.carry = null; b.say('반려예요', 1400, 'bad');
          await wait(400); await b.goHome();
        });
      }
      c.enqueue(async (c) => {
        await wait(by && by !== c ? 1500 : 0);
        c.alertUntil = now() + 3200; c.mode = 'idle'; c.task = '';
        c.say(ev.task || '반려', 2200, 'bad');
        await wait(1000); await c.goHome();
      });
      break;
    }
  }
}

function loadHistory(list) {
  allEvents.length = 0; cards.clear();
  logEl.innerHTML = '';
  for (const c of Object.values(chars)) Object.assign(c, { mode: 'idle', task: '', queue: [] });
  const lastByAgent = {};
  for (const ev of list) {
    allEvents.push(ev); applyBoard(ev, false); logEl.prepend(logLine(ev));
    lastByAgent[ev.agent] = ev;
  }
  for (const [id, ev] of Object.entries(lastByAgent)) {
    const c = chars[id];
    if (c && (ev.status === 'start' || ev.status === 'working')) { c.mode = 'working'; c.task = ev.task; }
  }
  if (!list.length) logEl.innerHTML = '<li class="empty">이벤트를 기다리는 중입니다. /produce 를 실행하거나 npm run office:demo 로 데모를 보세요.</li>';
  updateStats();
}

// ── 그리기 도구 ─────────────────────────────────────
const rect = (x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(x, y, w, h); };
function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 255)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
function text(str, x, y, size, color, align = 'left', weight = 600) {
  ctx.font = `${weight} ${size}px ${FONT}`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

// ── 배경 ───────────────────────────────────────────
function inRoom(x, y, r) { return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; }
const ROOM_P = { x: 1, y: 1, w: 7, h: 5 }, ROOM_M = { x: 22, y: 1, w: 7, h: 5 };

function drawFloor() {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const px = x * T, py = y * T;
    let a = '#d9cfbf', b = '#d2c7b5';
    if (inRoom(x, y, ROOM_P)) { a = '#b7a6c9'; b = '#b0a0c2'; }
    else if (inRoom(x, y, ROOM_M)) { a = '#a9c4b6'; b = '#a2bdaf'; }
    rect(px, py, T, T, (x + y) % 2 ? a : b);
    rect(px, py + T - 1, T, 1, 'rgba(0,0,0,0.04)');
  }
  for (const d of doors) rect(d.tx * T + 4, d.ty * T + 6, T - 8, T - 12, '#9c8a72');
  // 부서 러그
  for (const [id, z] of Object.entries(ZONES)) {
    const col = TEAM[id].color;
    const x = z.zx * T, y = (z.dy - 1) * T + 8, w = 6 * T, h = 3 * T + 8;
    ctx.fillStyle = col + '2e'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = col + '99'; ctx.lineWidth = 2; ctx.strokeRect(x + 1, y + 1, w - 2, h - 2);
    rect(x + 6, y + 4, 68, 16, '#2b2633');
    rect(x + 10, y + 9, 6, 6, col);
    text(TEAM[id].label, x + 21, y + 12.5, 10.5, '#fff');
  }
}

function drawWalls() {
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    if (!wall[y][x]) continue;
    const px = x * T, py = y * T;
    rect(px, py, T, T, '#5a4a43');
    rect(px, py, T, 5, '#7a675c');
    rect(px, py + T - 3, T, 3, '#3f332e');
  }
  // 창문 (위쪽 벽)
  for (const x of [2, 4, 6, 23, 25, 27, 1, 28]) {
    if (x === 1 || x === 28) continue;
    rect(x * T + 4, 8, T - 8, 16, '#9fd0ea'); rect(x * T + 4, 8, T - 8, 3, '#d8f0fb'); rect(x * T + 15, 8, 2, 16, '#5a4a43');
  }
  for (const [name, x] of [['팀장실', 1 * T + 6], ['회의실', 22 * T + 6]]) {
    rect(x, 5 * T + 8, 50, 18, '#2b2633'); text(name, x + 25, 5 * T + 17.5, 11, '#fff', 'center', 700);
  }
}

function drawDesk(id, t) {
  const d = DESKS[id], x = d.dx * T, y = d.dy * T;
  const c = chars[id], working = c.mode === 'working';
  rect(x + 2, y + 8, 60, 20, '#a7774a'); rect(x + 2, y + 8, 60, 3, '#c08f5f'); rect(x + 2, y + 26, 60, 4, '#7e5634');
  rect(x + 4, y + 30, 4, 2, '#5e3f25'); rect(x + 56, y + 30, 4, 2, '#5e3f25');
  // 모니터
  rect(x + 19, y - 6, 26, 18, '#262630'); rect(x + 30, y + 12, 4, 4, '#262630'); rect(x + 26, y + 15, 12, 2, '#262630');
  rect(x + 21, y - 4, 22, 13, working ? '#1d3b5c' : '#2f3540');
  if (working) {
    const off = Math.floor(t / 180) % 4;
    for (let i = 0; i < 4; i++) {
      const w = [14, 9, 17, 11][(i + off) % 4];
      rect(x + 23, y - 2 + i * 3, w, 1.5, i % 2 ? '#7fd1ff' : TEAM[id].color);
    }
  }
  rect(x + 22, y + 18, 20, 5, '#d4d4d8'); rect(x + 23, y + 19, 18, 1, '#a9a9b0');
  rect(x + 47, y + 16, 9, 7, '#f4f1ea'); rect(x + 48, y + 17, 7, 1, '#ccc');   // 서류
  if (id === 'producer') { rect(x + 6, y + 14, 8, 8, '#4caf6a'); rect(x + 7, y + 11, 6, 4, '#357a49'); }
  // 의자 좌석
  const s = seatPx(id);
  rect(s.x + 7, s.y + 18, 18, 11, '#3d3a48'); rect(s.x + 8, s.y + 19, 16, 3, '#55516a');
}
function drawChairBack(id) {
  const s = seatPx(id);
  rect(s.x + 6, s.y + 28, 20, 5, '#2c2a36'); rect(s.x + 7, s.y + 28, 18, 1, '#4a465c');
}

function drawProps(t) {
  // 책장
  rect(T + 2, T - 2, 60, 30, '#6b4a2f');
  const books = ['#d9534f', '#4a86d9', '#e0b23a', '#4caf6a', '#8e6cc4', '#e07b39', '#d9534f', '#4a86d9'];
  books.forEach((b, i) => rect(T + 6 + i * 7, T + 2, 5, 11, b));
  books.slice().reverse().forEach((b, i) => rect(T + 6 + i * 7, T + 15, 5, 10, b));
  // 회의 테이블
  rect(23 * T + 2, 2 * T + 4, 4 * T - 4, 2 * T - 8, '#8a6a4a'); rect(23 * T + 2, 2 * T + 4, 4 * T - 4, 4, '#a7845e');
  for (let i = 0; i < 4; i++) rect(23 * T + 10 + i * 32, T + 14, 14, 12, '#4a6a5c');
  rect(23 * T + 40, 2 * T + 24, 20, 14, '#f4f1ea');
  // 커피 카운터
  rect(18 * T, 4 * T + 6, 2 * T, 24, '#7d7f86'); rect(18 * T, 4 * T + 6, 2 * T, 4, '#a3a5ad');
  rect(18 * T + 8, 4 * T - 8, 18, 22, '#2b2b2f'); rect(18 * T + 12, 4 * T - 4, 10, 6, '#45454d');
  rect(18 * T + 22, 4 * T - 5, 2, 2, Math.floor(t / 600) % 2 ? '#ff5a4f' : '#7a2620');
  for (let i = 0; i < 3; i++) rect(19 * T + 6 + i * 8, 4 * T + 12, 6, 7, '#f4f1ea');
  text('커피', 18 * T + 32, 4 * T + 34, 9, '#5a4a43', 'center');
  // 정수기
  rect(20 * T + 8, 6 * T - 10, 16, 36, '#dfe4ea'); rect(20 * T + 10, 6 * T - 18, 12, 12, '#8fd0f5');
  // 화분
  for (const p of PLANTS) {
    const x = p.tx * T, y = p.ty * T;
    rect(x + 10, y + 18, 12, 11, '#a0603a'); rect(x + 9, y + 17, 14, 3, '#b8744a');
    rect(x + 8, y + 6, 6, 12, '#3f8f4f'); rect(x + 16, y + 3, 7, 15, '#4caf6a'); rect(x + 13, y + 9, 5, 9, '#357a49');
  }
  // 부서 소품
  for (const [id, z] of Object.entries(ZONES)) {
    const x = (z.zx + 5) * T, y = z.dy * T, c = TEAM[id].color;
    if (id === 'planner') { rect(x + 3, y - 4, 26, 30, '#b98b5a'); [[6, 0, '#ffe066'], [16, 2, '#8ecbff'], [7, 12, '#ff9fb0'], [17, 14, '#b6f0a8']].forEach(([a, b, k]) => rect(x + a, y + b, 8, 8, k)); }
    if (id === 'writer') { for (let i = 0; i < 5; i++) rect(x + 6 + (i % 2) * 2, y + 22 - i * 5, 20, 5, ['#c0392b', '#2e86c1', '#f1c40f', '#27ae60', '#8e44ad'][i]); }
    if (id === 'designer') { rect(x + 8, y - 2, 4, 30, '#7e5634'); rect(x + 20, y - 2, 4, 30, '#7e5634'); rect(x + 4, y, 24, 18, '#fff'); rect(x + 7, y + 3, 8, 8, c); rect(x + 15, y + 7, 9, 8, '#4a86d9'); }
    if (id === 'editor') { rect(x + 4, y + 4, 24, 18, '#262630'); rect(x + 6, y + 6, 20, 12, '#3a2a20'); for (let i = 0; i < 4; i++) rect(x + 7 + i * 5, y + 8, 3, 8, ['#e07b39', '#4caf6a', '#4a86d9', '#e0b23a'][i]); rect(x + 14, y + 22, 4, 6, '#262630'); }
    if (id === 'marketer') { rect(x + 4, y, 24, 24, '#fff'); [6, 10, 8, 15].forEach((h, i) => rect(x + 7 + i * 5, y + 20 - h, 4, h, c)); rect(x + 4, y + 24, 24, 2, '#999'); }
    if (id === 'reviewer') { rect(x + 6, y + 2, 20, 28, '#8b8f99'); for (let i = 0; i < 3; i++) { rect(x + 8, y + 5 + i * 8, 16, 6, '#a5a9b3'); rect(x + 14, y + 7 + i * 8, 4, 2, '#5a5e66'); } rect(x + 10, y - 4, 10, 6, c); }
  }
}

function drawBoard(t) {
  const { x, y, w, h } = BOARD, colW = w / 4;
  rect(x - 4, y - 2, w + 8, h + 6, '#8a8f99'); rect(x, y, w, h, '#fbfbf7');
  rect(x + 24, y + h + 4, 4, 10, '#6c707a'); rect(x + w - 28, y + h + 4, 4, 10, '#6c707a');
  for (let i = 0; i < 4; i++) {
    const cx = x + i * colW;
    if (i) rect(cx, y + 4, 1, h - 8, '#d6d6d0');
    text(COLS_KO[i], cx + colW / 2, y + 11, 10.5, ['#6c707a', '#4a86d9', '#d9534f', '#3a9a5a'][i], 'center', 800);
    if (BOARD['more' + i]) text(`+${BOARD['more' + i]}`, cx + colW - 8, y + 11, 9, '#999', 'right');
  }
  rect(x + 4, y + 18, w - 8, 1, '#d6d6d0');
  for (const c of cards.values()) {
    if (c.hidden) continue;
    c.x += (c.tx - c.x) * 0.12; c.y += (c.ty - c.y) * 0.12;
    const col = c.dept ? TEAM[c.dept].color : c.col === 3 ? '#3a9a5a' : '#9aa0aa';
    rect(c.x + 1, c.y + 1, colW - 12, 14, 'rgba(0,0,0,0.12)');
    rect(c.x, c.y, colW - 12, 14, c.hold ? '#ffe1df' : c.col === 3 ? '#e8f6ec' : '#fff6c9');
    rect(c.x, c.y, 4, 14, c.hold ? '#d9534f' : col);
    const label = c.hold ? '보류' : c.dept ? TEAM[c.dept].label : c.col === 3 ? (c.final || '대기') : '접수';
    text(c.id.length > 9 ? c.id.slice(-9) : c.id, c.x + 7, c.y + 7.5, 8.5, '#333', 'left', 700);
    text(label, c.x + colW - 15, c.y + 7.5, 8, '#666', 'right', 600);
  }
}

// ── 캐릭터 그리기 (16x16 격자, 1칸 = 2px) ────────────
function drawPerson(c, t) {
  const L = c.look;
  let ox = Math.round(c.x), oy = Math.round(c.y);
  const hopT = (t - c.hopStart) / 600;
  if (hopT >= 0 && hopT < 1) oy -= Math.round(Math.sin(hopT * Math.PI) * 7);
  const pose = c.pose, walking = pose === 'walk';
  const f = walking ? Math.floor(c.phase / 140) % 2 : -1;
  const dir = pose === 'sit' ? 'up' : pose === 'stretch' ? 'down' : c.dir;
  const blink = t > c.blinkAt && t < c.blinkAt + 130;
  if (t > c.blinkAt + 130) c.blinkAt = t + rand(2000, 5000);
  const shirt = L.color, dark = shade(L.color, -0.18);

  ctx.save();
  if (dir === 'left') { ctx.translate(ox + 32, oy); ctx.scale(-1, 1); ox = 0; oy = 0; } else { ctx.translate(0, 0); }
  const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(ox + x * 2, oy + y * 2, w * 2, h * 2); };

  if (pose !== 'sit') { ctx.fillStyle = 'rgba(0,0,0,0.18)'; ctx.beginPath(); ctx.ellipse(ox + 16, oy + 30, 8, 3, 0, 0, Math.PI * 2); ctx.fill(); }

  const hair = L.hair, skin = L.skin;
  const side = dir === 'left' || dir === 'right';

  // 다리
  if (pose !== 'sit') {
    if (side) {
      const a = f === 0 ? 1 : f === 1 ? -1 : 0;
      R(6 + a, 11, 2, 3, L.pants); R(8 - a, 11, 2, 3, shade(L.pants, -0.08));
      R(6 + a, 14, 2, 1, '#2a2222'); R(8 - a, 14, 2, 1, '#2a2222');
    } else {
      const l = f === 0 ? 1 : 0, r = f === 1 ? 1 : 0;
      R(5, 11, 2, 3 - l, L.pants); R(9, 11, 2, 3 - r, L.pants);
      R(5, 14 - l, 2, 1, '#2a2222'); R(9, 14 - r, 2, 1, '#2a2222');
    }
  }
  // 몸통·팔
  if (side) {
    R(5, 7, 6, 4, shirt); R(5, 10, 6, 1, dark);
  } else {
    R(4, 7, 8, 4, shirt); R(4, 10, 8, 1, dark);
    if (dir === 'down') { R(7, 7, 2, 1, shade(L.color, 0.25)); }
  }
  if (pose === 'stretch') {
    R(3, 1, 1, 6, shirt); R(12, 1, 1, 6, shirt); R(3, 0, 1, 1, skin); R(12, 0, 1, 1, skin);
  } else if (pose === 'sit') {
    const tf = c.mode === 'working' ? Math.floor(t / 110) % 2 : 0;
    R(3, 6, 1, 3, shirt); R(12, 6, 1, 3, shirt); R(3, 5 + tf, 1, 1, skin); R(12, 6 - tf, 1, 1, skin);
  } else if (side) {
    const s = f === 0 ? 1 : f === 1 ? -1 : 0;
    R(7 + s, 7, 2, 3, dark); R(7 + s, 10, 2, 1, skin);
  } else {
    const l = f === 0 ? 1 : 0, r = f === 1 ? 1 : 0;
    R(3, 7 + l, 1, 3, shirt); R(12, 7 + r, 1, 3, shirt); R(3, 10 + l, 1, 1, skin); R(12, 10 + r, 1, 1, skin);
  }
  if (L.acc === 'tie' && dir === 'down') { R(7, 8, 2, 3, '#4b2c6e'); }

  // 머리
  if (dir === 'up') {
    R(5, 2, 6, 5, hair); R(4, 4, 1, 1, skin); R(11, 4, 1, 1, skin);
    if (L.style === 'long') R(4, 2, 8, 7, hair);
    if (L.style === 'bob') R(4, 2, 8, 5, hair);
    if (L.style === 'pony') R(7, 7, 2, 3, hair);
    if (L.style === 'spiky') { R(5, 1, 1, 1, hair); R(7, 1, 1, 1, hair); R(9, 1, 1, 1, hair); }
    R(5, 1, 6, 1, hair);
  } else if (side) {
    R(5, 2, 6, 5, skin); R(5, 1, 6, 2, hair); R(5, 2, 2, 4, hair); R(11, 4, 1, 1, skin);
    if (L.style === 'long') R(4, 2, 3, 7, hair);
    if (L.style === 'bob') R(4, 2, 3, 5, hair);
    if (L.style === 'pony') R(3, 3, 2, 3, hair);
    if (L.style === 'spiky') { R(6, 0, 1, 1, hair); R(8, 0, 1, 1, hair); }
    if (!blink) R(9, 4, 1, 1, '#2a2a2a');
    R(9, 5, 1, 1, '#e8a08a');
  } else {
    R(5, 2, 6, 5, skin);
    if (L.style === 'short' || L.style === 'pony') { R(5, 1, 6, 2, hair); R(4, 2, 1, 2, hair); R(11, 2, 1, 2, hair); }
    if (L.style === 'spiky') { R(5, 1, 6, 2, hair); R(4, 2, 1, 2, hair); R(11, 2, 1, 2, hair); R(5, 0, 1, 1, hair); R(7, 0, 1, 1, hair); R(9, 0, 1, 1, hair); }
    if (L.style === 'bob') { R(4, 1, 8, 2, hair); R(4, 3, 1, 4, hair); R(11, 3, 1, 4, hair); }
    if (L.style === 'long') { R(4, 1, 8, 2, hair); R(4, 3, 1, 6, hair); R(11, 3, 1, 6, hair); }
    if (!blink) { R(6, 4, 1, 1, '#2a2a2a'); R(9, 4, 1, 1, '#2a2a2a'); }
    R(7, 6, 2, 1, c.alertUntil > t ? '#9a4a3a' : '#d98a78');
  }
  // 소품
  if (L.acc === 'glasses' && !side && dir === 'down') { R(5, 4, 2, 1, '#333'); R(8, 4, 2, 1, '#333'); R(7, 4, 1, 1, '#333'); if (!blink) { R(6, 4, 1, 1, '#cfe8ff'); R(9, 4, 1, 1, '#cfe8ff'); } }
  if (L.acc === 'glasses' && side) { R(8, 4, 3, 1, '#333'); R(9, 4, 1, 1, '#cfe8ff'); }
  if (L.acc === 'headphones') { if (side) R(6, 2, 2, 3, '#222'); else { R(4, 2, 1, 3, '#222'); R(11, 2, 1, 3, '#222'); } R(5, 0, 6, 1, '#222'); }
  if (L.acc === 'beret') { R(4, 0, 8, 2, '#b23a48'); R(7, -1, 2, 1, '#b23a48'); }
  if (L.acc === 'pencil' && dir === 'down') { R(11, 0, 1, 3, '#f2c94c'); R(11, 0, 1, 1, '#e28c8c'); }

  // 들고 있는 것
  if (c.carry && dir !== 'up') {
    if (c.carry === 'mug') { const mx = side ? 9 : 12; R(mx, 8, 2, 2, '#fff'); R(mx, 8, 2, 1, '#6b3e26'); }
    else {
      const red = c.carry === 'red', px = side ? 8 : 5;
      R(px, 8, side ? 4 : 6, 4, red ? '#ffd6d6' : '#ffffff');
      R(px + 1, 9, side ? 2 : 4, 1, red ? '#d9534f' : '#b8b8b8'); R(px + 1, 10, side ? 2 : 3, 1, red ? '#d9534f' : '#b8b8b8');
    }
  }
  ctx.restore();
}

function drawOverlay(c, t) {
  const cx = Math.round(c.x) + 16, top = Math.round(c.y) - 2;
  if (c.alertUntil > t) {
    const bob = Math.round(Math.sin(t / 120) * 2);
    rect(cx - 5, top - 22 + bob, 10, 16, '#fff'); rect(cx - 4, top - 21 + bob, 8, 14, '#e53935');
    rect(cx - 1, top - 19 + bob, 2, 6, '#fff'); rect(cx - 1, top - 11 + bob, 2, 2, '#fff');
    return;
  }
  let msg = '', kind = '';
  if (c.sayUntil > t) { msg = c.sayText; kind = c.sayKind; }
  else if (c.mode === 'working' && c.task && c.atHome && !c.path.length) { msg = c.task; kind = 'work'; }
  if (!msg) return;
  const label = msg.length > 16 ? msg.slice(0, 15) + '…' : msg;
  ctx.font = `600 10px ${FONT}`;
  const w = Math.ceil(ctx.measureText(label).width) + 12, h = 17;
  let bx = Math.max(4, Math.min(W - w - 4, cx - w / 2)), by = top - h - 6;
  const border = kind === 'bad' ? '#d9534f' : kind === 'ok' ? '#3a9a5a' : '#2b2633';
  rect(bx, by, w, h, border); rect(bx + 1, by + 1, w - 2, h - 2, kind === 'bad' ? '#fff0ef' : kind === 'ok' ? '#effaf2' : '#ffffff');
  rect(cx - 3, by + h - 1, 6, 2, border); rect(cx - 1, by + h + 1, 2, 2, border);
  if (kind === 'work') rect(bx + 4, by + 6, 4, 4, c.look.color);
  text(label, bx + (kind === 'work' ? 11 : 6), by + h / 2 + 0.5, 10, '#222');
}

// ── 루프 ───────────────────────────────────────────
let lastT = now();
function frame(t) {
  const dt = Math.min(64, t - lastT); lastT = t;
  for (const c of Object.values(chars)) {
    c.update(dt);
    if (!c.running && c.mode === 'idle' && t > c.nextIdle) {
      c.enqueue(IDLE_ACTS[Math.floor(Math.random() * IDLE_ACTS.length)]);
    }
  }
  ctx.setTransform(S, 0, 0, S, 0, 0);
  drawFloor(); drawWalls(); drawProps(t); drawBoard(t);
  for (const id of Object.keys(DESKS)) drawDesk(id, t);
  const list = Object.values(chars).sort((a, b) => a.y - b.y);
  for (const c of list) drawPerson(c, t);
  for (const id of Object.keys(DESKS)) drawChairBack(id);
  for (const c of list) drawOverlay(c, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// ── 연결 ───────────────────────────────────────────
const connEl = document.getElementById('conn');

// 기록 재생 모드: 서버 없이 한 파일로 열 때 (npm run office:export 로 생성)
async function startReplay({ channel, events }) {
  document.getElementById('title').innerHTML = `${esc(channel)} <small>쇼츠 제작팀 사무실</small>`;
  const modeEl = document.getElementById('mode');
  modeEl.hidden = false; modeEl.textContent = '실제 제작 기록 재생';
  connEl.textContent = '재생 중'; connEl.className = 'pill live';
  for (;;) {
    loadHistory([]);
    for (let i = 0; i < events.length; i++) {
      const gap = i ? Date.parse(events[i].ts) - Date.parse(events[i - 1].ts) : 0;
      await wait(Math.max(700, Math.min(3000, gap)));
      onLive({ ...events[i], ts: new Date().toISOString() });
    }
    await wait(12000);
  }
}
if (window.OFFICE_EMBED) startReplay(window.OFFICE_EMBED);
else {
fetch('/api/config').then((r) => r.json()).then((cfg) => {
  document.getElementById('title').innerHTML = `${esc(cfg.channel)} <small>쇼츠 제작팀 사무실</small>`;
  document.getElementById('mode').hidden = !cfg.demo;
}).catch(() => {});

function connect() {
  const es = new EventSource('/events');
  es.addEventListener('open', () => { connEl.textContent = '실시간 연결'; connEl.className = 'pill live'; });
  es.addEventListener('history', (e) => loadHistory(JSON.parse(e.data)));
  es.addEventListener('ev', (e) => onLive(JSON.parse(e.data)));
  es.addEventListener('reset', () => loadHistory([]));
  es.addEventListener('error', () => { connEl.textContent = '연결 끊김 · 재시도 중'; connEl.className = 'pill off'; });
}
connect();
}
