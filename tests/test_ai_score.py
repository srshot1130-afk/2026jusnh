"""AI 티 점수기 기준 검사 — tests/fixtures/ai_*.md 는 반드시 미달, good_*.md 는 반드시 통과.
새 금지어·가중치를 바꾼 뒤 `npm test` 로 기준이 무너지지 않았는지 확인한다.
AI 투 예문을 더 모으면 ai_*.md 로, 채널에서 잘된 대본은 good_*.md 로 추가한다."""
import json
import subprocess
import sys
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIX = ROOT / "tests" / "fixtures"


def score(path: Path) -> dict:
    r = subprocess.run([sys.executable, str(ROOT / "scripts" / "ai_score.py"), str(path), "--kind", "script", "--json"],
                       capture_output=True, text=True, encoding="utf-8")
    return json.loads(r.stdout)


class AiScoreFixtures(unittest.TestCase):
    def test_ai_fixtures_fail(self):
        files = sorted(FIX.glob("ai_*.md"))
        self.assertTrue(files)
        for f in files:
            with self.subTest(f.name):
                r = score(f)
                self.assertFalse(r["pass"], f"{f.name} 가 {r['score']}점으로 통과함 — 기준이 너무 느슨합니다")

    def test_good_fixtures_pass(self):
        files = sorted(FIX.glob("good_*.md"))
        self.assertTrue(files)
        for f in files:
            with self.subTest(f.name):
                r = score(f)
                self.assertTrue(r["pass"], f"{f.name} 가 {r['score']}점으로 미달 — 기준이 너무 엄격합니다: {r['issues']}")

    def test_meta_json(self):
        meta = FIX / "meta_sample.json"
        r = subprocess.run([sys.executable, str(ROOT / "scripts" / "ai_score.py"), str(meta), "--json"],
                           capture_output=True, text=True, encoding="utf-8")
        self.assertEqual(json.loads(r.stdout)["kind"], "meta")


if __name__ == "__main__":
    unittest.main()
