import assert from "node:assert/strict";
import test from "node:test";
import { practiceAnnotationWork, validateGeneratedAnnotation } from "../src/annotation-corpus.mjs";
import { loadContent } from "../src/content.mjs";
import { loadPracticeAnnotationLayer } from "../src/practice-annotations.mjs";

const content = loadContent();
const { items, payload } = loadPracticeAnnotationLayer(content);
const sources = practiceAnnotationWork(content);
const target = record => record.emphasis.groups.find(group => group.kind === "target");
const words = key => target(items[key])?.segments.map(s => s.text);

test("paired exercises teach the correction and never highlight the mistake or a marker", () => {
  const counts = { en: 0, de: 0 };
  for (const { key, text, language } of sources) {
    if (!text.startsWith("❌")) continue;
    const boundary = text.indexOf("→ ✓");
    assert.ok(boundary >= 0, key);
    const group = target(items[key]);
    assert.ok(group?.segments.length, key);
    for (const s of group.segments) {
      assert.ok(s.start >= boundary + "→ ✓".length, key);
      assert.equal(text.slice(s.start, s.end), s.text);
    }
    counts[language]++;
  }
  assert.ok(counts.en >= 60 && counts.de >= 55);
  assert.deepEqual(words("XPRRTR001:en:1"), ["discuss"]);
  assert.deepEqual(words("XPRRTR001:de:1"), ["Seit", "warte"]);
  assert.deepEqual(words("XPRRTR002:de:2"), ["weil", "wurde"]);
});

test("the refresh rejects a highlight on the wrong side, a silent omission or contradictory review", () => {
  const source = sources.find(s => s.key === "XPRRTR001:en:1");
  const record = structuredClone(items[source.key]);
  const check = () => validateGeneratedAnnotation(record, source, payload).join(" ");
  assert.equal(check(), "");
  const span = target(record).segments[0];
  const saved = { ...span };
  span.start = source.text.indexOf(span.text);
  span.end = span.start + span.text.length;
  assert.match(check(), /incorrect side/);
  Object.assign(span, saved);
  record.emphasis.review.push("target-pattern-not-located");
  assert.match(check(), /one target/);
  record.emphasis.review.pop();
  record.emphasis.groups = record.emphasis.groups.filter(g => g.kind !== "target");
  assert.match(check(), /one target/);
});

test("lexical targets require the phrase being taught and preserve actual alternatives", () => {
  assert.deepEqual(words("LEX004:en:1"), ["burden"]);
  assert.deepEqual(words("LEX375:en:2"), ["secure"]);
  assert.deepEqual(words("LEX389:en:1"), ["turned out that"]);
  assert.equal(words("LEX389:en:7"), undefined);
  assert.equal(words("LEX012:en:4"), undefined);
  assert.deepEqual(words("LEX108:de:1"), ["Unter keinen Umständen"]);
  assert.deepEqual(words("LIN061:de:1"), ["um", "zu kaufen"]);
  assert.deepEqual(words("GRMADJ016:en:1"), ["damaged package"]);
  assert.deepEqual(words("GRMADJ016:de:1"), ["beschädigte Paket"]);
});

test("German modal formulas and both infinitives agree across primary and displayed examples", () => {
  for (const [id, modal] of [["MOD003", "sollen"], ["MOD004", "können"]]) {
    const pattern = content.advancedPatterns.find(p => p.id === id);
    const formula = pattern.langs.find(l => l.lang === "de").formula;
    assert.ok(pattern.formulas.includes(formula));
    assert.ok(formula.endsWith(" + Infinitiv + " + modal));
    for (const { key } of sources.filter(s => s.key.startsWith(id + ":de:"))) {
      const parts = words(key);
      assert.equal(parts?.length, 2, key);
      assert.match(parts[0], /^hätte(?:st|n|t)?$/, key);
      assert.ok(parts[1].endsWith(" " + modal), key);
      const record = items[key];
      assert.ok(record.spans.some(s => s.label === "vI" && s.start === target(record).segments[1].start), key);
    }
  }
});
