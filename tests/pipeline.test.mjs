// 작업 관리·반려·정리·이벤트 기록 흐름 테스트 (임시 폴더에서 실행, 실제 work/ 는 건드리지 않음)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function sandbox() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shorts-test-'));
  for (const d of ['config', 'scripts', '.claude']) fs.cpSync(path.join(REPO, d), path.join(dir, d), { recursive: true });
  const run = (file, args, input) => spawnSync(process.execPath, [path.join(dir, file), ...args],
    { cwd: dir, encoding: 'utf8', input, env: { ...process.env, CLAUDE_PROJECT_DIR: dir } });
  const events = () => fs.readFileSync(path.join(dir, 'state', 'events.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  return { dir, run, events };
}
const touch = (dir, id, files) => files.forEach((f) => fs.writeFileSync(path.join(dir, 'work', id, f), 'x'));
const ALL = ['brief.md', 'script.md', 'storyboard.json', 'thumbnail.png', 'video.mp4', 'meta.json'];

test('이어하기: 산출물 파일로 다음 부서를 정한다', () => {
  const { dir, run } = sandbox();
  const id = run('scripts/job.mjs', ['new', '시험']).stdout.trim();
  assert.match(id, /^\d{6}-\d{2}$/);
  assert.equal(run('scripts/job.mjs', ['next']).stdout.trim(), 'planner');
  touch(dir, id, ['brief.md', 'script.md']);
  assert.equal(run('scripts/job.mjs', ['next']).stdout.trim(), 'designer');
  touch(dir, id, ALL);
  assert.equal(run('scripts/job.mjs', ['next']).stdout.trim(), 'reviewer');
});

test('보류(hold): 운영자 확인 대기면 next=hold, 정리는 거부, 반려 횟수 불변', () => {
  const { dir, run } = sandbox();
  const id = run('scripts/job.mjs', ['new', '시험']).stdout.trim();
  touch(dir, id, ALL);
  fs.writeFileSync(path.join(dir, 'work', id, 'review.md'), 'verdict: hold\nhold_reason: 운영자 수치 확인 대기\n');
  assert.equal(run('scripts/job.mjs', ['next']).stdout.trim(), 'hold');
  assert.notEqual(run('scripts/job.mjs', ['finalize']).status, 0);
  const job = JSON.parse(fs.readFileSync(path.join(dir, 'work', id, 'job.json'), 'utf8'));
  assert.deepEqual(job.rejections, {});
});

test('반려: 해당 부서부터 산출물을 보관하고 2회까지 허용, 3회째 중단(exit 3)', () => {
  const { dir, run } = sandbox();
  const id = run('scripts/job.mjs', ['new', '시험']).stdout.trim();
  for (let i = 1; i <= 3; i++) {
    touch(dir, id, ALL);
    fs.writeFileSync(path.join(dir, 'work', id, 'review.md'), 'verdict: reject\nreject_to: writer\n');
    assert.equal(run('scripts/job.mjs', ['next']).stdout.trim(), 'reject:writer');
    const r = run('scripts/job.mjs', ['reject', id, 'writer', `사유${i}`]);
    assert.equal(r.status, i <= 2 ? 0 : 3);
    assert.ok(fs.existsSync(path.join(dir, 'work', id, 'brief.md')), '앞 부서 산출물은 남아야 함');
    assert.ok(!fs.existsSync(path.join(dir, 'work', id, 'script.md')), '반려 부서 산출물은 보관 폴더로');
    assert.equal(run('scripts/job.mjs', ['next']).stdout.trim(), 'writer');
  }
});

test('정리: 승인 전에는 막고, 심의 필요 편은 준법감시 확인 대기', () => {
  const { dir, run } = sandbox();
  const id = run('scripts/job.mjs', ['new', '시험']).stdout.trim();
  touch(dir, id, ALL);
  fs.writeFileSync(path.join(dir, 'work', id, 'review.md'), 'verdict: reject\nreject_to: writer\n');
  assert.notEqual(run('scripts/job.mjs', ['finalize']).status, 0);
  fs.writeFileSync(path.join(dir, 'work', id, 'review.md'), 'verdict: approve\nneeds_compliance: true\n');
  const out = run('scripts/job.mjs', ['finalize']).stdout.trim();
  const st = JSON.parse(fs.readFileSync(path.join(dir, out, 'status.json'), 'utf8'));
  assert.equal(st.status, '준법감시 확인 대기');
  // 정리 후 반려되면 이전 버전은 업로드 불가 상태로 바뀐다
  run('scripts/job.mjs', ['reject', id, 'writer', '문구 수정']);
  const st2 = JSON.parse(fs.readFileSync(path.join(dir, out, 'status.json'), 'utf8'));
  assert.equal(st2.status, '재작업중(이전 버전)');
  assert.notEqual(run('scripts/upload.mjs', [out, '--confirm', '--compliance-ok']).status, 0);
});

test('훅: 서브에이전트 시작·종료와 산출물 저장을 이벤트로 기록, AI 티 미달이면 재작성 요구', () => {
  const { dir, run, events } = sandbox();
  const id = run('scripts/job.mjs', ['new', '시험']).stdout.trim();
  const hook = '.claude/hooks/team-events.mjs';
  run(hook, [], JSON.stringify({ hook_event_name: 'PreToolUse', tool_name: 'Agent', tool_input: { subagent_type: 'writer', description: 'writer — 대본' } }));
  run(hook, [], JSON.stringify({ hook_event_name: 'SubagentStart', agent_type: 'Explore' }));
  fs.copyFileSync(path.join(REPO, 'tests', 'fixtures', 'ai_2_uniform.md'), path.join(dir, 'work', id, 'script.md'));
  const blocked = run(hook, [], JSON.stringify({ hook_event_name: 'PostToolUse', tool_name: 'Write', cwd: dir, tool_input: { file_path: `work/${id}/script.md` } }));
  assert.equal(JSON.parse(blocked.stdout).decision, 'block');
  run(hook, [], JSON.stringify({ hook_event_name: 'SubagentStop', agent_type: 'writer', last_assistant_message: '끝' }));
  const ev = events().filter((e) => e.agent === 'writer');
  assert.deepEqual(ev.map((e) => e.status), ['start', 'working', 'done']);
  assert.ok(ev.every((e) => e.job === id && e.ts && 'task' in e && 'note' in e));
});

test('업로드: --confirm 없으면 업로드하지 않는다', () => {
  const { dir, run } = sandbox();
  const out = path.join(dir, 'output', 'x');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'video.mp4'), 'x');
  fs.writeFileSync(path.join(out, 'meta.json'), JSON.stringify({ titles: ['제목'], hashtags: ['#a'] }));
  fs.writeFileSync(path.join(out, 'status.json'), JSON.stringify({ id: 'x', status: '업로드 대기' }));
  const r = run('scripts/upload.mjs', ['output/x']);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /업로드하지 않았습니다/);
  fs.writeFileSync(path.join(out, 'status.json'), JSON.stringify({ id: 'x', status: '준법감시 확인 대기', needs_compliance: true }));
  assert.notEqual(run('scripts/upload.mjs', ['output/x', '--confirm']).status, 0);
});

test('카드 디자인: layout 별 HTML 생성, 글자 이스케이프, 팔레트 반영', async () => {
  const { cardHtml } = await import('../scripts/lib/cards.mjs');
  const p = { primary: '#005BC3', accent: '#FFB300', green: '#00AB39', lightgreen: '#62BD19', navy: '#0A2F66', base: '#EEF4FB', text: '#14213D' };
  const ch = { name: '중울산농협', series: '1편' };
  const stat = cardHtml({ layout: 'stat', label: '조합원', value: '??', unit: '명', step: '1/3', source: '출처: 공시' }, p, ch);
  assert.match(stat, /class="chip lab">조합원</);
  assert.equal((stat.match(/<i class="on">/g) || []).length, 1);
  assert.match(stat, /#005BC3/);
  const xss = cardHtml({ layout: 'text', lines: ['<b>&"'] }, p, ch);
  assert.ok(xss.includes('&lt;b&gt;&amp;&quot;') && !xss.includes('<b>&"'));
  for (const layout of ['hook', 'list', 'teaser', 'thumb']) assert.match(cardHtml({ layout, lines: ['가'] }, p, ch), new RegExp(`<body class="${layout}`));
});

test('카드 디자인 glass 테마: 유리 카드 제목과 켜진 카드', async () => {
  const { cardHtml } = await import('../scripts/lib/cards.mjs');
  const p = { primary: '#005BC3', accent: '#FFB300', green: '#00AB39', lightgreen: '#62BD19', navy: '#0A2F66', base: '#EEF4FB', text: '#14213D' };
  const ch = { name: '중울산농협', theme: 'glass', cluster: ['조합원', '사업장', '경제사업'] };
  const html = cardHtml({ layout: 'stat', label: '경제사업 영업수익', value: '약 299억', unit: '원', step: '3/3' }, p, ch);
  assert.match(html, /class="glass on"[^>]*><div class="t"><i><\/i>경제사업</);
  assert.equal((html.match(/class="glass dim"/g) || []).length, 2);
  assert.ok(!html.includes('class="bar"'));
});
