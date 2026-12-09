#!/usr/bin/env node
// 사용법: node scripts/event.mjs <status> <agent> "<작업>" ["<메모>"] [--to 부서] [--by 부서] [--job id]
//  예) node scripts/event.mjs working writer "훅 3안 작성 중"
//      node scripts/event.mjs handoff writer "script.md 전달" --to designer
//      node scripts/event.mjs rejected writer "훅 약함" "첫 문장이 일반론" --by reviewer
import { appendEvent, TEAM, STATUSES } from './lib/events.mjs';

const args = process.argv.slice(2);
const opts = {};
const pos = [];
for (let i = 0; i < args.length; i++) {
  if (args[i].startsWith('--')) opts[args[i].slice(2)] = args[++i];
  else pos.push(args[i]);
}
const [status, agent, task = '', note = ''] = pos;
if (!STATUSES.includes(status) || !TEAM.includes(agent)) {
  console.error(`사용법: event.mjs <${STATUSES.join('|')}> <${TEAM.join('|')}> "<작업>" ["<메모>"] [--to 부서] [--by 부서] [--job id]`);
  process.exit(1);
}
const ev = appendEvent({ status, agent, task, note, to: opts.to, by: opts.by, job: opts.job });
console.log(JSON.stringify(ev));
