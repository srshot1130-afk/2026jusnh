#!/usr/bin/env node
// 사무실 화면을 서버 없이 열리는 HTML 한 파일로 내보낸다 (실제 제작 기록을 반복 재생)
//   npm run office:export                    → 전체 기록
//   npm run office:export -- 261209-01       → 특정 작업만
//   출력: docs/office-replay.html (더블클릭으로 열거나 공유)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadChannel } from '../scripts/lib/config.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const jobs = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const out = path.join(ROOT, 'docs', 'office-replay.html');

const src = path.join(ROOT, 'state', 'events.jsonl');
const events = fs.readFileSync(src, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l))
  .filter((e) => !jobs.length || jobs.includes(e.job));
if (!events.length) { console.error('재생할 이벤트가 없습니다.'); process.exit(1); }

const html = fs.readFileSync(path.join(HERE, 'public', 'index.html'), 'utf8');
const js = fs.readFileSync(path.join(HERE, 'public', 'office.js'), 'utf8');
const data = JSON.stringify({ channel: loadChannel().channel?.name || '쇼츠 제작팀', events }).replace(/</g, '\\u003c');
const page = html
  .replace('<title>쇼츠 제작팀 사무실</title>',
    '<title>쇼츠 제작팀 사무실</title>\n<meta name="claude:search" content="유튜브 쇼츠 제작팀의 작업 기록을 픽셀아트 탑뷰 사무실로 재생하는 화면. 기획·작가·디자인·편집·마케팅·검수 부서 캐릭터가 책상에서 타이핑하고 서류를 들고 다음 부서로 걸어가며, 화이트보드 칸반과 이벤트 로그, 제작 통계가 함께 움직인다.">')
  .replace('<script src="office.js"></script>', `<script>window.OFFICE_EMBED = ${data};</script>\n<script>\n${js}\n</script>`);
fs.writeFileSync(out, page);
console.log(`${path.relative(ROOT, out)} (이벤트 ${events.length}건)`);
