# 유튜브 쇼츠 제작팀 (Claude Code)

Claude Code 서브에이전트·스킬·훅으로 만든 부서별 AI 제작팀입니다. 진행 상황은 픽셀아트 사무실 화면으로 볼 수 있습니다(2단계에서 추가 예정).

> 진행 현황: **2단계 완료** (에이전트·스킬·이벤트 기록 + 픽셀 사무실). 설치·운영 안내는 4단계에서 보완합니다.

## 준비
- Node.js 20 이상, Python 3.11 이상(AI 티 점수기), FFmpeg(영상 조립)
- `config/channel.yaml` 에서 채널 주제·타깃·톤·주간 업로드 수를 수정합니다.
- API 키가 필요하면 `.env.example` 을 `.env` 로 복사해 넣습니다. `.env` 는 커밋되지 않습니다.

## 사용
Claude Code 에서 실행합니다.
```
/produce 회의록 빨리 쓰는 법     # 주제 지정
/produce auto                    # 기획팀이 주제 발굴
/produce resume 261209-01        # 중단된 작업 이어서
```

## 픽셀 사무실
```
npm run office        # http://localhost:4000 — state/events.jsonl 실시간 표시
npm run office:demo   # 가짜 이벤트 재생 (state/demo-events.jsonl 사용, 실제 기록과 분리)
node viz/server.mjs --demo --speed 3 --port 4100   # 재생 속도·포트 변경
```
![픽셀 사무실 데모](docs/office-demo.png)

| 상태 | 화면 |
|---|---|
| start / working | 자리로 돌아가 타이핑, 모니터 켜짐, 말풍선에 현재 작업 |
| handoff | 서류를 들고 다음 부서 책상까지 걸어가 전달 |
| rejected | 검수팀이 빨간 서류를 가져다주고, 반려 부서 머리 위에 빨간 느낌표 → 자기 자리 복귀 |
| done | "완료!" 표시, 화이트보드 칸반(대기/진행/검수/완료) 카드 이동 |
| 대기 | 커피 마시기, 기지개, 보드 확인 |

하단에 이벤트 로그, 오늘 제작 편수, 평균 제작 시간(작업 개설부터 최종 정리까지)이 나옵니다.
외부 패키지 없이 Node 20+ 만으로 동작합니다.

## 구조
| 경로 | 내용 |
|---|---|
| `.claude/agents/` | producer·planner·writer·designer·editor·marketer·reviewer |
| `.claude/skills/` | produce(슬래시 커맨드), humanize-ko, hook-writing, channel-voice, thumbnail-style |
| `.claude/settings.json` + `.claude/hooks/` | 서브에이전트 시작·종료와 산출물 저장 시 이벤트 자동 기록, 대본·메타 AI 티 자동 검사 |
| `config/` | channel.yaml, banned_phrases.txt(금지 표현 추가), quality.json(점수 기준) |
| `scripts/` | event.mjs(이벤트 기록), job.mjs(작업·반려·정리), ai_score.py(AI 티 점수) |
| `references/scripts/` | 채널 말투 기준 대본을 넣는 곳 |
| `work/{id}/` | 단계별 산출물 (커밋 제외) |
| `output/{날짜}_{id}/` | 승인된 편, "업로드 대기" (커밋 제외) |
| `state/events.jsonl` | 사무실 화면용 이벤트 로그 (커밋 제외) |
| `viz/` | 사무실 서버(server.mjs, SSE), 데모(demo.mjs), 화면(public/) |

## 수동 명령
```
node scripts/job.mjs status                 # 현재 작업 상황
python3 scripts/ai_score.py work/<id>/script.md
node scripts/event.mjs working writer "훅 고치는 중"
```

## 원칙
- 타인의 영상·음원·이미지를 무단으로 쓰지 않습니다. 사실 정보의 출처는 brief.md 에 기록합니다.
- 실사형 AI 합성 장면을 쓰면 meta.json `ai_disclosure` 를 true 로 표시합니다.
- YouTube 업로드는 `--confirm` 없이 실행되지 않습니다. 조회수·댓글 조작 기능은 없습니다.
