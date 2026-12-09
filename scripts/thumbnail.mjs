#!/usr/bin/env node
// 디자인팀 도구: storyboard.json 의 thumbnail 항목 → work/{id}/thumbnail.png (1080x1920)
//   node scripts/thumbnail.mjs [id]
// storyboard.thumbnail = { "lines": ["줄1","줄2"], "emphasis": "강조할 줄", "sub": "보조 문구", "chip": "시리즈 1편", "bg": "primary" }
// 규칙은 thumbnail-style 스킬: 큰 문구 y 350~800 왼쪽 정렬, 강조색 1곳, 폰트 2종
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { WORK_DIR, currentJob, appendEvent } from './lib/events.mjs';
import { loadChannel } from './lib/config.mjs';
import { headline, subline, channelTag, color, hex0x } from './lib/card.mjs';
import { renderCards } from './lib/cards.mjs';

const id = process.argv[2] || currentJob();
if (!id) { console.error('사용법: node scripts/thumbnail.mjs <id>'); process.exit(1); }
const dir = path.join(WORK_DIR, id);
const sb = JSON.parse(fs.readFileSync(path.join(dir, 'storyboard.json'), 'utf8'));
const ch = loadChannel();
const palette = { ...ch.brand.colors, ...(sb.style?.palette || {}) };
const W = sb.width || ch.video.width, H = sb.height || ch.video.height;

const th = sb.thumbnail || {};
const first = sb.scenes?.[0]?.visual || {};
const lines = (th.lines || String(th.headline || first.headline || '').split('\n')).map((s) => s.trim()).filter(Boolean);
if (!lines.length) { console.error('storyboard.thumbnail.lines 가 없습니다.'); process.exit(1); }
const longest = Math.max(...lines.map((l) => [...l].length));
if (longest > 12) console.warn(`경고: 썸네일 한 줄이 ${longest}자입니다 (권장 8자 안팎, 최대 12자).`);

if ((ch.adapters?.card || 'html') === 'html') {
  // 카드 디자인: layout thumb (파란 바탕 + 노란 강조 + 아래 띠)
  const tmpHtml = path.join(dir, '_render_thumb');
  await renderCards([{ visual: { layout: 'thumb', ...th, lines }, out: path.join(dir, 'thumbnail.png') }],
    { palette, channel: { name: ch.channel?.name, series: sb.style?.series_tag, theme: sb.style?.theme || ch.adapters?.card_theme || 'flat', cluster: sb.style?.cluster, logo: ch.brand?.logo }, tmpDir: tmpHtml, width: W, height: H });
  fs.rmSync(tmpHtml, { recursive: true, force: true });
  try { appendEvent({ agent: 'designer', status: 'working', task: 'thumbnail.png 저장', note: lines.join(' / '), job: id }); } catch {}
  console.log(path.join('work', id, 'thumbnail.png'));
  process.exit(0);
}
const bg = color(th.bg || 'primary', palette);
const tmp = path.join(dir, '_render_thumb');
fs.mkdirSync(tmp, { recursive: true });
const filters = [
  ...channelTag({ name: ch.channel?.name, palette, bg, cwd: tmp, tag: 't' }),
  ...headline({ lines, emphasis: th.emphasis, bg, palette, cwd: tmp, tag: 't', y: 380, maxSize: 190 }),
  ...subline({ text: th.sub, bg, palette, cwd: tmp, tag: 't', y: 380 + lines.length * 228 + 50, size: 62 }),
];
const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', `color=c=${hex0x(bg)}:s=${W}x${H}:d=1`,
  '-vf', filters.join(','), '-frames:v', '1', path.relative(tmp, path.join(dir, 'thumbnail.png'))], { cwd: tmp, encoding: 'utf8' });
fs.rmSync(tmp, { recursive: true, force: true });
if (r.status !== 0) { console.error(r.stderr); process.exit(1); }
try { appendEvent({ agent: 'designer', status: 'working', task: 'thumbnail.png 저장', note: lines.join(' / '), job: id }); } catch {}
console.log(path.join('work', id, 'thumbnail.png'));
