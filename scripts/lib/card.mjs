// FFmpeg drawtext 로 "글자 카드"(장면·썸네일 공통)를 만드는 필터 생성기
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './events.mjs';

export const FONTS = {
  title: path.join(ROOT, 'assets', 'fonts', 'BlackHanSans-Regular.ttf'),
  body: path.join(ROOT, 'assets', 'fonts', 'Pretendard-Bold.otf'),
  bodySemi: path.join(ROOT, 'assets', 'fonts', 'Pretendard-SemiBold.otf'),
};
export const FONTS_DIR = path.join(ROOT, 'assets', 'fonts');

export const hex0x = (hex) => '0x' + String(hex).replace('#', '').toUpperCase();
export function isDark(hex) {
  const n = parseInt(String(hex).replace('#', ''), 16);
  return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 140;
}
/** 필터 문자열 안에서 쓸 상대 경로 (cwd 기준, 슬래시·콜론 처리) */
export const ffPath = (p, cwd) => path.relative(cwd, p).split(path.sep).join('/').replace(/:/g, '\\:');

/** 팔레트 이름(bg/primary/accent/base/text) 또는 #hex → #hex */
export function color(name, palette) {
  if (!name) return palette.primary;
  if (String(name).startsWith('#')) return name;
  return palette[name] || palette.primary;
}

/**
 * 큰 글자(헤드라인) drawtext 필터 목록
 * lines: ['9시 5분', '메일 37통'], emphasis: 강조할 줄(그 줄 전체에 강조색)
 */
export function headline({ lines, emphasis, bg, palette, cwd, tag, x = 80, y = 520, maxSize = 190, animate = false }) {
  lines = lines.filter(Boolean).slice(0, 3);
  if (!lines.length) return [];
  const maxLen = Math.max(...lines.map((l) => [...l].length));
  const size = Math.max(90, Math.min(maxSize, Math.floor(920 / Math.max(1, maxLen))));
  const lh = Math.round(size * 1.2);
  const dark = isDark(bg);
  const base = dark ? (palette.base || '#FFFFFF') : (palette.text || '#141414');
  const emph = dark ? palette.accent : palette.primary;
  const out = [];
  lines.forEach((line, i) => {
    const file = path.join(cwd, `${tag}_h${i}.txt`);
    fs.writeFileSync(file, line);
    const isEm = emphasis && line.includes(emphasis);
    const ly = y + i * lh;
    const yExpr = animate ? `'${ly}+max(0\\,0.25-t)*160'` : `${ly}`;
    const alpha = animate ? `:alpha='min(1\\,max(0\\,(t-${(i * 0.06).toFixed(2)})/0.22))'` : '';
    if (isEm && !dark) out.push(`drawbox=x=${x - 32}:y=${ly + 6}:w=14:h=${Math.round(size * 0.86)}:color=${hex0x(palette.accent)}:t=fill`);
    out.push(`drawtext=fontfile=${ffPath(FONTS.title, cwd)}:textfile=${ffPath(file, cwd)}:fontsize=${size}:fontcolor=${hex0x(isEm ? emph : base)}:x=${x}:y=${yExpr}${alpha}`);
  });
  return out;
}

/** 보조 문구(1줄) */
export function subline({ text, bg, palette, cwd, tag, x = 80, y, size = 60 }) {
  if (!text) return [];
  const file = path.join(cwd, `${tag}_s.txt`);
  fs.writeFileSync(file, text);
  const c = isDark(bg) ? (palette.base || '#FFFFFF') : (palette.text || '#141414');
  return [`drawtext=fontfile=${ffPath(FONTS.bodySemi, cwd)}:textfile=${ffPath(file, cwd)}:fontsize=${size}:fontcolor=${hex0x(c)}@0.85:x=${x}:y=${y}`];
}

/** 위쪽 채널 이름표 (안전영역 220px 아래) */
export function channelTag({ name, palette, bg, cwd, tag }) {
  if (!name) return [];
  const file = path.join(cwd, `${tag}_c.txt`);
  fs.writeFileSync(file, name);
  const boxColor = isDark(bg) ? palette.base : palette.primary;
  const txtColor = isDark(bg) ? palette.primary : palette.base;
  return [`drawtext=fontfile=${ffPath(FONTS.body, cwd)}:textfile=${ffPath(file, cwd)}:fontsize=40:fontcolor=${hex0x(txtColor)}:box=1:boxcolor=${hex0x(boxColor)}:boxborderw=16:x=96:y=262`];
}
