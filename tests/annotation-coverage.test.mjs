import assert from "node:assert/strict";
import test from "node:test";
import { numberedTargetCoverage } from "../scripts/annotation-coverage.mjs";

test("review queue separates languages, ignores primary highlights and puts uncovered lessons first", () => {
  const practice = [];
  const records = new Map();
  for (const [id, language, flags] of [["A", "de", [true, false]], ["A", "en", [false, false]], ["B", "de", [true, true]]]) {
    for (const [i, target] of [true, ...flags].entries()) {
      const key = `${id}:${language}:${i || "primary"}`;
      practice.push({ key, language, set_id: "GFI", pattern_id: id, text: key, formula: "test" });
      records.set(key, { emphasis: { groups: target ? [{ kind: "target" }] : [], review: target ? [] : ["competing-pattern-matches"] } });
    }
  }
  const { summary, bySet, queue } = numberedTargetCoverage(practice, records);
  assert.deepEqual(summary, { en: { all: 0, partial: 0, none: 1 }, de: { all: 1, partial: 1, none: 0 } });
  assert.deepEqual(bySet.GFI, summary);
  assert.deepEqual(queue.map(g => g.language), ["en", "de"]);
  assert.deepEqual(queue[1].review, [{ key: "A:de:2", text: "A:de:2", reasons: ["competing-pattern-matches"] }]);
});
