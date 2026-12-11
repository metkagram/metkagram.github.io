import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { loadContent } from "../src/content.mjs";
import { extractLensLiteralSegments, isLensMetalinguistic, rankLensPatterns } from "../src/pattern-lens-ranking.mjs";

test("Pattern Lens ignores low-information literal fragments", () => {
  assert.deepEqual(extractLensLiteralSegments("If [X], then [Y]"), ["then"]);
  assert.deepEqual(extractLensLiteralSegments("[X] is [Y]"), []);
});

test("Pattern Lens abstains on metalinguistic cue mentions", () => {
  assert.equal(isLensMetalinguistic("If is a conjunction that introduces a condition.", "en"), true);
  assert.equal(isLensMetalinguistic("Das Wort Annahme ist schwer auszusprechen.", "de"), true);
  const patterns = [{
    id: "META",
    langs: [{ lang: "en", formula: "If [X], [Y]", example: "If it rains, we stay home.", translation: "", examples: [] }]
  }];
  assert.deepEqual(rankLensPatterns(patterns, "If is a conjunction that introduces a condition.", "en"), []);
});

test("Pattern Lens does not treat repeated formula alternatives or verb notation as independent evidence", () => {
  const en = "want + object + to + V / make|let|have + object + V";
  const de = "Da [Nebensatz], scheint / erschien [Option] sinnvoller (als [Alternative]). / Da [Nebensatz], wäre [Option] nicht sinnvoller?";
  const enSegments = extractLensLiteralSegments(en);
  assert.ok(!enSegments.includes("V"));
  assert.equal(enSegments.filter((segment) => segment === "object").length, 1);
  assert.equal(extractLensLiteralSegments(de).filter((segment) => segment === "Da").length, 1);
  const patterns = [
    { id: "GRP055", langs: [{ lang: "en", formula: en }] },
    { id: "FUNPFR031", langs: [{ lang: "de", formula: de }] },
  ];
  assert.deepEqual(rankLensPatterns(patterns, "The server is in the rack next to the router.", "en"), []);
  assert.deepEqual(rankLensPatterns(patterns, "Das Team traf sich am Dienstag und besprach die Roadmap.", "de"), []);
  assert.deepEqual(rankLensPatterns(patterns, "Da es regnet, bleibe ich zu Hause.", "de"), []);
});

test("Pattern Lens matches whole words but preserves distinct genuine cues", () => {
  const patterns = [
    { id: "BOUNDARY", langs: [{ lang: "de", formula: "Da [Nebensatz], [Verb] ich [Ergänzung]" }] },
    { id: "CORRECTION", langs: [{ lang: "en", formula: "It's not that [X]; it's that [Y]." }] },
  ];
  assert.deepEqual(rankLensPatterns(patterns, "Das Team traf sich am Dienstag.", "de"), []);
  const german = rankLensPatterns(patterns, "Da es regnet, bleibe ich zu Hause.", "de");
  assert.deepEqual(german.map((match) => match.id), ["BOUNDARY"]);
  assert.deepEqual(german[0].hits, ["Da", "ich"]);
  const english = rankLensPatterns(patterns, "It’s not that the plan is bad; it’s that it is too expensive.", "en");
  assert.equal(english[0]?.id, "CORRECTION");
  assert.equal(english[0]?.hits.length, 2);
});

test("Pattern Lens abstains on HN13 and HN14 against the full canonical corpus", () => {
  const fixture = JSON.parse(fs.readFileSync("data/evaluation/pattern-lens-hard-cases.json", "utf8"));
  const patterns = loadContent().advancedPatterns;
  for (const id of ["HN13", "HN14"]) {
    const item = fixture.negativeCases.find((entry) => entry.id === id);
    assert.ok(item, "Missing regression fixture " + id);
    const matches = rankLensPatterns(patterns, item.sentence, item.language);
    assert.deepEqual(matches.map((match) => match.id), [], "False-positive regression " + id);
  }
});

test("hard Pattern Lens report gates reviewed retrieval and abstention", () => {
  const report = JSON.parse(fs.readFileSync("dist/data/pattern-lens-hard-evaluation.json", "utf8"));
  assert.equal(report.schema_version, 2);
  assert.equal(report.metrics.positive_cases, 25);
  assert.equal(report.metrics.negative_cases, 15);
  assert.ok(report.metrics.positive_pattern_hit_at_3 >= report.thresholds.positive_pattern_hit_at_3);
  assert.ok(report.metrics.negative_abstention_rate >= report.thresholds.negative_abstention_rate);
  assert.ok(report.metrics.false_positive_rate <= report.thresholds.false_positive_rate_max);
  assert.match(report.reasoning_strength_policy, /not probability/i);
  assert.equal(report.excluded_ambiguous_reasoning_cases.length, 2);
  assert.ok(report.positive_cases.flatMap((item) => item.top_results).every((item) => !item.reasoning_match || !("confidence" in item.reasoning_match)));

  const research = fs.readFileSync("dist/en/research/index.html", "utf8");
  assert.match(research, /data-pattern-lens-hard-evaluation/);
  assert.match(research, /Generalisation and abstention/);
  assert.match(research, /statistical precision\/recall/i);
});
