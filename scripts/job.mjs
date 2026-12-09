#!/usr/bin/env node
// 작업(영상 1편) 관리: 생성 · 이어하기 판단 · 반려 · 최종 정리
//   node scripts/job.mjs new "<주제|auto>"      → 새 작업 id 출력, 현재 작업으로 지정
//   node scripts/job.mjs use <id>                → 현재 작업 변경
//   node scripts/job.mjs status [id]             → 진행 상황 JSON
//   node scripts/job.mjs next [id]               → 다음에 일할 부서 이름 (없으면 finalize, 운영자 확인 대기면 hold)
//   node scripts/job.mjs reject <id> <부서> "<사유>"  → 반려 처리 (한도 초과 시 exit 3)
//   node scripts/job.mjs finalize [id]           → output/{날짜}_{id}/ 로 정리, "업로드 대기"
import fs from 'node:fs';
import path from 'node:path';
import {
  WORK_DIR, OUTPUT_DIR, ROOT, PIPELINE, OUTPUTS, DEPT_LABEL,
  currentJob, setCurrentJob, appendEvent,
} from './lib/events.mjs';

const quality = JSON.parse(fs.readFileSync(path.join(ROOT, 'config', 'quality.json'), 'utf8'));
const MAX_REJ = quality.max_rejections_per_dept ?? 2;

const kstDate = (d = new Date()) =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(d); // YYYY-MM-DD
const jobDir = (id) => path.join(WORK_DIR, id);
const jobFile = (id) => path.join(jobDir(id), 'job.json');
const readJob = (id) => JSON.parse(fs.readFileSync(jobFile(id), 'utf8'));
const writeJob = (j) => fs.writeFileSync(jobFile(j.id), JSON.stringify(j, null, 2) + '\n');
const fail = (msg, code = 1) => { console.error(msg); process.exit(code); };

function resolveId(id) {
  id = id || currentJob();
  if (!id) fail('현재 작업이 없습니다. job.mjs new 로 먼저 만드세요.');
  if (!fs.existsSync(jobFile(id))) fail(`작업을 찾을 수 없습니다: ${id}`);
  return id;
}

export function reviewVerdict(id) {
  const f = path.join(jobDir(id), 'review.md');
  if (!fs.existsSync(f)) return null;
  const t = fs.readFileSync(f, 'utf8');
  const verdict = (t.match(/^verdict:\s*(approve|reject|hold)/mi) || [])[1]?.toLowerCase() ?? null;
  const rejectTo = (t.match(/^reject_to:\s*([a-z]+)/mi) || [])[1] ?? null;
  return { verdict, rejectTo };
}

function computeNext(id) {
  const dir = jobDir(id);
  for (const dept of PIPELINE) {
    const missing = OUTPUTS[dept].filter((f) => !fs.existsSync(path.join(dir, f)));
    if (missing.length) return { next: dept, missing };
  }
  const r = reviewVerdict(id);
  if (r?.verdict === 'approve') return { next: 'finalize', missing: [] };
  if (r?.verdict === 'reject') return { next: 'reject', rejectTo: r.rejectTo, missing: [] };
  // hold: 산출물은 갖춰졌지만 운영자 확인(미확인 수치 등)이 끝나야 다시 검수할 수 있는 상태
  if (r?.verdict === 'hold') return { next: 'hold', missing: [] };
  return { next: 'reviewer', missing: ['review.md(verdict 없음)'] };
}

const cmd = process.argv[2];
const a = process.argv.slice(3);

switch (cmd) {
  case 'new': {
    const topic = a.join(' ').trim() || 'auto';
    const day = kstDate().replaceAll('-', '').slice(2); // YYMMDD
    fs.mkdirSync(WORK_DIR, { recursive: true });
    let n = 1;
    while (fs.existsSync(jobDir(`${day}-${String(n).padStart(2, '0')}`))) n++;
    const id = `${day}-${String(n).padStart(2, '0')}`;
    fs.mkdirSync(jobDir(id), { recursive: true });
    writeJob({ id, topic, created: new Date().toISOString(), status: '제작중', rejections: {}, history: [] });
    setCurrentJob(id);
    appendEvent({ agent: 'producer', status: 'working', task: `새 작업 ${id} 개설`, note: `주제: ${topic}`, job: id });
    console.log(id);
    break;
  }
  case 'use': {
    const id = resolveId(a[0]);
    setCurrentJob(id);
    console.log(id);
    break;
  }
  case 'status': {
    const id = resolveId(a[0]);
    const j = readJob(id);
    const files = fs.readdirSync(jobDir(id)).filter((f) => !f.startsWith('_'));
    console.log(JSON.stringify({ ...j, files, ...computeNext(id), review: reviewVerdict(id) }, null, 2));
    break;
  }
  case 'next': {
    const id = resolveId(a[0]);
    const r = computeNext(id);
    console.log(r.next === 'reject' ? `reject:${r.rejectTo ?? 'unknown'}` : r.next);
    break;
  }
  case 'reject': {
    const [rid, dept, ...reasonParts] = a;
    const id = resolveId(rid);
    const reason = reasonParts.join(' ') || '사유 미기재';
    if (!PIPELINE.includes(dept) || dept === 'reviewer') fail(`반려 대상 부서가 올바르지 않습니다: ${dept}`);
    const j = readJob(id);
    const count = (j.rejections[dept] ?? 0) + 1;
    j.rejections[dept] = count;
    // 반려 부서와 그 이후 부서의 산출물을 보관 폴더로 이동 → 이어하기 시 해당 부서부터 재작업
    const round = Object.values(j.rejections).reduce((s, v) => s + v, 0);
    const archive = path.join(jobDir(id), '_rejected', `r${round}-${dept}`);
    fs.mkdirSync(archive, { recursive: true });
    for (const d of PIPELINE.slice(PIPELINE.indexOf(dept))) {
      for (const f of OUTPUTS[d]) {
        const src = path.join(jobDir(id), f);
        if (fs.existsSync(src)) fs.renameSync(src, path.join(archive, f));
      }
    }
    j.history.push({ ts: new Date().toISOString(), type: 'reject', dept, count, reason });
    if (count > MAX_REJ) {
      j.status = '팀장 판단 필요';
      writeJob(j);
      appendEvent({ agent: 'producer', status: 'rejected', task: `${DEPT_LABEL[dept]} 반려 한도 초과`, note: reason, job: id });
      console.log(JSON.stringify({ id, dept, count, max: MAX_REJ, escalated: true }));
      process.exit(3);
    }
    j.status = '재작업중';
    // 이미 정리된 이전 버전이 있으면 업로드되지 않도록 상태를 바꿔 둔다
    if (j.output) {
      const sf = path.join(ROOT, j.output, 'status.json');
      if (fs.existsSync(sf)) {
        const st = JSON.parse(fs.readFileSync(sf, 'utf8'));
        if (!st.uploaded) fs.writeFileSync(sf, JSON.stringify({ ...st, status: '재작업중(이전 버전)', rejected_at: new Date().toISOString(), reason }, null, 2) + '\n');
      }
    }
    writeJob(j);
    console.log(JSON.stringify({ id, dept, count, max: MAX_REJ, escalated: false, archive: path.relative(ROOT, archive) }));
    break;
  }
  case 'finalize': {
    const id = resolveId(a[0]);
    const r = reviewVerdict(id);
    if (r?.verdict !== 'approve') fail('검수 승인(verdict: approve) 전에는 정리할 수 없습니다.');
    const out = path.join(OUTPUT_DIR, `${kstDate()}_${id}`);
    fs.mkdirSync(out, { recursive: true });
    for (const f of fs.readdirSync(jobDir(id))) {
      const src = path.join(jobDir(id), f);
      if (fs.statSync(src).isFile()) fs.copyFileSync(src, path.join(out, f));
    }
    const j = readJob(id);
    const reviewText = fs.readFileSync(path.join(jobDir(id), 'review.md'), 'utf8');
    const needsCompliance = /^needs_compliance:\s*true/mi.test(reviewText);
    j.status = needsCompliance ? '준법감시 확인 대기' : '업로드 대기';
    j.finalized = new Date().toISOString();
    j.output = path.relative(ROOT, out);
    writeJob(j);
    fs.writeFileSync(path.join(out, 'status.json'),
      JSON.stringify({ id, status: j.status, needs_compliance: needsCompliance, finalized: j.finalized, upload: '수동 확인 후 --confirm 으로만 업로드' }, null, 2) + '\n');
    appendEvent({ agent: 'producer', status: 'done', task: `${id} ${j.status}`, note: j.output, job: id });
    console.log(j.output);
    break;
  }
  default:
    fail('명령: new | use | status | next | reject | finalize');
}
