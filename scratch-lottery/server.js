/**
 * 송년의 밤 행운 복권 - 추첨 서버 (Google Apps Script)
 *
 * 설치 방법
 * 1. script.google.com 에서 [새 프로젝트]를 만들고, 기본 코드를 모두 지운 뒤 이 파일 전체를 붙여 넣습니다.
 * 2. 아래 ADMIN_PIN 을 진행자만 아는 숫자로 바꾸고 저장합니다.
 * 3. [배포] > [새 배포] > 유형 [웹 앱] 선택
 *    - 다음 사용자 인증 정보로 실행: 나
 *    - 액세스 권한이 있는 사용자: 모든 사용자
 *    [배포]를 누르고 권한을 승인한 뒤, 표시되는 웹 앱 URL(…/exec)을 복사합니다.
 * 4. 복권 진행자 화면의 '추첨 서버 주소'에 그 URL을 붙여 넣습니다.
 *
 * 동작
 * - 게임을 시작하면 서버가 1~N 번호의 배정 순서와 당첨 번호를 무작위로 정해 저장합니다.
 * - 참가자가 이름·소속을 보내면 겹치지 않는 번호를 하나씩 배정합니다(동시 접속은 잠금으로 순서 처리).
 * - 같은 휴대폰이나 같은 이름·소속으로 다시 요청하면 처음 받은 번호를 그대로 돌려줍니다.
 */
const ADMIN_PIN = '0000';

function doGet(e) {
  let out;
  try {
    out = handle_((e && e.parameter) || {});
  } catch (err) {
    out = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function handle_(p) {
  switch (p.a) {
    case 'ping': return { ok: true };
    case 'new': return newGame_(p);
    case 'join': return join_(p);
    case 'status': return status_(p);
    case 'extra': return extra_(p);
  }
  return { ok: false, error: '알 수 없는 요청입니다.' };
}

const props_ = () => PropertiesService.getScriptProperties();
const clean_ = s => String(s || '').replace(/\s+/g, ' ').trim().slice(0, 20);
const key_ = (name, team) => (name + '|' + team).replace(/\s/g, '').toLowerCase();

function checkPin_(p) {
  if (String(p.pin || '') !== String(ADMIN_PIN)) throw new Error('진행자 비밀번호가 맞지 않습니다.');
}

function shuffle_(a) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const t = a[i]; a[i] = a[j]; a[j] = t;
  }
  return a;
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return { ok: false, busy: true, error: '접속이 많습니다. 잠시 후 다시 시도해 주세요.' };
  try { return fn(); } finally { lock.releaseLock(); }
}

function game_() {
  const s = props_().getProperty('game');
  return s ? JSON.parse(s) : null;
}

function claims_() {
  const all = props_().getProperties();
  const list = [];
  for (const k in all) if (k.indexOf('c:') === 0) list.push(JSON.parse(all[k]));
  return list;
}

function newGame_(p) {
  checkPin_(p);
  const n = Math.floor(Number(p.n));
  const w = Math.floor(Number(p.w));
  if (!(n >= 2 && n <= 500)) throw new Error('참가 인원은 2~500명으로 입력해 주세요.');
  if (!(w >= 1 && w < n)) throw new Error('당첨 인원은 1명 이상, 참가 인원보다 적어야 합니다.');
  const nums = () => Array.from({ length: n }, (_, i) => i + 1);
  const order = shuffle_(nums());              // 참가 순서대로 나눠 줄 번호
  const winners = shuffle_(nums()).slice(0, w); // 당첨 번호
  const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) code += ABC[Math.floor(Math.random() * ABC.length)];
  return withLock_(() => {
    props_().deleteAllProperties();
    props_().setProperty('game', JSON.stringify({ code, n, w, order, winners, next: 0, extra: [], at: Date.now() }));
    return { ok: true, code, n, w };
  });
}

function join_(p) {
  const name = clean_(p.name), team = clean_(p.team), dev = String(p.dev || '').slice(0, 40);
  if (!name || !team) return { ok: false, error: '이름과 소속을 입력해 주세요.' };
  return withLock_(() => {
    const g = game_();
    if (!g || g.code !== p.code) return { ok: false, error: '지금 진행 중인 게임이 아닙니다. 카카오톡에 올라온 최신 링크로 들어와 주세요.' };
    const ps = props_();
    const dk = dev && ps.getProperty('d:' + dev);
    if (dk) {
      const c = ps.getProperty('c:' + dk);
      if (c) return Object.assign({ ok: true, again: true }, JSON.parse(c));
    }
    const k = key_(name, team);
    const ex = ps.getProperty('c:' + k);
    if (ex) {
      if (dev) ps.setProperty('d:' + dev, k);
      return Object.assign({ ok: true, again: true }, JSON.parse(ex));
    }
    if (g.next >= g.n) return { ok: false, error: '준비한 복권이 모두 나갔습니다. 진행자에게 알려 주세요.' };
    const no = g.order[g.next];
    g.next++;
    const c = { no, win: g.winners.indexOf(no) >= 0, name, team, t: Date.now() };
    const set = { game: JSON.stringify(g) };
    set['c:' + k] = JSON.stringify(c);
    if (dev) set['d:' + dev] = k;
    ps.setProperties(set);
    return Object.assign({ ok: true }, c);
  });
}

function status_(p) {
  checkPin_(p);
  const g = game_();
  if (!g) return { ok: true, game: null };
  const list = claims_();
  const won = list.filter(c => c.win).sort((a, b) => a.t - b.t);
  const res = { ok: true, code: g.code, n: g.n, w: g.w, joined: g.next, wonCount: won.length, extraCount: g.extra.length };
  if (p.reveal === '1') {
    res.winners = won.map(c => ({ no: c.no, name: c.name, team: c.team }));
    res.extra = g.extra;
    res.unclaimed = g.winners.filter(x => !won.some(c => c.no === x)).length;
  }
  return res;
}

function extra_(p) {
  checkPin_(p);
  return withLock_(() => {
    const g = game_();
    if (!g) return { ok: false, error: '진행 중인 게임이 없습니다.' };
    const pool = claims_().filter(c => !c.win && !g.extra.some(x => x.no === c.no));
    if (!pool.length) return { ok: false, error: '추가로 뽑을 참가자가 없습니다.' };
    const c = pool[Math.floor(Math.random() * pool.length)];
    const pick = { no: c.no, name: c.name, team: c.team };
    g.extra.push(pick);
    props_().setProperty('game', JSON.stringify(g));
    return { ok: true, pick };
  });
}
