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

test("teaching highlights distinguish cessation, purpose and short conditional replies", () => {
  assert.deepEqual(words("GFI003:en:1"), ["stopped using"]);
  assert.deepEqual(words("GFI004:en:1"), ["stopped to tie"]);
  assert.deepEqual(words("GFI003:de:1"), ["aufgehört", "zu verwenden"]);
  assert.deepEqual(words("GFI004:de:1"), ["blieb stehen", "um", "zu binden"]);
  assert.deepEqual(words("GFI002:de:1"), ["Denk daran", "mitzubringen"]);
  assert.deepEqual(words("GFI011:en:1"), ["went on working"]);
  assert.deepEqual(words("GFL019:en:1"), ["If so"]);
  assert.deepEqual(words("GFL019:de:1"), ["Falls ja"]);
  assert.deepEqual(words("GFL020:en:1"), ["if not"]);
  assert.deepEqual(words("GFL020:de:1"), ["falls nicht"]);
  for (const { key } of sources.filter(s => /^(GFI00[34]|GFL0(?:19|20)|GER005):/.test(s.key))) {
    assert.ok(words(key)?.length, key);
  }
});

test("modal and infinitive highlights include the actual complement", () => {
  assert.deepEqual(words("MOD001:de:7"), ["muss", "angekommen sein"]);
  assert.deepEqual(words("MOD002:de:5"), ["könnte", "abgestürzt sein"]);
  assert.deepEqual(words("PAS007:de:2"), ["ist", "fertigzustellen"]);
  assert.deepEqual(words("LEX105:de:4"), ["ist außer Kontrolle"]);
  assert.deepEqual(words("LEX361:en:2"), ["For your sake"]);
  assert.deepEqual(words("CON008:en:3"), ["Had", "known", "wouldn't have broken"]);
  assert.deepEqual(words("GFJ004:en:1"), ["had", "translated"]);
  assert.deepEqual(words("GFJ005:en:1"), ["had", "cancelled"]);
});

test("case and subject Marks reflect the displayed wording on each side of a correction", () => {
  const labels = key => items[key].spans.map(s => [items[key].text.slice(s.start, s.end), s.label]);
  const cases = labels("XPRRTR012:de:4").filter(([text]) => text.includes("Kollegin"));
  assert.deepEqual(cases, [["die neue Kollegin", "/→"], ["der neuen Kollegin", "\\→"]]);
  assert.equal(new Map(labels("C1AGR001:de:5")).get("die reversiblen Teile"), "/→");
  assert.equal(new Map(labels("LEX361:en:2")).get("succeed"), "V");
  assert.equal(new Map(labels("GER005:en:3")).get("used"), "p2");
  assert.equal(new Map(labels("GER005:de:primary")).get("bin"), "V");
  for (const id of ["GFJ004", "GFJ005", "GFJ006", "GFJ007"]) {
    for (const { key } of sources.filter(s => s.key.startsWith(id + ":en:"))) {
      // In "He had his car damaged while it was parked", both He and it
      // are subjects. Nothing between had/get and its complement is one.
      const [verb, complement] = target(items[key]).segments;
      assert.ok(items[key].spans.some(s => s.label === "S" && s.start < verb.start), key);
      assert.ok(!items[key].spans.some(s => s.label === "S" && s.start >= verb.end && s.start < complement.start), key);
    }
  }
});

test("the clean Practice sentences and translations keep punctuation and spacing intact", () => {
  // Check after removing editorial bold delimiters. A space inside the
  // closing delimiter can double the following space or separate a comma.
  const check = (text, key) => assert.doesNotMatch(text, /^\s|\s$|\s{2,}|\s[,.;:!?]|[\u200b\ufeff]|\p{L}[,;!?]\p{L}/u, key);
  for (const { text, key } of sources) check(text, key);
  for (const pattern of content.advancedPatterns) for (const lang of pattern.langs) {
    if (!["en", "de"].includes(lang.lang)) continue;
    const key = `${pattern.id}:${lang.lang}`;
    check(lang.translation, key);
    for (const example of lang.examples) check(example.translation_ru ?? example.translation, key);
  }
});

test("a formula with alternatives still requires the shared phrase", () => {
  assert.deepEqual(words("GFH017:en:1"), ["has no choice but to ask"]);
  assert.deepEqual(words("GFH017:en:2"), ["had no choice but to start"]);
  assert.deepEqual(words("GFG005:en:1"), ["two of whom"]);
  const groups = items["GFI004:de:5"].emphasis.groups.filter(g => g.kind === "predicate");
  assert.ok(groups.some(g => g.segments.map(s => s.text).join(" ") === "Bist stehen geblieben"));
});

test("German recovery uses the right clause, finite verb and separable particle", () => {
  assert.deepEqual(words("CON001:de:1"), ["Wenn", "hätte", "würde", "lernen"]);
  assert.deepEqual(words("GFH014:de:2"), ["damit", "wusste"]);
  assert.deepEqual(words("LEX412:de:5"), ["erkannten", "an"]);
  const record = items["LEX412:de:5"];
  assert.equal(target(record).segments.at(-1).start, record.text.lastIndexOf("an"));
  assert.deepEqual(words("GFO020:de:primary"), ["zu prüfenden Daten"]);
  assert.deepEqual(words("XPRRTR009:de:primary"), ["fühle mich müde"]);
  assert.deepEqual(words("GRMADJ011:de:primary"), ["verlässliche Methode"]);
  assert.equal(words("GRMADJ011:de:4"), undefined);
  assert.ok(items["GRMADJ011:de:4"].emphasis.review.includes("competing-pattern-matches"));
});

test("parallel examples retain language-specific grammar and exact word boundaries", () => {
  assert.deepEqual(words("GFM012:de:primary"), ["fünfzehnminütige Pause"]);
  assert.deepEqual(words("GFM012:en:primary"), ["a fifteen-minute break"]);
  assert.deepEqual(words("GER009:en:6"), ["prefers listening", "to reading"]);
  assert.deepEqual(words("LIN051:en:6"), ["No sooner had", "been sent than"]);
  assert.deepEqual(words("XPRCGR002:en:1"), ["used to work", "but", "am", "used to joining"]);
  assert.deepEqual(words("LEX011:de:5"), ["Ressourcenbeschränkungen"]);
  assert.deepEqual(words("LEX007:en:1"), ["tackle", "problem"]);
});

test("an additional reading is visible on the formula card and belongs to its own language", () => {
  for (const pattern of content.advancedPatterns) for (const language of pattern.langs) {
    if (!language.formula?.includes(" · ")) continue;
    const parts = language.formula.split(" · ");
    assert.equal(parts.length, 2, pattern.id);
    assert.ok(parts.every(part => part && part.trim() === part), pattern.id);
    assert.ok(pattern.formulas.includes(language.formula), pattern.id);
  }
  const example = sources.find(({ key }) => key === "LEX216:de:4");
  assert.ok(example.formula.endsWith(" · aus meiner Sicht"));
  assert.equal(example.text, "Aus meiner Sicht ist das Angebot fair.");
  assert.deepEqual(words(example.key), ["Aus meiner Sicht"]);
  assert.deepEqual(words("LEX216:en:2"), ["From my perspective"]);
});

test("revised examples actually use the lexical head and passive construction being taught", () => {
  assert.deepEqual(words("LEX012:en:3"), ["exposed", "shortcoming"]);
  assert.deepEqual(words("LEX012:en:6"), ["exposed", "shortcomings"]);
  assert.equal(words("LEX012:en:2"), undefined);
  assert.deepEqual(words("PAS003:de:2"), ["Wird", "berücksichtigt werden"]);
  assert.deepEqual(words("PAS003:de:3"), ["wird", "abgehalten werden"]);
  assert.deepEqual(words("GFJ005:de:2"), ["Ihm wurde", "zerkratzt"]);
});
