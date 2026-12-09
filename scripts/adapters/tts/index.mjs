// TTS 어댑터 — config/channel.yaml 의 adapters.tts 로 선택
//  공통 인터페이스: synthesize({ text, outPath, env }) → { path, duration } | null
//  - none    : 음성 없음(자막만). 키 없이 동작하는 기본값
//  - command : 로컬 TTS 프로그램 호출. .env 의 TTS_COMMAND 에 "{text_file}" "{out}" 자리표시자 사용
//              예) TTS_COMMAND=my-tts --in {text_file} --out {out}
//  외부 API 를 붙이려면 같은 인터페이스로 파일을 하나 추가하고 아래 ADAPTERS 에 등록한다.
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const none = { name: 'none', async synthesize() { return null; } };

const command = {
  name: 'command',
  async synthesize({ text, outPath, env }) {
    const tpl = env.TTS_COMMAND;
    if (!tpl) throw new Error('adapters.tts=command 인데 .env 에 TTS_COMMAND 가 없습니다.');
    const textFile = outPath.replace(/\.\w+$/, '.txt');
    fs.writeFileSync(textFile, text);
    const cmd = tpl.replaceAll('{text_file}', JSON.stringify(textFile)).replaceAll('{out}', JSON.stringify(outPath));
    const r = spawnSync(cmd, { shell: true, stdio: 'inherit' });
    if (r.status !== 0 || !fs.existsSync(outPath)) throw new Error(`TTS 명령 실패: ${cmd}`);
    return { path: outPath, duration: null };
  },
};

const ADAPTERS = { none, command };
export function getTTS(name = 'none') {
  const a = ADAPTERS[name];
  if (!a) throw new Error(`알 수 없는 TTS 어댑터: ${name} (사용 가능: ${Object.keys(ADAPTERS).join(', ')})`);
  return a;
}
