#!/usr/bin/env python3
"""AI 티 점수기 (humanize-ko 스킬용).

사용법
  python3 scripts/ai_score.py work/261208-01/script.md
  python3 scripts/ai_score.py work/261208-01/meta.json
  python3 scripts/ai_score.py --text "검사할 문장"
  옵션: --kind script|meta|text (기본: 파일명으로 자동 판단), --json (JSON만 출력)

점수 = 100 - 감점. config/quality.json 의 ai_score_min 이상이면 통과(exit 0), 미달이면 exit 1.
감점 항목: 금지 표현, 같은 어미 3연속, 한 어미 쏠림, 문장 길이 편차 부족,
          느낌표·이모지 과다, [대괄호 제목], 리스트 나열식 대본, 구체적 디테일(숫자·장소·상황) 없음.
표준 라이브러리만 사용합니다 (Python 3.11+).
"""
from __future__ import annotations

import argparse
import json
import re
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
CONFIG = ROOT / "config"

EMOJI_RE = re.compile(
    "[\U0001F300-\U0001FAFF\U00002600-\U000027BF\U0001F1E6-\U0001F1FF⭐⬆↔-⇿]"
)
BRACKET_TITLE_RE = re.compile(r"[\[【].{1,20}?[\]】]")
LIST_LINE_RE = re.compile(r"^\s*(?:[-*•▶✔︎✅]|\d+[.)]|[①-⑩])\s+")
# 숫자, 한글 수사+단위, 요일·시간대, 장소 단서
DETAIL_RE = re.compile(
    r"\d|"
    r"(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|스무|서른|마흔|쉰)\s?(?:시|시간|분|번|명|개|살|잔|장|달|주|층|정거장)|"
    r"(?:월요일|화요일|수요일|목요일|금요일|토요일|일요일|출근길|퇴근길|점심|회식|탕비실|엘리베이터|지하철|버스|편의점|카페|회의실|모니터|키보드)"
)
SENT_SPLIT_RE = re.compile(r"(?<=[.?!…~])\s+|\n+")
INLINE_NUM_RE = re.compile(r"(?:^|\s)[1-9][.)]\s")
# 글말 접속사: 문장 첫머리에 반복되면 설명문(AI) 투로 들린다
CONNECTORS = ("또한", "따라서", "그러므로", "게다가", "뿐만 아니라", "이처럼", "이렇듯", "더불어", "마지막으로", "결국")


def load_quality() -> dict:
    with open(CONFIG / "quality.json", encoding="utf-8") as f:
        return json.load(f)


def load_banned() -> list[dict]:
    rules = []
    path = CONFIG / "banned_phrases.txt"
    if not path.exists():
        return rules
    for raw in path.read_text(encoding="utf-8").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        allow = 0
        if " | " in line:
            line, _, n = line.rpartition(" | ")
            allow = int(n.strip()) if n.strip().isdigit() else 0
            line = line.strip()
        if line.startswith("re:"):
            pat = re.compile(line[3:])
        else:
            pat = re.compile(re.escape(line))
        rules.append({"label": line, "pattern": pat, "allow": allow})
    return rules


# ── 텍스트 추출 ──────────────────────────────────────────────

def extract_script(text: str, sections: list[str]) -> str:
    """script.md 에서 '## 훅', '## 대본' 섹션의 대사만 뽑는다."""
    text = re.sub(r"^---\n.*?\n---\n", "", text, flags=re.S)  # front matter
    parts, cur, keep = [], [], False
    for line in text.splitlines():
        m = re.match(r"^#{1,6}\s*(.+?)\s*$", line)
        if m:
            if keep:
                parts.append("\n".join(cur))
            title = m.group(1)
            keep = any(title.startswith(s) for s in sections)
            cur = []
            continue
        if keep:
            cur.append(line)
    if keep:
        parts.append("\n".join(cur))
    body = "\n".join(parts) if parts else text
    lines = []
    for line in body.splitlines():
        s = line.strip()
        if not s or s.startswith(("|", "```", "<!--")):
            continue
        s = re.sub(r"^\[?\d{1,2}:\d{2}(?:[-~]\d{1,2}:\d{2})?\]?\s*", "", s)  # [00:03] 타임코드
        s = re.sub(r"^\((?:화면|자막|효과|BGM|컷)[^)]*\)\s*", "", s)          # (화면: …) 지시문
        s = re.sub(r"^(?:나레이션|대사|N)\s*[:：]\s*", "", s)
        if s:
            lines.append(s)
    return "\n".join(lines)


def extract_meta(data: dict) -> str:
    chunks: list[str] = []
    for key in ("titles", "title"):
        v = data.get(key)
        if isinstance(v, list):
            chunks += [str(x) for x in v]
        elif isinstance(v, str):
            chunks.append(v)
    for key in ("description", "pinned_comment"):
        if isinstance(data.get(key), str):
            chunks.append(data[key])
    return "\n".join(chunks)


# ── 분석 ────────────────────────────────────────────────────

def split_sentences(text: str) -> list[str]:
    out = []
    for s in SENT_SPLIT_RE.split(text):
        s = s.strip()
        if len(re.sub(r"[\W_]", "", s)) >= 2:
            out.append(s)
    return out


def ending_of(sentence: str) -> str:
    core = EMOJI_RE.sub("", sentence)
    core = re.sub(r"[\s.?!…~\"'”’)\]」』,]+$", "", core)
    core = re.sub(r"[^가-힣A-Za-z0-9]", "", core)
    return core[-2:] if len(core) >= 2 else core


def analyze(text: str, kind: str, q: dict, banned: list[dict]) -> dict:
    w, lim = q["weights"], q["limits"]
    issues: list[dict] = []
    penalty = 0.0

    def add(kind_, pts, msg, sample=""):
        nonlocal penalty
        penalty += pts
        issues.append({"type": kind_, "penalty": round(pts, 1), "message": msg, "sample": sample[:60]})

    # 1) 금지 표현
    for r in banned:
        hits = r["pattern"].findall(text)
        over = len(hits) - r["allow"]
        if over > 0:
            m = r["pattern"].search(text)
            ctx = text[max(0, m.start() - 10): m.end() + 10].replace("\n", " ") if m else ""
            add("banned", w["banned_hit"] * over, f"금지 표현 '{r['label']}' {len(hits)}회 (허용 {r['allow']})", ctx)

    sents = split_sentences(text)
    endings = [ending_of(s) for s in sents]
    lengths = [len(re.sub(r"\s", "", s)) for s in sents]

    # 2) 같은 어미 3문장 연속
    run = 1
    for i in range(1, len(endings)):
        if endings[i] and endings[i] == endings[i - 1]:
            run += 1
            if run == 3:
                add("ending_run", w["ending_run3"], f"같은 어미 '~{endings[i]}' 3문장 연속", sents[i])
        else:
            run = 1

    # 3) 한 어미 쏠림
    dominance = 0.0
    if len(endings) >= 5:
        top = max(set(endings), key=endings.count)
        dominance = endings.count(top) / len(endings)
        if dominance > lim["ending_dominance_ratio"]:
            add("ending_dominance", (dominance - lim["ending_dominance_ratio"]) * w["ending_dominance"],
                f"어미 '~{top}' 비율 {dominance:.0%} — 어미를 섞으세요")

    # 4) 문장 길이 편차
    cv = 0.0
    if len(lengths) >= 5:
        mean = statistics.mean(lengths)
        cv = statistics.pstdev(lengths) / mean if mean else 0.0
        if cv < lim["min_length_cv"]:
            add("length_variance", (lim["min_length_cv"] - cv) * w["low_length_variance"],
                f"문장 길이가 비슷함 (변동계수 {cv:.2f} < {lim['min_length_cv']}) — 짧은 말·긴 말을 섞으세요")

    # 4-1) 마지막 글자 쏠림 (해요체로 모든 문장이 '요'로 끝나는 경우)
    if len(sents) >= 6:
        lasts = [e[-1:] for e in endings if e]
        if lasts:
            top1 = max(set(lasts), key=lasts.count)
            r1 = lasts.count(top1) / len(lasts)
            if r1 > lim.get("final_char_ratio", 0.85):
                add("final_char", (r1 - lim.get("final_char_ratio", 0.85)) * w.get("final_char_dominance", 100),
                    f"문장 끝이 '{top1}'로만 끝남 ({r1:.0%}) — 명사로 끊기·되묻기·짧은 말로 섞으세요")

    # 4-2) 합니다체 비율 (채널 톤이 해요체일 때)
    if q.get("tone_style") == "haeyo" and len(sents) >= 5:
        formal = sum(1 for e in endings if e in ("니다", "니까"))
        fr = formal / len(sents)
        if fr > lim.get("formal_ratio", 0.4):
            add("formal", (fr - lim.get("formal_ratio", 0.4)) * w.get("formal_tone", 40),
                f"합니다체 비율 {fr:.0%} — 채널 톤(해요체)보다 딱딱합니다")

    # 4-3) 글말 접속사 반복
    conn = [s for s in sents if s.lstrip("\"'“ ").startswith(CONNECTORS)]
    if len(conn) >= 2:
        add("connector", (len(conn) - 1) * w.get("connector", 6),
            f"문장 첫머리 접속사 {len(conn)}회(또한·따라서·게다가 등) — 말할 때는 '근데', '그래서' 정도면 충분해요", conn[1])

    # 5) 느낌표·이모지·대괄호 제목
    excl = text.count("!") + text.count("！")
    if excl > lim["max_exclamations"]:
        add("exclamation", (excl - lim["max_exclamations"]) * w["exclamation_over"], f"느낌표 {excl}개")
    emojis = EMOJI_RE.findall(text)
    if len(emojis) > lim["max_emojis"]:
        add("emoji", (len(emojis) - lim["max_emojis"]) * w["emoji_over"], f"이모지 {len(emojis)}개")
    for m in BRACKET_TITLE_RE.finditer(text):
        add("bracket", w["bracket_title"], "[대괄호 제목] 사용", m.group(0))

    # 6) 리스트 나열식 대본
    if kind == "script":
        for line in text.splitlines():
            if LIST_LINE_RE.match(line):
                add("list", w["list_line"], "리스트 나열식 문장 — 말로 이어서 풀어 주세요", line)
        inline = INLINE_NUM_RE.findall(text)
        if len(inline) >= 2:
            add("list", w["list_line"] * len(inline), f"문장 속 번호 나열 {len(inline)}개(1. 2. 3.) — 이야기 흐름으로 풀어 주세요")

    # 7) 구체 디테일
    if kind in ("script", "text") and len(sents) >= 3 and not DETAIL_RE.search(text):
        add("no_detail", w["no_detail"], "숫자·장소·상황 디테일이 하나도 없음 — 일반론 대신 장면 1개 이상")

    score = max(0, round(100 - penalty))
    return {
        "score": score,
        "pass": score >= q["ai_score_min"],
        "min": q["ai_score_min"],
        "stats": {
            "sentences": len(sents),
            "length_cv": round(cv, 2),
            "top_ending_ratio": round(dominance, 2),
            "exclamations": excl,
            "emojis": len(emojis),
        },
        "issues": issues,
    }


def main() -> int:
    ap = argparse.ArgumentParser(description="AI 티 점수기")
    ap.add_argument("file", nargs="?")
    ap.add_argument("--text")
    ap.add_argument("--kind", choices=["script", "meta", "text"])
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args()

    q = load_quality()
    banned = load_banned()

    if args.text is not None:
        kind, text = args.kind or "text", args.text
    elif args.file:
        p = Path(args.file)
        raw = p.read_text(encoding="utf-8")
        kind = args.kind or ("meta" if p.suffix == ".json" else "script" if p.name.startswith("script") else "text")
        if kind == "meta":
            text = extract_meta(json.loads(raw))
        elif kind == "script":
            text = extract_script(raw, q.get("script_sections", ["훅", "대본"]))
        else:
            text = raw
    else:
        text, kind = sys.stdin.read(), args.kind or "text"

    result = analyze(text, kind, q, banned)
    result["kind"] = kind
    if args.json:
        print(json.dumps(result, ensure_ascii=False))
    else:
        mark = "통과" if result["pass"] else "기준 미달 — 재작성 필요"
        print(f"AI 티 점수 {result['score']} / 기준 {result['min']} → {mark}")
        s = result["stats"]
        print(f"  문장 {s['sentences']}개, 길이 변동계수 {s['length_cv']}, 최다 어미 비율 {s['top_ending_ratio']}")
        for it in result["issues"]:
            tail = f"  «{it['sample']}»" if it["sample"] else ""
            print(f"  -{it['penalty']:>4}  {it['message']}{tail}")
    return 0 if result["pass"] else 1


if __name__ == "__main__":
    sys.exit(main())
