---
name: produce
description: 유튜브 쇼츠 1편을 기획부터 검수까지 제작팀 순서대로 진행한다. 중단된 작업은 이어서 진행한다.
argument-hint: "[주제 | auto | resume <id>]"
disable-model-invocation: true
allowed-tools: Bash(node scripts/*) Bash(python3 scripts/*) Bash(ffprobe *) Read Glob
---

# /produce — 쇼츠 1편 제작

인자: `$ARGUMENTS` (비어 있으면 `auto`)

너(메인 세션)는 팀장을 대신해 부서를 순서대로 호출하는 진행자다. **대본·디자인·영상을 직접 만들지 않는다.** 모든 산출물은 해당 부서 서브에이전트가 만든다.

## 0. 작업 준비
- 인자가 `resume <id>` 면: `node scripts/job.mjs use <id>`
- 그 외: `node scripts/job.mjs new "<인자 또는 auto>"` → 출력된 id 를 기억
- producer 서브에이전트 호출: "작업 {id} 개설. plan.md 작성" (이미 plan.md 가 있으면 생략)

## 1. 반복 진행
아래를 반복한다. 매 회 `node scripts/job.mjs next {id}` 결과로 다음 행동을 정한다.

| next 결과 | 할 일 |
|---|---|
| planner / writer / designer / editor / marketer / reviewer | 해당 서브에이전트 호출 |
| `reject:<부서>` | 2. 반려 처리 |
| `finalize` | 3. 마무리 |
| `hold` | 멈추고 사용자에게 review.md 의 `hold_reason` 과 운영자 확인 목록을 보여 준다. 확인이 끝나면 운영자가 값을 반영하고 review.md 를 지운 뒤 다시 `/produce` 로 이어 간다(반려 횟수에 들어가지 않는다) |

서브에이전트 호출 규칙
- description: `<부서> — {id} <할 일>` (사무실 화면 말풍선에 그대로 보인다)
- prompt 에 반드시 포함: 작업 id, 작업 폴더 `work/{id}/`, 읽어야 할 이전 산출물, `rework.md` 가 있으면 "rework.md 의 지시를 최우선으로 반영"
- 부서가 끝나면 산출물 파일이 실제로 생겼는지 확인한다. 없으면 같은 부서를 한 번 더 부르고, 그래도 없으면 멈추고 사용자에게 알린다.

## 2. 반려 처리
1. `node scripts/job.mjs reject {id} <부서> "<review.md 의 반려 사유 한 줄>"`
   - 해당 부서와 이후 부서 산출물(및 review.md)이 `_rejected/` 로 옮겨진다.
2. 종료 코드 3(같은 부서 반려 3회째) → producer 에게 "한도 초과 요약" 을 맡기고 **진행을 멈춘 뒤 사용자에게 보고**한다.
3. 아니면 producer 호출: "review 반려 내용으로 {부서} 재작업 지시서 rework.md 작성" → 1번 반복으로 돌아간다.

## 3. 마무리
1. `node scripts/job.mjs finalize {id}` → `output/{날짜}_{id}/`, 상태 "업로드 대기"
2. 사용자에게 보고: 추천 제목, 영상 길이, AI 점수, 반려 이력, 출력 폴더 경로
3. 업로드는 하지 않는다. 사용자가 확인 후 `node scripts/upload.mjs <폴더> --confirm` 으로만 업로드한다. 준법감시 확인 대기 편은 심의 후 `--compliance-ok` 도 필요하다.

## 원칙
- 각 단계 산출물은 파일로 남는다. 중간에 끊겨도 `/produce resume {id}` 로 이어진다.
- 조회수·댓글·좋아요를 조작하는 행동은 어떤 경우에도 하지 않는다.
