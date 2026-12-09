// 카드 테마 "glass": 흰색→하늘색 그라데이션 + 반투명 유리 카드 + 광택 구슬 + 가운데 큰 숫자.
// 운영자가 고른 참고 이미지의 분위기(유리 질감·단색 파랑 계열·중앙 정렬)를 농협 색으로 옮긴 것. 참고 이미지의 요소를 복제하지 않는다.
// layout·필드는 cards.mjs 와 같다(hook·stat·text·list·teaser·thumb).
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { FONTS_DIR } from './card.mjs';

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
body{font-family:P,sans-serif;color:${p.navy};word-break:keep-all;letter-spacing:-0.025em;position:relative;
  background:linear-gradient(180deg,#FFFFFF 0%,#F3F7FD 30%,#DCE8F8 58%,#A9C6EE 82%,#5E93DE 100%)}
.ring{position:absolute;left:50%;top:-260px;width:1900px;height:1900px;margin-left:-950px;border-radius:50%;
  border:110px solid #ffffff8c;box-shadow:inset 0 0 120px #ffffffcc,0 0 80px ${p.primary}26}
.ring2{position:absolute;left:50%;top:1180px;width:1500px;height:1500px;margin-left:-750px;border-radius:50%;
  background:radial-gradient(circle at 50% 30%,#ffffff99 0%,#ffffff00 60%)}
.hd{position:absolute;left:0;right:0;top:150px;display:flex;justify-content:center;gap:18px;align-items:center}
.pill{font-weight:700;font-size:34px;color:${p.primary};padding:12px 30px;border-radius:999px;
  background:#ffffff8f;border:2px solid #ffffffd9;box-shadow:0 10px 30px ${p.primary}1f;backdrop-filter:blur(14px)}
.pill.name{font-weight:800;color:${p.navy}}
.c{position:absolute;left:70px;right:70px;text-align:center}
.fit{white-space:nowrap}
.big{font-weight:900;color:${p.primary};line-height:1.02}
.big small{font-size:.4em;font-weight:800;color:${p.navy};margin-left:10px}
.lab{display:inline-block;font-weight:800;font-size:46px;color:#fff;background:${p.green};padding:12px 34px;border-radius:999px;
  box-shadow:0 10px 30px ${p.green}40}
.cap{font-weight:600;font-size:46px;color:#3C4E6B;line-height:1.35}
.hl{color:${p.primary};background:linear-gradient(transparent 64%,${p.accent} 64% 90%,transparent 90%);padding:0 4px}
.src{font-weight:600;font-size:30px;color:#4F6283}
/* 유리 카드 */
.glass{position:absolute;border-radius:44px;background:linear-gradient(140deg,#ffffffb3 0%,#ffffff40 100%);
  border:2px solid #ffffffe6;box-shadow:0 30px 70px ${p.primary}2e, inset 0 1px 0 #fff;backdrop-filter:blur(18px)}
.glass .t{position:absolute;left:34px;top:30px;z-index:1;display:flex;gap:14px;align-items:center;font-weight:800;font-size:38px;color:${p.navy}}
.glass .t i{width:42px;height:42px;border-radius:50%;background:${p.primary};display:block;box-shadow:inset -6px -6px 12px #00000026}
.glass.dim{opacity:.55}.glass.dim .t i{background:#8FB0E3}
.glass.on{background:linear-gradient(140deg,#ffffffe6 0%,#ffffff8c 100%);border-color:#fff}
.glass.on .t i{background:${p.accent}}
.glass .bar{position:absolute;left:34px;right:34px;bottom:34px;height:14px;border-radius:7px;background:#ffffffb3}
.glass .bar b{display:block;height:100%;border-radius:7px;background:${p.primary}66}
/* 광택 구슬 */
.orb{position:absolute;border-radius:50%;
  background:radial-gradient(circle at 50% 50%,${p.primary} 0%,#3C82E3 32%,#9EC1F0 62%,#EEF4FD 84%,#FFFFFF 100%);
  border:6px solid #ffffffe6;box-shadow:0 40px 80px ${p.primary}40,inset 0 -20px 40px #ffffff80}
.orb:after{content:'';position:absolute;left:14%;top:30%;width:7%;height:7%;border-radius:50%;background:#fff}
.orb.g{background:radial-gradient(circle at 50% 50%,${p.green} 0%,${p.lightgreen} 40%,#D9F0C4 70%,#FFFFFF 100%)}
.bust{position:absolute;left:50%;width:560px;height:640px;margin-left:-280px;border-radius:280px 280px 60px 60px;
  background:linear-gradient(180deg,#ffffffb3 0%,#ffffff33 100%);border:2px solid #ffffffcc;backdrop-filter:blur(10px)}
/* 문장 카드 */
.panel{position:absolute;left:90px;right:90px;border-radius:56px;padding:70px 60px;text-align:center;
  background:linear-gradient(150deg,#ffffffd9 0%,#ffffff73 100%);border:2px solid #fff;box-shadow:0 30px 80px ${p.primary}2e;backdrop-filter:blur(18px)}
.panel .l{font-weight:900;font-size:120px;line-height:1.28;color:${p.navy}}
.panel .cap{margin-top:30px}
.row{display:flex;align-items:center;gap:30px;margin:0 auto 30px;width:760px;padding:34px 46px;border-radius:44px;font-weight:900;font-size:92px;color:${p.navy};
  background:linear-gradient(140deg,#ffffffd9 0%,#ffffff66 100%);border:2px solid #fff;box-shadow:0 20px 50px ${p.primary}26;backdrop-filter:blur(14px)}
.row b{flex:none;width:70px;height:70px;border-radius:50%;background:${p.green};color:#fff;font-size:42px;display:flex;align-items:center;justify-content:center}
.row.em{background:linear-gradient(140deg,${p.primary} 0%,#3C82E3 100%);color:#fff;border-color:#ffffff99}.row.em b{background:${p.accent};color:${p.navy}}
/* 파란 화면(teaser·thumb) */
.deep{background:linear-gradient(180deg,#3C82E3 0%,${p.primary} 45%,${p.navy} 100%)}
.deep .ring{border-color:#ffffff26;box-shadow:inset 0 0 120px #ffffff26}
.deep .pill{background:#ffffff26;border-color:#ffffff59;color:#fff}.deep .pill.name{color:#fff}
.deep .l{font-weight:900;color:#fff;line-height:1.22}
.deep .cap{color:#D6E6FF}
.chip{display:inline-block;font-weight:800;font-size:46px;padding:14px 36px;border-radius:999px;background:${p.accent};color:${p.navy}}
`;
}

const header = (v, ch) => (v.header === false ? '' :
  `<div class="hd"><span class="pill name">${esc(ch.name)}</span>${ch.series ? `<span class="pill">${esc(ch.series)}</span>` : ''}</div>`);

/** 가운데 장식: 유리 카드 3장 + 구슬. labels 가 있으면 카드 제목으로, on 번째 카드만 밝게 */
function cluster(top, { labels = [], on = -1, orb = 300 } = {}) {
  const L = labels.length ? labels : ['', '', ''];
  const card = (i, x, y, w, h, rot) => {
    const cls = on < 0 ? '' : i === on ? 'on' : 'dim';
    const t = L[i] ? `<div class="t"><i></i>${esc(L[i])}</div>` : '';
    return `<div class="glass ${cls}" style="left:${x}px;top:${top + y}px;width:${w}px;height:${h}px;transform:perspective(1200px) rotateY(${rot}deg)">${t}</div>`;
  };
  return `${card(0, -40, 40, 420, 300, 16)}${card(2, 700, 60, 400, 290, -16)}${card(1, 300, 150, 480, 240, 0)}
<div class="orb" style="left:${540 - orb / 2}px;top:${top - orb * 0.62}px;width:${orb}px;height:${orb}px"></div>`;
}

export function glassHtml(visual, p, ch) {
  const v = visual || {};
  const lines = (Array.isArray(v.lines) ? v.lines : String(v.headline || '').split('\n')).map((s) => String(s).trim()).filter(Boolean);
  const isEm = (l) => v.emphasis && (l === v.emphasis || l.includes(v.emphasis));
  const steps = String(v.step || '').match(/^(\d+)\s*\/\s*(\d+)$/);
  const labels = v.cluster || ch.cluster || [];
  const on = steps ? +steps[1] - 1 : -1;
  let body;
  switch (v.layout || 'text') {
    case 'hook':
      body = `<body><div class="ring"></div>${header(v, ch)}
<div class="c" style="top:330px">${lines.map((l) => `<div class="big fit" style="font-size:138px;color:${isEm(l) ? p.primary : p.navy}">${isEm(l) ? `<span class="hl">${esc(l)}</span>` : esc(l)}</div>`).join('')}
${v.sub ? `<div class="cap" style="margin-top:28px">${esc(v.sub)}</div>` : ''}</div>
${cluster(900, { labels, on })}</body>`;
      break;
    case 'stat':
      body = `<body><div class="ring"></div>${header(v, ch)}
<div class="c" style="top:300px"><span class="lab">${esc(v.label)}</span>
<div class="big fit" style="font-size:230px;margin-top:34px"><span class="hl">${esc(v.value)}</span>${v.unit ? `<small>${esc(v.unit)}</small>` : ''}</div>
${v.sub ? `<div class="cap" style="margin-top:22px">${esc(v.sub)}</div>` : ''}
${v.source ? `<div style="margin-top:26px"><span class="pill src">${esc(v.source)}</span></div>` : ''}</div>
${cluster(1010, { labels, on, orb: 220 })}</body>`;
      break;
    case 'list':
      body = `<body><div class="ring"></div>${header(v, ch)}
<div class="orb" style="left:780px;top:300px;width:220px;height:220px"></div>
<div class="c" style="top:500px">${lines.map((l, i) => `<div class="row fit ${v.emphasis && l === v.emphasis ? 'em' : ''}"><b>${i + 1}</b>${esc(l)}</div>`).join('')}
${v.sub ? `<div class="cap">${esc(v.sub)}</div>` : ''}</div></body>`;
      break;
    case 'teaser':
      body = `<body class="deep"><div class="ring"></div>${header(v, ch)}
<div class="orb" style="left:390px;top:380px;width:300px;height:300px"></div>
<div class="c" style="top:760px">${v.chip ? `<span class="chip">${esc(v.chip)}</span>` : ''}
${lines.map((l) => `<div class="l fit" style="font-size:96px;margin-top:30px">${esc(l)}</div>`).join('')}
${v.sub ? `<div class="cap" style="margin-top:30px">${esc(v.sub)}</div>` : ''}</div></body>`;
      break;
    case 'thumb':
      body = `<body><div class="ring"></div>${header(v, ch)}
<div class="c" style="top:330px">${v.chip ? `<span class="lab" style="background:${p.primary}">${esc(v.chip)}</span>` : ''}
${lines.map((l) => `<div class="big fit" style="font-size:180px;margin-top:20px;color:${isEm(l) ? p.primary : p.navy}">${isEm(l) ? `<span class="hl">${esc(l)}</span>` : esc(l)}</div>`).join('')}
${v.sub ? `<div class="cap" style="margin-top:30px;font-weight:800;font-size:60px;color:${p.navy}">${esc(v.sub)}</div>` : ''}</div>
${cluster(1180, { labels, on: -1, orb: 280 })}</body>`;
      break;
    default: {
      body = `<body><div class="ring"></div>${header(v, ch)}
<div class="orb" style="left:770px;top:420px;width:230px;height:230px;z-index:2"></div>
<div class="orb g" style="left:96px;top:1050px;width:120px;height:120px;z-index:2"></div>
<div class="panel" style="top:560px">${lines.map((l) => `<div class="l fit">${isEm(l) ? `<span class="hl">${esc(l)}</span>` : esc(l)}</div>`).join('')}
${v.sub ? `<div class="cap">${esc(v.sub)}</div>` : ''}</div></body>`;
    }
  }
  const fitJs = `<script>document.fonts.ready.then(()=>{for(const el of document.querySelectorAll('.fit')){const ps=getComputedStyle(el.parentElement);
const avail=el.parentElement.clientWidth-parseFloat(ps.paddingLeft)-parseFloat(ps.paddingRight);const d=el.style.display;el.style.display='inline-block';
let s=parseFloat(getComputedStyle(el).fontSize);while(el.getBoundingClientRect().width>avail+1&&s>40){s-=4;el.style.fontSize=s+'px'}el.style.display=d}document.body.dataset.ready='1'})</script>`;
  return `<!doctype html><html lang="ko"><head><meta charset="utf-8"><style>${css(p)}</style></head>${body.replace('</body>', fitJs + '</body>')}</html>`;
}
