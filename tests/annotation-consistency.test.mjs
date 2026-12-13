import assert from "node:assert/strict";
import test from "node:test";
import { auditSharedOpenings } from "../scripts/annotation-consistency.mjs";
import { loadContent } from "../src/content.mjs";
import { loadPracticeAnnotationLayer } from "../src/practice-annotations.mjs";

test("opening review checks complete shared words within one Pattern and language", () => {
  const items = new Map();
  for (const [i, tail] of ["answer", "analysis", "announcement"].entries()) {
    items.set("A:en:" + (i + 1), {
      language: "en", text: "We've got the " + tail,
      spans: [
        { start: 0, end: 2, label: "S" },
        { start: 2, end: 5, label: i ? "Hr" : "Hst" },
        { start: 6, end: 9, label: "vP" },
        // The nominal extends past the common opening.
        { start: 10, end: 14 + tail.length, label: i ? "S" : "p2" }
      ]
    });
  }
  for (const key of ["A:en:primary", "B:en:1", "A:de:1", "A:de:2", "en:library:d:1"]) {
    items.set(key, { language: key.includes(":de:") ? "de" : "en", text: "Different text", spans: [] });
  }
  const report = auditSharedOpenings(items);
  assert.deepEqual(report.checked, { en: 1, de: 0 });
  assert.deepEqual(report.flagged, { en: 1, de: 0 });
  assert.equal(report.review[0].opening, "We've got the");
  assert.equal(report.review[0].sentences["A:en:1"], "We've got the answer");
  assert.deepEqual(report.review[0].differences, [{
    word: "We've", start: 0, readings: { "A:en:1": "S + Hst", "A:en:2": "S + Hr", "A:en:3": "S + Hr" }
  }]);
});

test("review notices gender, tense and role differences without changing the records", () => {
  const entries = [1, 2, 3].map(i => ["B:de:" + i, {
    language: "de", text: "Er hat das Homeoffice seit " + i,
    spans: [
      { start: 0, end: 2, label: "S", role: i === 1 ? "other" : "subject" },
      { start: 3, end: 6, label: "V", tense: i === 2 ? "past" : null },
      { start: 7, end: 21, label: "/→", gender: i === 3 ? "masculine" : "neuter" }
    ]
  }]);
  const copy = structuredClone(entries);
  assert.deepEqual(auditSharedOpenings(entries).review[0].differences.map(d => d.word), ["Er", "hat", "das", "Homeoffice"]);
  assert.deepEqual(entries, copy);
});

test("reviewed common openings retain the right Marks across all their endings", () => {
  const { items } = loadPracticeAnnotationLayer(loadContent());
  for (const [family, word, label] of [
    ["QSTQNEG001:en", "clarified", "vP"], ["QSTQCL001:en", "say", "V"],
    ["QSTQPOL021:de", "uns", "\\→"], ["GRMINF036:de", "den neuen Prozess", "/→"],
    ["QUE005:de", "ausmachen", "vI"], ["XPRINT003:de", "anzuknüpfen", "vI"]
  ]) {
    const records = Object.entries(items).filter(([key]) => key.startsWith(family + ":") && !key.endsWith(":primary"));
    assert.ok(records.length >= 3);
    for (const [key, { text, spans }] of records) {
      assert.ok(spans.some(s => s.label === label && text.slice(s.start, s.end) === word), key);
    }
  }
});
