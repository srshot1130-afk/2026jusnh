# 중울산농협 쇼츠 제작팀 (Claude Code)

Claude Code의 서브에이전트·스킬·훅으로 만든 부서별 AI 제작팀입니다. `/produce` 한 번으로 기획 → 대본 → 디자인 → 편집 → 마케팅 → 검수를 거쳐 30~50초 세로 쇼츠 1편을 만들고, "업로드 대기" 상태로 정리합니다. 작업 상황은 픽셀아트 사무실 화면에서 실시간으로 볼 수 있습니다.

![픽셀 사무실](docs/office-demo.png)

## 1. 설치

| 프로그램 | 버전 | 용도 | 설치 |
|---|---|---|---|
| Node.js | 20 이상 | 작업 관리, 영상 조립, 사무실 서버 | https://nodejs.org (LTS) |
| Python | 3.11 이상 | AI 티 점수기 | https://www.python.org |
| FFmpeg | 6 이상 (libass·freetype 포함) | 영상·썸네일 생성 | Windows: `winget install Gyan.FFmpeg` / macOS: `brew install ffmpeg` / Ubuntu: `sudo apt install ffmpeg` |
| Claude Code | 최신 | 제작팀 실행 | https://code.claude.com |

- 외부 npm·pip 패키지는 쓰지 않습니다. `npm install` 이 필요 없습니다.
- Windows 에서 `python3` 명령이 없으면 `.env` 에 `PYTHON=python` 을 적습니다.
- 설치 확인: `npm test` (작업 흐름 테스트 5개 + 점수기 테스트 3개)

## 2. 처음 설정

1. `config/channel.yaml` — 채널 주제·타깃·톤·주간 편수·브랜드 색을 확인합니다. "가정값", "임시값" 표시는 실제 값으로 바꿉니다.
   - **브랜드 색은 임시값입니다.** 농협 CI 가이드의 색상 코드로 바꾸세요.
   - `compliance` 의 결재선(`approval_line`)을 실제 절차에 맞게 고칩니다.
2. `config/banned_phrases.txt` — AI 티 나는 표현을 계속 추가합니다(형식은 파일 맨 위 설명 참고).
3. `references/scripts/` — 채널에서 반응이 좋았던 대본을 넣으면 작가팀이 그 말투를 따릅니다(본인 또는 허락받은 대본만).
4. API 키가 필요하면 `.env.example` 을 `.env` 로 복사해 채웁니다. `.env` 는 커밋되지 않습니다. 키가 없어도 기본값(자막 + 글자 카드 영상)으로 동작합니다.

## 3. 제작

Claude Code 에서 이 폴더를 열고 실행합니다.

```
/produce 김장철 절임배추 예약 안내      # 주제 지정
/produce auto                           # 기획팀이 주제 발굴
/produce resume 261209-01               # 중단된 작업 이어서
```

| 순서 | 부서 | 산출물 (`work/{id}/`) |
|---|---|---|
| 0 | 팀장 producer | plan.md (작업지시서), 반려 시 rework.md |
| 1 | 기획팀 planner | brief.md (기획안 3개 → 1개, 출처표) |
| 2 | 작가팀 writer | script.md (3초 훅, 대본, 자막 표) |
| 3 | 디자인팀 designer | storyboard.json, thumbnail.png |
| 4 | 편집팀 editor | video.mp4, edit_log.md |
| 5 | 마케팅팀 marketer | meta.json (제목 5안, 설명, 해시태그, 업로드 시간) |
| 6 | 검수팀 reviewer | review.md (승인 / 해당 부서 반려) |

- 검수 반려 시 해당 부서와 그 뒤 부서의 산출물이 `_rejected/` 로 보관되고, 팀장이 재작업 지시서를 씁니다. 같은 부서 반려는 2회까지, 3회째는 멈추고 사람에게 넘깁니다.
- 승인되면 `output/{날짜}_{id}/` 에 정리되고 `status.json` 이 "업로드 대기"가 됩니다. 금융상품이 나오는 편은 "준법감시 확인 대기"가 됩니다.
- 운영자가 직접 반려할 때: `node scripts/job.mjs reject <id> <부서> "<사유>"` 후 `/produce resume <id>`

## 4. 게시 전 운영자 체크리스트

`review.md` 의 "운영자 확인 사항"을 먼저 봅니다. 그 밖에 매 편 확인합니다.

- [ ] 영상을 끝까지 소리 끄고 봤을 때 자막만으로 이해되는가
- [ ] 대본·설명의 사실(전화번호, 제도, 수치)을 `brief.md` 출처 원문에서 직접 확인했는가
- [ ] 금융상품(예금·대출·보험·카드)이 나오면 준법감시 심의를 받았는가
- [ ] 조합원·직원·고객 얼굴·목소리·이름이 나오면 동의서가 있는가
- [ ] 조합장 선거 등 선거 관련 기간의 홍보물 게시 제한 지침에 걸리지 않는가
- [ ] 실사처럼 보이는 AI 합성 장면이 있으면 `meta.json` 의 `ai_disclosure` 가 true 인가
- [ ] 결재(`approval_line`)를 마쳤는가

## 5. YouTube 업로드

업로드는 사람이 확인한 뒤에만 합니다. `--confirm` 이 없으면 미리보기만 출력합니다.

```
node scripts/upload.mjs output/2026-12-09_261209-01              # 미리보기
node scripts/upload.mjs output/2026-12-09_261209-01 --confirm    # 업로드 (기본 비공개)
  --privacy unlisted|public          공개 범위
  --publish-at 2026-12-10T19:30:00+09:00   예약 공개 (비공개로 올린 뒤 지정 시각 공개)
  --compliance-ok                    준법감시 확인 대기 편을 심의 완료 후 올릴 때
```

"업로드 대기"·"준법감시 확인 대기"가 아닌 편(반려 후 재작업 중인 이전 버전 등)과 이미 올린 편은 거부합니다.

### 처음 한 번: API 인증 정보 만들기
1. Google Cloud 콘솔에서 프로젝트를 만들고 **YouTube Data API v3** 를 사용 설정합니다.
2. **OAuth 동의 화면**을 만들고, 채널 관리 계정을 테스트 사용자로 추가합니다.
3. **사용자 인증 정보 → OAuth 클라이언트 ID**(웹 애플리케이션, 승인된 리디렉션 URI: `https://developers.google.com/oauthplayground`)를 만듭니다.
4. [OAuth 2.0 Playground](https://developers.google.com/oauthplayground) 설정(톱니바퀴)에서 "Use your own OAuth credentials"에 3번의 클라이언트 ID·비밀번호를 넣고, 범위 `https://www.googleapis.com/auth/youtube.upload` 로 승인한 뒤 **refresh token** 을 받습니다.
5. `.env` 에 `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `YOUTUBE_REFRESH_TOKEN` 을 적습니다.

주의
- OAuth 앱이 "테스트" 상태면 refresh token 이 7일 뒤 만료될 수 있습니다. 만료되면 4번을 다시 합니다.
- API 로 올린 영상은 Google 의 API 감사(audit)를 받지 않은 프로젝트에서 비공개로 제한될 수 있습니다. 공개는 YouTube Studio 에서 직접 전환하는 것을 기본으로 합니다.
- 업로드는 하루 API 할당량을 많이 씁니다. 주 1편 운영에는 문제가 없습니다.
- 쇼츠는 맞춤 썸네일 적용 방식이 일반 영상과 달라 `thumbnail.png` 는 자동 업로드하지 않습니다. 필요하면 YouTube 앱·Studio 에서 지정합니다.

## 6. 픽셀 사무실

```
npm run office          # http://localhost:4000 — 실제 작업 기록(state/events.jsonl) 실시간 표시
npm run office:demo     # 가짜 이벤트 재생 (state/demo-events.jsonl, 실제 기록과 분리)
node viz/server.mjs --demo --speed 3 --port 4100
```

서버를 띄울 수 없는 곳(클라우드 실행, 공유용)에서는 실제 제작 기록을 재생하는 HTML 한 파일로 내보낼 수 있습니다. 브라우저에서 더블클릭으로 열립니다.
```
npm run office:export                 # docs/office-replay.html (전체 기록)
npm run office:export -- 261209-01    # 특정 작업만
```

| 상태 | 화면 |
|---|---|
| start / working | 자리로 돌아가 타이핑, 모니터 켜짐, 말풍선에 현재 작업 |
| handoff | 서류를 들고 다음 부서 책상까지 걸어가 전달 |
| rejected | 반려한 쪽이 빨간 서류를 가져다주고, 반려 부서 머리 위 빨간 느낌표 → 자기 자리 복귀 |
| done | "완료!", 화이트보드 칸반(대기/진행/검수/완료) 카드 이동 |
| 대기 | 커피, 기지개, 보드 확인 |

이벤트는 Claude Code 훅(`.claude/settings.json`)이 서브에이전트 시작·종료와 산출물 저장 때 자동 기록하고, 각 부서가 진행 단계·인계·반려를 `node scripts/event.mjs` 로 기록합니다. 형식: `{"ts","agent","status","task","note","job"}` (+ `to`, `by`)

## 7. AI 티 점수 기준 조정

`python3 scripts/ai_score.py work/<id>/script.md` — 100점에서 감점, `config/quality.json` 의 `ai_score_min`(기본 75) 이상이면 통과. 작가팀·마케팅팀이 파일을 저장하면 훅이 자동 검사하고, 미달이면 재작성을 요구합니다.

| 감점 항목 | 기준 |
|---|---|
| 금지 표현 | `config/banned_phrases.txt` |
| 같은 어미 3연속 / 한 어미 쏠림 | 끝 2글자 기준, 50% 초과 |
| 문장 끝 글자 쏠림 | 모든 문장이 '요'로 끝나는 등 85% 초과 |
| 합니다체 비율 | 해요체 채널에서 40% 초과 |
| 글말 접속사 반복 | 또한·따라서·게다가·이처럼 등 2회 이상 |
| 문장 길이 편차 부족 | 변동계수 0.35 미만 |
| 느낌표·이모지·[대괄호] | 느낌표 2개, 이모지 1개 초과 |
| 나열식 | 줄머리 또는 문장 속 1. 2. 3. |
| 구체 디테일 없음 | 숫자·장소·상황 단서 0개 |

조정 방법
1. AI 티가 나는데 통과한 문장은 `tests/fixtures/ai_*.md`, 좋은데 떨어진 대본은 `tests/fixtures/good_*.md` 로 저장합니다.
2. `config/banned_phrases.txt` 나 `config/quality.json` 을 고칩니다.
3. `npm test` — ai_* 는 모두 미달, good_* 는 모두 통과해야 합니다.

현재 기준: AI 투 예문 6개 최고 56점, 사람 말투 3개 모두 100점.

## 8. 어댑터 (외부 서비스 교체)

`config/channel.yaml` 의 `adapters` 에서 고릅니다.

| 종류 | 값 | 설명 |
|---|---|---|
| tts | `none` (기본) | 음성 없음, 무음 트랙 + 자막 |
| | `command` | `.env` 의 `TTS_COMMAND` 로 로컬 TTS 프로그램 실행 (`{text_file}`, `{out}` 자리표시자) |
| image | `solid` (기본) | 단색 배경 + 글자 카드 |
| | `local` | storyboard 의 `visual.image` (assets/images/…) 사용, 출처·라이선스는 storyboard.assets 에 기록 |
| renderer | `ffmpeg` | Remotion 은 미구현 |
| card | `html` (기본) | 농협 색 카드 디자인. 장면을 HTML 카드(hook·stat·text·list·teaser)로 그려 Playwright(Chromium)로 PNG 를 찍은 뒤 FFmpeg 로 잇습니다. `npm i -D playwright && npx playwright install chromium` 필요 |
| | `drawtext` | 예전 방식(단색 배경 + 큰 글자). Playwright 가 없는 PC 용 |

다른 TTS·이미지 생성 서비스는 `scripts/adapters/tts|image/` 에 같은 인터페이스로 파일을 추가하고 `ADAPTERS` 에 등록하면 됩니다. 키는 `.env` 에 둡니다. 실사형 AI 합성 이미지를 쓰면 storyboard `ai_generated_visuals: true` 로 표시되고, 업로드 시 YouTube 합성 콘텐츠 표시(`containsSyntheticMedia`)에 반영됩니다.

## 9. 폴더 구조

| 경로 | 내용 |
|---|---|
| `.claude/agents/` | 부서 7개 서브에이전트 |
| `.claude/skills/` | produce(`/produce`), humanize-ko, hook-writing, channel-voice, thumbnail-style |
| `.claude/settings.json`, `.claude/hooks/` | 이벤트 자동 기록, AI 티 자동 검사 |
| `config/` | channel.yaml, banned_phrases.txt, quality.json |
| `scripts/` | job.mjs(작업·반려·정리), event.mjs, ai_score.py, render.mjs, thumbnail.mjs, upload.mjs, adapters/ |
| `assets/fonts/` | Black Han Sans, Pretendard Medium~Black (OFL, 라이선스 파일 포함) |
| `viz/` | 사무실 서버·데모·화면 |
| `tests/` | `npm test` |
| `work/`, `output/`, `state/` | 작업물·완성본·이벤트 기록 (커밋 제외) |

## 10. 알려진 제한

- 브랜드 색(`channel.yaml` brand.colors)은 농협 계열사 공개 CI 값으로 넣은 임시값입니다. 농협중앙회 CI 가이드 원본 값을 받으면 이 파일만 바꾸면 카드·썸네일·자막 상자 색이 모두 바뀝니다.
- 음성(TTS) 기본값이 없어 자막 영상입니다. 음성을 넣으려면 TTS 어댑터를 연결합니다.
- 기획·검수팀의 사실 확인은 웹 검색에 의존합니다. 실행 환경에서 공공기관 사이트 접속이 막히면 검색 결과 발췌로만 확인하므로, 게시 전에 운영자가 원문을 직접 확인해야 합니다.
- 서브에이전트는 다른 서브에이전트를 부를 수 없어, 부서 호출은 메인 세션이 `/produce` 절차에 따라 진행합니다.

## 11. 원칙

- 타인의 영상·음원·이미지를 무단으로 쓰지 않습니다. 사실 정보의 출처는 brief.md 에 기록합니다.
- 실사형 AI 합성 장면은 YouTube 의 AI 생성 콘텐츠 표시 기준을 따릅니다.
- 업로드는 `--confirm` 없이 실행되지 않습니다. 조회수·댓글·좋아요 조작 기능은 만들지 않습니다.
