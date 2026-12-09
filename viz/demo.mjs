// 데모 모드: 실제 /produce 흐름과 같은 순서의 가짜 이벤트를 계속 재생한다.
// 짝수 번째 편은 검수 반려 → 재작업 흐름을 보여 준다.
import fs from 'node:fs';

const TOPICS = [
  '김장철 절임배추 예약 방법',
  '보이스피싱 문자 3초 구별법',
  '로컬푸드 직매장 제철 딸기 고르기',
  '농협 모바일 앱 처음 쓰는 법',
  '주말농장 겨울 마늘 심기',
  '조합원 교육 프로그램 신청 안내',
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);

export async function runDemo(file, { speed = 1 } = {}) {
  let job = null;
  const emit = (agent, status, task, note = '', extra = {}) => {
    const ev = { ts: new Date().toISOString(), agent, status, task, note, job, ...extra };
    fs.appendFileSync(file, JSON.stringify(ev) + '\n');
  };
  const gap = (a = 1400, b = 2600) => sleep(rand(a, b) / speed);

  // 부서 한 바퀴: start → working… → handoff → done
  async function dept(agent, desc, steps, to, handoffTask) {
    emit(agent, 'start', desc);
    await gap();
    for (const [task, note] of steps) {
      emit(agent, 'working', task, note || '');
      await gap();
    }
    if (to) {
      emit(agent, 'handoff', handoffTask, '', { to });
      await gap(2600, 3400); // 서류 들고 걷는 시간
    }
    emit(agent, 'done', `${desc.split(' — ')[0]} 작업 종료`, '');
    await gap(800, 1400);
  }

  const writer = (round) => dept('writer', `writer — ${job} 대본 작성${round ? ' (재작업)' : ''}`, round
    ? [['rework.md 지시 확인', ''], ['훅 다시 쓰는 중', '상황 찌르기 패턴'], ['script.md 저장', 'AI 티 점수 88 / 기준 75 → 통과']]
    : [['훅 3안 쓰는 중', ''], ['script.md 재작성 필요', 'AI 티 점수 64 / 기준 75 → 기준 미달'], ['어미·문장 길이 고치는 중', ''], ['script.md 저장', 'AI 티 점수 81 / 기준 75 → 통과']],
  'designer', 'script.md 전달');

  const rest = async () => {
    await dept('designer', `designer — ${job} 스토리보드·썸네일`, [['장면 나누는 중', '9컷'], ['썸네일 문구 배치 중', ''], ['storyboard.json 저장', ''], ['thumbnail.png 저장', '']], 'editor', '스토리보드 전달');
    await dept('editor', `editor — ${job} 영상 조립`, [['장면 이미지 만드는 중', ''], ['자막 번인 중', ''], ['video.mp4 저장', '1080x1920 · 42초']], 'marketer', '영상 전달');
    await dept('marketer', `marketer — ${job} 제목·설명`, [['제목 5안 쓰는 중', ''], ['업로드 시간 고르는 중', '목 19:30'], ['meta.json 저장', 'AI 티 점수 90 / 기준 75 → 통과']], 'reviewer', 'meta.json 전달');
  };

  for (let n = 1; ; n++) {
    const topic = TOPICS[(n - 1) % TOPICS.length];
    job = `demo-${String(n).padStart(2, '0')}`;
    emit('producer', 'working', `새 작업 ${job} 개설`, `주제: ${topic}`);
    await gap();
    await dept('producer', `producer — ${job} 작업지시서`, [['이번 주 일정 확인 중', '주 1편'], ['plan.md 저장', '']], 'planner', '작업지시서 전달');
    await dept('planner', `planner — ${job} 기획안 3개`, [['주제 후보 찾는 중', topic], ['기획안 3개 비교 중', ''], ['출처 표 정리 중', ''], ['brief.md 저장', '']], 'writer', 'brief.md 전달');
    await writer(0);
    await rest();

    const reject = n % 2 === 0;
    emit('reviewer', 'start', `reviewer — ${job} 검수`);
    await gap();
    for (const t of ['AI 티 점수 확인 중', '출처 대조 중', '저작권·정책 점검 중']) { emit('reviewer', 'working', t); await gap(); }

    if (reject) {
      emit('reviewer', 'working', 'review.md 저장', 'verdict: reject → writer');
      await gap(800, 1200);
      emit('writer', 'rejected', '훅이 일반론이에요', '첫 문장에 장면이 없음', { by: 'reviewer' });
      await gap(3000, 3600);
      emit('reviewer', 'done', 'reviewer 작업 종료', '반려 1/2');
      await gap();
      await dept('producer', `producer — ${job} 재작업 지시`, [['반려 사유 정리 중', ''], ['rework.md 저장', '작가팀 1/2회']], 'writer', '재작업 지시 전달');
      await writer(1);
      await rest();
      emit('reviewer', 'start', `reviewer — ${job} 재검수`);
      await gap();
      emit('reviewer', 'working', '고친 훅 확인 중');
      await gap();
    }
    emit('reviewer', 'working', 'review.md 저장', 'verdict: approve');
    await gap();
    emit('reviewer', 'handoff', '검수 결과 전달', '', { to: 'producer' });
    await gap(2600, 3400);
    emit('reviewer', 'done', 'reviewer 작업 종료', '승인');
    await gap(800, 1200);
    emit('producer', 'done', `${job} 업로드 대기`, `output/${job}`);
    await sleep(rand(9000, 14000) / speed); // 쉬는 시간 — 대기 동작 구경
  }
}
