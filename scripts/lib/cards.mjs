// 카드 디자인 렌더러: storyboard 장면 visual → HTML 카드 → PNG (1080x1920)
// FFmpeg drawtext 로는 둥근 카드·라벨·형광펜 강조를 못 그려서, 장면 배경을 HTML 로 그리고 Playwright 로 찍는다.
//
// visual.layout (없으면 text)
//   hook   — 파란 전면, 큰 질문.             lines, emphasis, sub
//   stat   — 흰 카드에 숫자 하나.            label, value, unit, sub, source, step("1/3")
//   text   — 밝은 배경, 왼쪽 정렬 문장.       lines, emphasis, sub
//   list   — 항목을 알약 모양으로 나열.        lines(항목), sub
//   teaser — 다음 편 예고.                   chip, lines, sub
//   thumb  — 썸네일 전용.                    lines, emphasis, sub, chip
// 공통: header(false 면 상단 채널 표시 숨김)
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { FONTS_DIR } from './card.mjs';
import { glassHtml } from './cards-glass.mjs';
import { ROOT } from './events.mjs';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const font = (file) => pathToFileURL(path.join(FONTS_DIR, file)).href;

function css(p) {
  return `
@font-face{font-family:P;font-weight:500;src:url('${font('Pretendard-Medium.otf')}')}
@font-face{font-family:P;font-weight:600;src:url('${font('Pretendard-SemiBold.otf')}')}
@font-face{font-family:P;font-weight:700;src:url('${font('Pretendard-Bold.otf')}')}
@font-face{font-family:P;font-weight:800;src:url('${font('Pretendard-ExtraBold.otf')}')}
@font-face{font-family:P;font-weight:900;src:url('${font('Pretendard-Black.otf')}')}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:1080px;height:1920px;overflow:hidden}
body{font-family:P,sans-serif;color:${p.text};background:${p.base};position:relative;word-break:keep-all;letter-spacing:-0.02em}
.blob{position:absolute;border-radius:50%}
.hd{position:absolute;left:80px;right:80px;top:150px;display:flex;align-items:center;justify-content:space-between}
.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:44px;color:${p.primary}}
.mark{width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,${p.lightgreen} 0 50%,${p.primary} 50% 100%)}
.tag{font-weight:700;font-size:34px;color:${p.navy};background:#fff;border:3px solid ${p.primary}22;padding:12px 26px;border-radius:999px}
.on-blue .brand{color:#fff}.on-blue .tag{color:#fff;background:#ffffff1f;border-color:#ffffff40}
.on-blue .mark{background:linear-gradient(135deg,${p.lightgreen} 0 50%,#fff 50% 100%)}
.hl{background:linear-gradient(transparent 62%,${p.accent} 62% 92%,transparent 92%);padding:0 6px}
.fit{white-space:nowrap}
.sub{font-weight:600;color:#5B6B85;font-size:46px;line-height:1.35}
.chip{display:inline-block;font-weight:800;font-size:44px;padding:14px 34px;border-radius:999px}
/* hook */
.hook{background:${p.primary}}
.hook .q{position:absolute;right:-60px;top:380px;font-weight:900;font-size:900px;line-height:1;color:#ffffff12}
.hook .body{position:absolute;left:80px;right:80px;top:560px}
.hook .l{font-weight:900;font-size:150px;line-height:1.18;color:#fff}
.hook .l.em{color:${p.accent}}
.hook .sub{color:#D6E6FF;margin-top:48px}
/* stat */
.card{position:absolute;left:70px;right:70px;top:340px;height:880px;background:#fff;border-radius:56px;
  box-shadow:0 30px 80px ${p.navy}22;padding:80px 80px 0;overflow:hidden}
.card .top{display:flex;justify-content:space-between;align-items:center}
.card .lab{background:${p.green};color:#fff}
.steps{display:flex;gap:14px}.steps i{width:54px;height:14px;border-radius:7px;background:#DCE6F3}.steps i.on{background:${p.primary}}
.val{margin-top:150px;font-weight:900;color:${p.primary};font-size:250px;line-height:1}
.val small{font-size:.42em;font-weight:800;color:${p.navy};margin-left:12px}
.card .sub{margin-top:60px}
.src{position:absolute;left:0;right:0;bottom:0;padding:28px 80px;background:${p.base};font-weight:600;font-size:32px;color:#6B7A90}
/* text */
.text .body{position:absolute;left:90px;right:90px;top:600px}
.text .l{font-weight:900;font-size:128px;line-height:1.3;color:${p.navy}}
.text .l.em{color:${p.primary}}
.text .sub{margin-top:44px}
.bar{position:absolute;left:90px;top:520px;width:120px;height:16px;border-radius:8px;background:${p.green}}
/* list */
.list .body{position:absolute;left:90px;right:90px;top:520px;display:flex;flex-direction:column;gap:34px}
.pill{display:flex;align-items:center;gap:34px;background:#fff;border-radius:40px;padding:42px 54px;box-shadow:0 18px 50px ${p.navy}18;
  font-weight:900;font-size:96px;color:${p.navy}}
.pill b{flex:none;width:70px;height:70px;border-radius:50%;background:${p.green};color:#fff;font-size:44px;display:flex;align-items:center;justify-content:center}
.pill.em{background:${p.primary};color:#fff}.pill.em b{background:${p.accent};color:${p.navy}}
.list .sub{margin-top:10px}
/* teaser */
.teaser{background:linear-gradient(180deg,${p.primary} 0%,${p.navy} 100%)}
.teaser .body{position:absolute;left:80px;right:80px;top:560px}
.teaser .chip{background:${p.accent};color:${p.navy}}
.teaser .l{margin-top:56px;font-weight:900;font-size:112px;line-height:1.25;color:#fff}
.teaser .sub{color:#D6E6FF;margin-top:40px}
/* thumb */
.thumb{background:${p.primary}}
.thumb .body{position:absolute;left:80px;right:80px;top:300px}
.thumb .chip{background:#fff;color:${p.primary}}
.thumb .l{margin-top:44px;font-weight:900;font-size:190px;line-height:1.12;color:#fff}
.thumb .l.em{color:${p.accent}}
.thumb .sub{color:#fff;font-weight:800;font-size:64px;margin-top:56px}
.stripe{position:absolute;left:0;right:0;bottom:0;height:330px;background:
  linear-gradient(170deg,transparent 0 40%,${p.lightgreen} 40% 68%,${p.green} 68% 100%)}
`;
}

function header(v, ch, onBlue) {
  if (v.header === false) return '';
  return `<div class="hd ${onBlue ? 'on-blue' : ''}"><div class="brand">${ch.logo ? `<span style="background:#fff;border-radius:18px;padding:10px 24px 10px 18px;display:flex;align-items:center;gap:12px;color:inherit"><img src="${ch.logo}" alt="" style="height:52px;width:auto">${esc(ch.name)}</span>` : esc(ch.name)}</div>${ch.series ? `<div class="tag">${esc(ch.series)}</div>` : ''}</div>`;
}
const decoLight = (p) => `<div class="blob" style="width:620px;height:620px;right:-260px;top:-200px;background:${p.lightgreen}1f"></div>
<div class="blob" style="width:520px;height:520px;left:-240px;bottom:180px;background:${p.accent}26"></div>`;
const lineHtml = (l, emphasis, hl) => {
  const em = emphasis && (l === emphasis || l.includes(emphasis));
  return `<div class="l fit ${em ? 'em' : ''}">${em && hl ? `<span class="hl">${esc(l)}</span>` : esc(l)}</div>`;
};
const steps = (step) => {
  const m = String(step || '').match(/^(\d+)\s*\/\s*(\d+)$/);
  if (!m) return '';
  return `<div class="steps">${Array.from({ length: +m[2] }, (_, i) => `<i class="${i + 1 === +m[1] ? 'on' : ''}"></i>`).join('')}</div>`;
};

export function cardHtml(visual, palette, channel) {
  if (channel?.theme === 'glass') return glassHtml(visual, palette, channel);
  const v = visual || {};
  const p = palette;
  const lines = (Array.isArray(v.lines) ? v.lines : String(v.headline || '').split('\n')).map((s) => String(s).trim()).filter(Boolean);
  const layout = v.layout || 'text';
  let body;
  switch (layout) {
    case 'hook':
      body = `<body class="hook">${header(v, channel, true)}<div class="q">?</div><div class="body">${lines.map((l) => lineHtml(l, v.emphasis)).join('')}${v.sub ? `<div class="sub">${esc(v.sub)}</div>` : ''}</div></body>`;
      break;
    case 'stat':
      body = `<body>${decoLight(p)}${header(v, channel)}<div class="card"><div class="top"><span class="chip lab">${esc(v.label)}</span>${steps(v.step)}</div>
<div class="val fit"><span class="hl">${esc(v.value)}</span>${v.unit ? `<small>${esc(v.unit)}</small>` : ''}</div>
${v.sub ? `<div class="sub">${esc(v.sub)}</div>` : ''}${v.source ? `<div class="src">${esc(v.source)}</div>` : ''}</div></body>`;
      break;
    case 'list':
      body = `<body class="list">${decoLight(p)}${header(v, channel)}<div class="body">${lines.map((l, i) => {
        const em = v.emphasis && l === v.emphasis;
        return `<div class="pill fit ${em ? 'em' : ''}"><b>${i + 1}</b>${esc(l)}</div>`;
      }).join('')}${v.sub ? `<div class="sub">${esc(v.sub)}</div>` : ''}</div></body>`;
      break;
    case 'teaser':
      body = `<body class="teaser">${header(v, channel, true)}<div class="body">${v.chip ? `<span class="chip">${esc(v.chip)}</span>` : ''}${lines.map((l) => `<div class="l fit">${esc(l)}</div>`).join('')}${v.sub ? `<div class="sub">${esc(v.sub)}</div>` : ''}</div></body>`;
      break;
    case 'thumb':
      body = `<body class="thumb">${header(v, channel, true)}<div class="body">${v.chip ? `<span class="chip">${esc(v.chip)}</span>` : ''}${lines.map((l) => lineHtml(l, v.emphasis)).join('')}${v.sub ? `<div class="sub">${esc(v.sub)}</div>` : ''}</div><div class="stripe"></div></body>`;
      break;
    default:
      body = `<body class="text">${decoLight(p)}${header(v, channel)}<div class="bar"></div><div class="body">${lines.map((l) => lineHtml(l, v.emphasis, true)).join('')}${v.sub ? `<div class="sub">${esc(v.sub)}</div>` : ''}</div></body>`;
  }
  // .fit 요소는 가로 폭을 넘으면 글자 크기를 줄인다
  const fitJs = `<script>document.fonts.ready.then(()=>{for(const el of document.querySelectorAll('.fit')){const ps=getComputedStyle(el.parentElement);
const avail=el.parentElement.clientWidth-parseFloat(ps.paddingLeft)-parseFloat(ps.paddingRight);el.style.display='inline-block';
let s=parseFloat(getComputedStyle(el).fontSize);while(el.getBoundingClientRect().width>avail+1&&s>40){s-=4;el.style.fontSize=s+'px'}el.style.display=''}document.body.dataset.ready='1'})</script>`;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css(p)}</style></head>${body.replace('</body>', fitJs + '</body>')}</html>`;
}

/** Playwright 를 찾는다(로컬 설치 → 전역 NODE_PATH). 없으면 null */
export function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch {}
  try { return req(req.resolve('playwright', { paths: (process.env.NODE_PATH || '').split(path.delimiter).filter(Boolean) })); } catch {}
  return null;
}

/** items: [{ visual, out }] → 각 out 경로에 PNG 저장 */
export async function renderCards(items, { palette, channel, tmpDir, width = 1080, height = 1920 }) {
  // brand.logo: 프로젝트 기준 상대 경로 → file:// (파일이 없으면 로고 없이 채널명 글자)
  if (channel?.logo && !/^file:/.test(channel.logo)) {
    const abs = path.resolve(ROOT, channel.logo);
    channel = { ...channel, logo: fs.existsSync(abs) ? pathToFileURL(abs).href : undefined };
    if (!channel.logo) console.warn(`로고 파일이 없습니다: ${abs} — 채널명 글자로 대신합니다.`);
  }
  const pw = loadPlaywright();
  if (!pw) throw new Error('playwright 가 없습니다. npm i -D playwright && npx playwright install chromium 후 다시 실행하거나 channel.yaml adapters.card 를 drawtext 로 두세요.');
  const { chromium } = pw;
  fs.mkdirSync(tmpDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 1 });
    for (const [i, it] of items.entries()) {
      const htmlFile = path.join(tmpDir, `card_${String(i).padStart(2, '0')}.html`);
      fs.writeFileSync(htmlFile, cardHtml(it.visual, palette, channel));
      await page.goto(pathToFileURL(htmlFile).href);
      await page.waitForFunction(() => document.body.dataset.ready === '1', null, { timeout: 15000 });
      await page.screenshot({ path: it.out, type: 'png' });
    }
  } finally {
    await browser.close();
  }
}
