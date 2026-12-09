#!/usr/bin/env node
// YouTube 업로드 (Data API v3) — 반드시 사람이 확인한 뒤 --confirm 을 붙여 실행
//   node scripts/upload.mjs output/2026-12-09_261209-01            → 미리보기만 (업로드 안 함)
//   node scripts/upload.mjs output/2026-12-09_261209-01 --confirm  → 업로드 (기본 비공개)
// 옵션: --privacy private|unlisted|public  --publish-at 2026-12-11T19:30:00+09:00  --title-index 0
//       --compliance-ok  (준법감시 확인 대기 편을 심의 완료 후 올릴 때만)
// .env: YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN (youtube.upload 권한)
// 이 스크립트는 업로드만 한다. 조회수·댓글·좋아요를 조작하는 기능은 없다.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, appendEvent } from './lib/events.mjs';
import { loadChannel, loadEnv } from './lib/config.mjs';

const argv = process.argv.slice(2);
const flag = (n) => argv.includes(`--${n}`);
const opt = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] : d; };
const folder = argv.find((a) => !a.startsWith('--') && !argv[argv.indexOf(a) - 1]?.match(/^--(privacy|publish-at|title-index)$/));
if (!folder) { console.error('사용법: node scripts/upload.mjs <output/날짜_id 폴더> [--confirm]'); process.exit(1); }

const dir = path.resolve(ROOT, folder);
const need = ['video.mp4', 'meta.json', 'status.json'];
for (const f of need) if (!fs.existsSync(path.join(dir, f))) { console.error(`${f} 이 없습니다: ${dir}`); process.exit(1); }

const ch = loadChannel();
const meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
const status = JSON.parse(fs.readFileSync(path.join(dir, 'status.json'), 'utf8'));
const titleIdx = Number(opt('title-index', meta.recommended ?? 0));
const title = String(meta.titles?.[titleIdx] || meta.title || '').slice(0, 100);
const tags = (meta.hashtags || []).map((h) => h.replace(/^#/, ''));
const description = [meta.description, (meta.hashtags || []).join(' ')].filter(Boolean).join('\n\n').slice(0, 5000);
const privacy = opt('privacy', ch.upload?.default_privacy || 'private');
const publishAt = opt('publish-at');

const body = {
  snippet: { title, description, tags, categoryId: String(meta.category_id || 22), defaultLanguage: 'ko', defaultAudioLanguage: 'ko' },
  status: {
    privacyStatus: publishAt ? 'private' : privacy,
    ...(publishAt ? { publishAt: new Date(publishAt).toISOString() } : {}),
    selfDeclaredMadeForKids: false,
    containsSyntheticMedia: !!meta.ai_disclosure, // 실사형 합성 콘텐츠 표시
  },
};

console.log('── 업로드 미리보기 ──');
console.log(`폴더      : ${path.relative(ROOT, dir)}`);
console.log(`상태      : ${status.status}`);
console.log(`제목      : ${title}`);
console.log(`공개 범위 : ${body.status.privacyStatus}${publishAt ? ` (예약 ${publishAt})` : ''}`);
console.log(`AI 표시   : ${body.status.containsSyntheticMedia ? '예 (합성 콘텐츠)' : '아니오'}`);
console.log(`태그      : ${tags.join(', ')}`);

if (status.uploaded?.videoId) { console.error(`이미 업로드된 편입니다: https://youtu.be/${status.uploaded.videoId}`); process.exit(1); }
if (!['업로드 대기', '준법감시 확인 대기'].includes(status.status)) {
  console.error(`\n업로드할 수 없는 상태입니다: ${status.status}`);
  process.exit(1);
}
if (status.needs_compliance && !flag('compliance-ok')) {
  console.error('\n준법감시 확인 대기 편입니다. 심의를 마친 뒤 --compliance-ok 를 함께 붙여 실행하세요.');
  process.exit(1);
}
if (!flag('confirm')) {
  console.log('\n--confirm 이 없어 업로드하지 않았습니다. 내용을 확인한 뒤 --confirm 을 붙여 다시 실행하세요.');
  process.exit(0);
}

const env = loadEnv();
for (const k of ['YOUTUBE_CLIENT_ID', 'YOUTUBE_CLIENT_SECRET', 'YOUTUBE_REFRESH_TOKEN']) {
  if (!env[k]) { console.error(`.env 에 ${k} 가 없습니다. README 의 업로드 설정을 확인하세요.`); process.exit(1); }
}

const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ client_id: env.YOUTUBE_CLIENT_ID, client_secret: env.YOUTUBE_CLIENT_SECRET, refresh_token: env.YOUTUBE_REFRESH_TOKEN, grant_type: 'refresh_token' }),
});
if (!tokenRes.ok) { console.error(`토큰 발급 실패: ${tokenRes.status} ${await tokenRes.text()}`); process.exit(1); }
const { access_token } = await tokenRes.json();

const video = fs.readFileSync(path.join(dir, 'video.mp4'));
const init = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status', {
  method: 'POST',
  headers: { Authorization: `Bearer ${access_token}`, 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': 'video/mp4', 'X-Upload-Content-Length': String(video.length) },
  body: JSON.stringify(body),
});
if (!init.ok) { console.error(`업로드 준비 실패: ${init.status} ${await init.text()}`); process.exit(1); }
const put = await fetch(init.headers.get('location'), { method: 'PUT', headers: { 'Content-Type': 'video/mp4', 'Content-Length': String(video.length) }, body: video });
if (!put.ok) { console.error(`업로드 실패: ${put.status} ${await put.text()}`); process.exit(1); }
const result = await put.json();
console.log(`\n업로드 완료: https://youtu.be/${result.id} (${body.status.privacyStatus})`);

status.status = body.status.privacyStatus === 'public' ? '게시 완료' : '업로드 완료(비공개/예약)';
status.uploaded = { videoId: result.id, at: new Date().toISOString(), privacy: body.status.privacyStatus, publishAt: publishAt || null, title };
fs.writeFileSync(path.join(dir, 'status.json'), JSON.stringify(status, null, 2) + '\n');
try { appendEvent({ agent: 'producer', status: 'working', task: `${status.id} 유튜브 업로드`, note: `https://youtu.be/${result.id}`, job: status.id }); } catch {}
