#!/usr/bin/env node
// Claude Code 훅 → state/events.jsonl 자동 기록
//  PreToolUse(Agent)   : 팀 에이전트 호출 직전 → start
//  SubagentStop        : 팀 에이전트 종료     → done
//  PostToolUse(Write|Edit) : work/{id}/ 산출물 저장 → working
//                            script.md·meta.json 은 AI 티 점수 검사, 미달이면 재작성 요구
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { appendEvent, TEAM, OUTPUTS, ROOT, DEPT_LABEL, setCurrentJob } from '../../scripts/lib/events.mjs';

let raw = '';
for await (const chunk of process.stdin) raw += chunk;
let input;
try { input = JSON.parse(raw || '{}'); } catch { process.exit(0); }

const strip = (name = '') => String(name).split(':').pop(); // 플러그인 접두사 제거
const ev = input.hook_event_name;

try {
  if (ev === 'PreToolUse' && ['Agent', 'Task'].includes(input.tool_name)) {
    const agent = strip(input.tool_input?.subagent_type);
    if (TEAM.includes(agent)) {
      appendEvent({ agent, status: 'start', task: input.tool_input?.description || `${DEPT_LABEL[agent]} 작업 시작` });
    }
  } else if (ev === 'SubagentStop') {
    const agent = strip(input.agent_type);
    if (TEAM.includes(agent)) {
      appendEvent({ agent, status: 'done', task: `${DEPT_LABEL[agent]} 작업 종료`, note: input.last_assistant_message || '' });
    }
  } else if (ev === 'PostToolUse' && ['Write', 'Edit', 'MultiEdit'].includes(input.tool_name)) {
    const file = input.tool_input?.file_path || '';
    const rel = path.relative(ROOT, path.resolve(input.cwd || ROOT, file)).split(path.sep).join('/');
    const m = rel.match(/^work\/([^/]+)\/([^/]+)$/);
    if (!m) process.exit(0);
    const [, job, name] = m;
    setCurrentJob(job);
    const owner = Object.entries(OUTPUTS).find(([, files]) => files.includes(name))?.[0];
    if (!owner) process.exit(0);

    let note = '';
    if (name === 'script.md' || name === 'meta.json') {
      const py = process.env.PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
      const r = spawnSync(py, [path.join(ROOT, 'scripts', 'ai_score.py'), path.join(ROOT, rel)], { encoding: 'utf8' });
      if (r.error) {
        note = 'AI 점수기 실행 실패(Python 확인)';
      } else {
        const report = (r.stdout || '').trim();
        note = report.split('\n')[0];
        if (r.status === 1) {
          appendEvent({ agent: owner, status: 'working', task: `${name} 재작성 필요`, note, job });
          // PostToolUse 의 decision:block 은 Claude 에게 사유를 되돌려 재작성을 유도한다
          console.log(JSON.stringify({
            decision: 'block',
            reason: `humanize-ko 기준 미달: ${rel}\n${report}\n금지 표현·어미 반복·문장 길이를 고쳐 다시 저장하세요.`,
          }));
          process.exit(0);
        }
      }
    }
    appendEvent({ agent: owner, status: 'working', task: `${name} 저장`, note, job });
  }
} catch (e) {
  // 기록 실패가 제작을 막지 않도록 조용히 종료
  console.error(`[team-events] ${e.message}`);
}
process.exit(0);
