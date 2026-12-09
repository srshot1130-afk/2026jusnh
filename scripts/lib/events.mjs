// 이벤트 기록 공통 모듈 — 훅, CLI, (2단계) 사무실 서버가 함께 사용
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = process.env.CLAUDE_PROJECT_DIR
  || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const STATE_DIR = path.join(ROOT, 'state');
export const EVENTS_FILE = path.join(STATE_DIR, 'events.jsonl');
export const CURRENT_JOB_FILE = path.join(STATE_DIR, 'current_job');
export const WORK_DIR = path.join(ROOT, 'work');
export const OUTPUT_DIR = path.join(ROOT, 'output');

// 부서 순서 = 작업 흐름 순서
export const PIPELINE = ['planner', 'writer', 'designer', 'editor', 'marketer', 'reviewer'];
export const TEAM = ['producer', ...PIPELINE];
export const STATUSES = ['start', 'working', 'handoff', 'done', 'rejected'];

export const DEPT_LABEL = {
  producer: '팀장', planner: '기획팀', writer: '작가팀', designer: '디자인팀',
  editor: '편집팀', marketer: '마케팅팀', reviewer: '검수팀',
};

// 부서별 산출물 (이어하기 판단 기준)
export const OUTPUTS = {
  planner: ['brief.md'],
  writer: ['script.md'],
  designer: ['storyboard.json', 'thumbnail.png'],
  editor: ['video.mp4'],
  marketer: ['meta.json'],
  reviewer: ['review.md'],
};

export function nextDept(dept) {
  const i = PIPELINE.indexOf(dept);
  return i >= 0 && i < PIPELINE.length - 1 ? PIPELINE[i + 1] : null;
}

export function currentJob() {
  try { return fs.readFileSync(CURRENT_JOB_FILE, 'utf8').trim() || null; } catch { return null; }
}

export function setCurrentJob(id) {
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.writeFileSync(CURRENT_JOB_FILE, id + '\n');
}

const clip = (s, n) => {
  s = String(s ?? '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

/** events.jsonl 에 한 줄 추가. 필수 키: ts, agent, status, task, note */
export function appendEvent({ agent, status, task = '', note = '', job, to, by }) {
  if (!STATUSES.includes(status)) throw new Error(`알 수 없는 status: ${status}`);
  const ev = {
    ts: new Date().toISOString(),
    agent,
    status,
    task: clip(task, 120),
    note: clip(note, 200),
    job: job ?? currentJob(),
  };
  if (to) ev.to = to;
  if (by) ev.by = by;
  fs.mkdirSync(STATE_DIR, { recursive: true });
  fs.appendFileSync(EVENTS_FILE, JSON.stringify(ev) + '\n');
  return ev;
}
