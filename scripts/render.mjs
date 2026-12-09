#!/usr/bin/env node
// 편집팀 도구: storyboard.json → work/{id}/video.mp4
//   node scripts/render.mjs [id]
// 1) 장면별 글자 카드(단색 또는 assets 이미지) 클립 생성
// 2) 이어 붙이기 + script.md 자막 표를 ASS 자막으로 번인
// 3) 음성: adapters.tts (기본 none = 무음 트랙), 결과를 ffprobe 로 검증하고 edit_log.md 기록
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { ROOT, WORK_DIR, currentJob, appendEvent } from './lib/events.mjs';
import { loadChannel, loadEnv } from './lib/config.mjs';
import { headline, subline, channelTag, color, hex0x, ffPath, FONTS_DIR } from './lib/card.mjs';
import { getTTS } from './adapters/tts/index.mjs';
import { getImageAdapter } from './adapters/image/index.mjs';
import { renderCards } from './lib/cards.mjs';

const id = process.argv[2] || currentJob();
if (!id) { console.error('사용법: node scripts/render.mjs <id>'); process.exit(1); }
const dir = path.join(WORK_DIR, id);
const sbFile = path.join(dir, 'storyboard.json');
if (!fs.existsSync(sbFile)) { console.error(`storyboard.json 이 없습니다: ${sbFile}`); process.exit(1); }

const sb = JSON.parse(fs.readFileSync(sbFile, 'utf8'));
const ch = loadChannel();
const env = loadEnv();
const W = sb.width || ch.video.width, H = sb.height || ch.video.height, FPS = sb.fps || ch.video.fps;
const palette = { ...ch.brand.colors, ...(sb.style?.palette || {}) };
const adapters = ch.adapters || {};
if ((adapters.renderer || 'ffmpeg') !== 'ffmpeg') {
  console.error(`renderer=${adapters.renderer} 는 아직 구현되지 않았습니다. config/channel.yaml 에서 ffmpeg 로 두세요.`);
  process.exit(1);
}
const imageAdapter = getImageAdapter(adapters.image || 'solid');
const tts = getTTS(adapters.tts || 'none');

const rdir = path.join(dir, '_render');
fs.rmSync(rdir, { recursive: true, force: true });
fs.mkdirSync(rdir, { recursive: true });

function ff(args, label) {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { cwd: rdir, encoding: 'utf8' });
  if (r.status !== 0) {
    console.error(`FFmpeg 실패 (${label}):\n${r.stderr}`);
    process.exit(1);
  }
}
const log = (task, note = '') => { try { appendEvent({ agent: 'editor', status: 'working', task, note, job: id }); } catch {} };

// ── 1. 장면 클립 ────────────────────────────────────
const scenes = (sb.scenes || []).filter((s) => s.end > s.start).sort((a, b) => a.start - b.start);
if (!scenes.length) { console.error('storyboard.scenes 가 비어 있습니다.'); process.exit(1); }
const total = +(sb.duration || scenes[scenes.length - 1].end).toFixed(2);
log('장면 클립 만드는 중', `${scenes.length}컷 · ${total}초`);

// 카드 디자인(html): 글자 장면은 HTML 카드 PNG 로 미리 그려 둔다. image/split 장면은 예전 방식
const cardMode = adapters.card || 'html';
const cardChannel = { name: ch.channel?.name, series: sb.style?.series_tag, theme: sb.style?.theme || ch.adapters?.card_theme || 'flat', cluster: sb.style?.cluster, logo: ch.brand?.logo };
const cardPng = new Map();
if (cardMode === 'html') {
  const items = scenes.map((scene, i) => ({ scene, i })).filter(({ scene }) => !['image', 'split'].includes(scene.visual?.type))
    .map(({ scene, i }) => ({ visual: scene.visual, out: path.join(rdir, `card_s${String(i + 1).padStart(2, '0')}.png`), i }));
  log('카드 그리는 중', `${items.length}장`);
  await renderCards(items, { palette, channel: cardChannel, tmpDir: path.join(rdir, 'cards'), width: W, height: H });
  items.forEach((it) => cardPng.set(it.i, it.out));
}

const linesOf = (v) => (Array.isArray(v?.lines) ? v.lines : String(v?.headline || '').split('\n')).map((s) => s.trim()).filter(Boolean);
const list = [];
scenes.forEach((scene, i) => {
  const tag = `s${String(i + 1).padStart(2, '0')}`;
  const dur = +(scene.end - scene.start).toFixed(3);
  const v = scene.visual || {};
  const type = v.type || 'text';
  const bg = color(v.bg, palette);
  const { imagePath } = imageAdapter.resolve(scene, { root: ROOT });
  const inputs = ['-f', 'lavfi', '-i', `color=c=${hex0x(bg)}:s=${W}x${H}:r=${FPS}:d=${dur}`];
  let base = '[0:v]';
  let chain = [];
  let textBg = bg;
  if (imagePath && type === 'image') {
    inputs.push('-loop', '1', '-t', String(dur), '-i', imagePath);
    chain.push(`[1:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,drawbox=x=0:y=0:w=iw:h=ih:color=black@0.45:t=fill[img]`);
    base = '[img]'; textBg = '#000000';
  } else if (imagePath && type === 'split') {
    const ih = Math.round(H * 0.42);
    inputs.push('-loop', '1', '-t', String(dur), '-i', imagePath);
    chain.push(`[1:v]scale=${W}:${ih}:force_original_aspect_ratio=increase,crop=${W}:${ih},setsar=1[img]`);
    chain.push(`[0:v][img]overlay=0:${Math.round(H * 0.5)}[bgimg]`);
    base = '[bgimg]';
  }
  if (cardPng.has(i)) {
    // 카드 PNG + 살짝 다가가는 움직임(3%), 화면 가운데 기준.
    // 예전 방식(scale eval=frame + crop)은 크기가 2px 단위로만 바뀌어 6프레임마다 툭툭 끊기고,
    // crop 위치가 첫 프레임에서 고정돼 왼쪽 위 기준으로 커지며 카드가 오른쪽 아래(자막 쪽)로 밀렸다.
    // → PNG 한 장을 4배로 키운 뒤 zoompan 으로 1/4px 단위 가운데 확대(프레임마다 매끄럽게).
    const nf = Math.max(1, Math.round(dur * FPS));
    const SS = 4;
    const zoom = `scale=${W * SS}:${H * SS}:flags=lanczos,zoompan=z='1+0.03*on/${nf}':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=${nf}:s=${W}x${H}:fps=${FPS},setsar=1,format=yuv420p`;
    const out = `${tag}.mp4`;
    ff(['-i', path.basename(cardPng.get(i)), '-vf', zoom, '-frames:v', String(nf), '-r', String(FPS),
      '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out], `장면 ${i + 1}`);
    list.push(`file '${out}'`);
    return;
  }
  const lines = linesOf(v);
  const y = type === 'split' ? 440 : lines.length >= 3 ? 500 : 560;
  const filters = [
    ...channelTag({ name: ch.channel?.name, palette, bg: textBg, cwd: rdir, tag }),
    ...headline({ lines, emphasis: v.emphasis, bg: textBg, palette, cwd: rdir, tag, y, maxSize: lines.length >= 3 ? 150 : 190, animate: true }),
    ...subline({ text: v.sub, bg: textBg, palette, cwd: rdir, tag, y: y + lines.length * 228 + 40 }),
    'format=yuv420p',
  ];
  chain.push(`${base}${filters.join(',')}[v]`);
  const out = `${tag}.mp4`;
  ff([...inputs, '-filter_complex', chain.join(';'), '-map', '[v]', '-t', String(dur), '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-pix_fmt', 'yuv420p', out], `장면 ${i + 1}`);
  list.push(`file '${out}'`);
});
fs.writeFileSync(path.join(rdir, 'list.txt'), list.join('\n') + '\n');

// ── 2. 자막 (script.md 자막 표 우선, 없으면 장면 subtitle) ──────
const scriptFile = path.join(dir, 'script.md');
const script = fs.existsSync(scriptFile) ? fs.readFileSync(scriptFile, 'utf8') : '';
function subtitleRows() {
  const sec = script.split(/^##\s*/m).find((s) => s.startsWith('자막'));
  const rows = [];
  if (sec) {
    for (const line of sec.split('\n')) {
      const cells = line.split('|').map((c) => c.trim()).filter((c, i, a) => !(i === 0 && c === '') && !(i === a.length - 1 && c === ''));
      if (cells.length < 4) continue;
      const [, s, e, ...txt] = cells;
      if (!/^\d+(\.\d+)?$/.test(s) || !/^\d+(\.\d+)?$/.test(e)) continue;
      rows.push({ start: +s, end: +e, text: txt.join(' | ') });
    }
  }
  if (rows.length) return rows;
  return scenes.filter((s) => s.subtitle).map((s) => ({ start: s.start, end: s.end, text: s.subtitle }));
}
const assTime = (t) => {
  const cs = Math.round(t * 100);
  const h = Math.floor(cs / 360000), m = Math.floor(cs / 6000) % 60, s = Math.floor(cs / 100) % 60, c = cs % 100;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(c).padStart(2, '0')}`;
};
const assText = (t) => t.replace(/[{}]/g, '').replace(/\\/g, '＼').replace(/\s*(?:\/|<br\s*\/?>)\s*/g, '\\N');
const subs = subtitleRows();
const assColor = (hex, alpha = '00') => { const h = String(hex).replace('#', ''); return `&H${alpha}${h.slice(4, 6)}${h.slice(2, 4)}${h.slice(0, 2)}`.toUpperCase(); };
const subBox = assColor(palette.navy || palette.primary || '#121212', '10');
const ass = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Sub,Pretendard,68,&H00FFFFFF,&H00FFFFFF,${subBox},&H00000000,-1,0,0,0,100,100,0,0,3,22,0,2,90,90,350,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${subs.map((s) => `Dialogue: 0,${assTime(s.start)},${assTime(Math.min(s.end, total))},Sub,,0,0,0,,${assText(s.text)}`).join('\n')}
`;
fs.writeFileSync(path.join(rdir, 'subs.ass'), ass);

// ── 3. 음성 ─────────────────────────────────────────
function narrationText() {
  return script.split(/^##\s*/m).filter((s) => /^(훅|대본)/.test(s))
    .map((s) => s.split('\n').slice(1).join(' ')).join(' ').replace(/\s+/g, ' ').trim();
}
let audioArgs = ['-f', 'lavfi', '-t', String(total), '-i', 'anullsrc=channel_layout=stereo:sample_rate=48000'];
let audioNote = '무음 트랙 (adapters.tts=none, 자막만)';
const narration = await tts.synthesize({ text: narrationText(), outPath: path.join(rdir, 'narration.wav'), env });
if (narration?.path) {
  audioArgs = ['-i', narration.path];
  audioNote = `TTS(${tts.name}) 음성`;
}

// ── 4. 합치기 + 자막 번인 ─────────────────────────────
log('자막 번인 중', `${subs.length}줄`);
const outFile = path.join(dir, 'video.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', 'list.txt', ...audioArgs,
  '-vf', `subtitles=subs.ass:fontsdir=${ffPath(FONTS_DIR, rdir)}`,
  '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-af', 'apad', '-c:a', 'aac', '-b:a', '128k', '-t', String(total), '-movflags', '+faststart', ffPath(outFile, rdir)], '최종 합치기');

// ── 5. 검증 ─────────────────────────────────────────
const probe = JSON.parse(spawnSync('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', outFile], { encoding: 'utf8' }).stdout);
const vs = probe.streams.find((s) => s.codec_type === 'video');
const as = probe.streams.find((s) => s.codec_type === 'audio');
const dur = +(+probe.format.duration).toFixed(2);
const checks = {
  resolution: vs.width === W && vs.height === H,
  duration: dur >= ch.video.min_sec && dur <= ch.video.max_sec + 0.5,
  audio: !!as,
};
const report = { id, file: path.relative(ROOT, outFile), width: vs.width, height: vs.height, duration: dur, fps: vs.r_frame_rate, audio: as ? as.codec_name : null, scenes: scenes.length, subtitles: subs.length, checks, ok: Object.values(checks).every(Boolean) };
// edit_log.md 는 덮어쓰지 않고 렌더할 때마다 이어 쓴다 (재작업 이력 보존)
const logFile = path.join(dir, 'edit_log.md');
if (!fs.existsSync(logFile)) fs.writeFileSync(logFile, `# 편집 기록 — ${id}\n`);
const stamp = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }).format(new Date());
fs.appendFileSync(logFile,
  `\n## 렌더 ${stamp}\n- 렌더러: ffmpeg / 카드: ${cardMode} / 이미지: ${imageAdapter.name} / 음성: ${audioNote}\n- 결과: ${vs.width}x${vs.height}, ${dur}초, 장면 ${scenes.length}컷, 자막 ${subs.length}줄\n- 검증: 해상도 ${checks.resolution ? '통과' : '미달'}, 길이 ${checks.duration ? '통과' : `미달(${ch.video.min_sec}~${ch.video.max_sec}초)`}, 오디오 트랙 ${checks.audio ? '있음' : '없음'}\n`);
log('video.mp4 저장', `${vs.width}x${vs.height} · ${dur}초${report.ok ? '' : ' · 검증 미달'}`);
console.log(JSON.stringify(report, null, 2));
process.exit(report.ok ? 0 : 2);
