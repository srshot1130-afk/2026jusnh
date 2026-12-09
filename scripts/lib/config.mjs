// config/channel.yaml 을 읽는 작은 YAML 파서 (이 프로젝트 설정 파일 형식만 지원: 중첩 맵, 스칼라, 인라인 배열, "- " 목록)
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './events.mjs';

function stripComment(line) {
  let q = null;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (q) { if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") q = ch;
    else if (ch === '#' && (i === 0 || /\s/.test(line[i - 1]))) return line.slice(0, i);
  }
  return line;
}
function scalar(v) {
  v = v.trim();
  if (v === '') return null;
  if (/^".*"$/.test(v) || /^'.*'$/.test(v)) return v.slice(1, -1);
  if (v.startsWith('[')) {
    return v.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean).map(scalar);
  }
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  return v;
}

export function parseYaml(text) {
  const root = {};
  const stack = [{ indent: -1, obj: root }];
  const lines = text.split(/\r?\n/).map(stripComment).filter((l) => l.trim());
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const indent = line.length - line.trimStart().length;
    const body = line.trim();
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) stack.pop();
    const parent = stack[stack.length - 1];
    if (body.startsWith('- ')) {
      if (Array.isArray(parent.obj)) parent.obj.push(scalar(body.slice(2)));
      continue;
    }
    const m = body.match(/^([^:]+):\s*(.*)$/);
    if (!m) continue;
    const key = m[1].trim(), rest = m[2];
    if (rest.trim() === '') {
      const next = lines[i + 1];
      const isList = next && next.trim().startsWith('- ');
      const child = isList ? [] : {};
      parent.obj[key] = child;
      stack.push({ indent, obj: child });
    } else {
      parent.obj[key] = scalar(rest);
    }
  }
  return root;
}

export function loadChannel() {
  return parseYaml(fs.readFileSync(path.join(ROOT, 'config', 'channel.yaml'), 'utf8'));
}

/** .env 읽기 (process.env 가 우선) */
export function loadEnv() {
  const env = {};
  const f = path.join(ROOT, '.env');
  if (fs.existsSync(f)) {
    for (const line of fs.readFileSync(f, 'utf8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
      if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
  return { ...env, ...process.env };
}
