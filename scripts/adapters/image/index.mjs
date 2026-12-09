// 이미지 어댑터 — config/channel.yaml 의 adapters.image 로 선택
//  공통 인터페이스: resolve(scene, { root }) → { imagePath | null }
//  - solid : 이미지 없이 단색 배경 + 글자 (키 없이 동작하는 기본값)
//  - local : storyboard 의 visual.image 경로(assets/images/…)를 사용. 출처·라이선스는 storyboard.assets 에 기록
//  이미지 생성 API 를 붙이려면 같은 인터페이스로 파일을 추가해 ADAPTERS 에 등록한다.
//  ※ 실사처럼 보이는 AI 합성 이미지를 쓰면 storyboard.ai_generated_visuals 를 true 로 둔다.
import fs from 'node:fs';
import path from 'node:path';

const solid = { name: 'solid', resolve() { return { imagePath: null }; } };

const local = {
  name: 'local',
  resolve(scene, { root }) {
    const rel = scene.visual?.image;
    if (!rel) return { imagePath: null };
    const p = path.resolve(root, rel);
    if (!p.startsWith(path.join(root, 'assets') + path.sep)) throw new Error(`이미지는 assets/ 아래만 사용할 수 있습니다: ${rel}`);
    if (!fs.existsSync(p)) throw new Error(`이미지 파일이 없습니다: ${rel}`);
    return { imagePath: p };
  },
};

const ADAPTERS = { solid, local };
export function getImageAdapter(name = 'solid') {
  const a = ADAPTERS[name];
  if (!a) throw new Error(`알 수 없는 이미지 어댑터: ${name} (사용 가능: ${Object.keys(ADAPTERS).join(', ')})`);
  return a;
}
