import fs from "node:fs";
import { auditSharedOpenings } from "./annotation-consistency.mjs";
import zlib from "node:zlib";
import { loadContent } from "../src/content.mjs";
import { practiceAnnotationWork, showcaseAnnotationWork, validateGeneratedAnnotation } from "../src/annotation-corpus.mjs";
import { targetMeta } from "../src/i18n.mjs";

const content = loadContent();
const practice = practiceAnnotationWork(content);
const showcase = showcaseAnnotationWork(content);
const payload = JSON.parse(zlib.gunzipSync(fs.readFileSync("data/pattern-annotations.json.gz")));
const items = new Map(Object.entries(payload.items));
// Inspect the stored records directly. Legacy fallback would conceal a missing
// spaCy record, and converting a stale record would abort the rest of the audit.
for (const { key, dataKey } of Object.values(targetMeta)) {
  for (const [name, collection] of Object.entries(content.collections[key])) {
    for (const doc of collection.documents) for (const a of doc.annotations) {
      items.set(`${dataKey}:${name}:${doc.id}:${a.id}`, a.canonical_annotation);
    }
  }
}

const coverage = () => ({ grammar_tags: 0, gender_only: 0, no_marks: 0 });
const targets = () => ({ primary: 0, examples: 0, primary_review: 0, examples_review: 0, corrections: 0 });
const report = {
  models: payload.models, spacy_version: payload.spacy_version, heuristics_version: payload.heuristics_version,
  patterns: content.advancedPatterns.length, study_sets: content.studySets.sets.length,
  practice: {}, showcase: {}, coverage: { practice: coverage(), showcase: coverage() },
  practice_targets: { en: targets(), de: targets() },
  target_records: 0, predicate_records: 0, predicate_groups: 0, german_discontinuous_predicates: 0,
  review_records: 0, review_reasons: {}, errors: []
};
const expected = new Set();
const validatedPractice = new Map();
for (const source of [...practice, ...showcase]) {
  const { key, language } = source;
  const area = source.pattern_id ? "practice" : "showcase";
  report[area][language] = (report[area][language] || 0) + 1;
  if (expected.has(key)) report.errors.push({ key, error: "duplicate source" });
  expected.add(key);
  const record = items.get(key);
  const errors = validateGeneratedAnnotation(record, source, payload);
  if (errors.length) {
    for (const error of errors) report.errors.push({ key, error });
    continue;
  }
  if (area === "practice") validatedPractice.set(key, record);
  const { groups, review } = record.emphasis;
  const predicates = groups.filter(g => g.kind === "predicate");
  const marks = record.spans || [];
  const hasTag = marks.some(s => s.label !== "Gender");
  report.coverage[area][hasTag ? "grammar_tags" : marks.length ? "gender_only" : "no_marks"]++;
  const hasTarget = groups.some(g => g.kind === "target");
  if (hasTarget) report.target_records++;
  if (area === "practice") {
    const stats = report.practice_targets[language];
    const kind = key.endsWith(":primary") ? "primary" : "examples";
    stats[hasTarget ? kind : kind + "_review"]++;
    if (hasTarget && source.text.startsWith("❌") && source.text.includes("→ ✓")) stats.corrections++;
  }
  if (predicates.length) report.predicate_records++;
  report.predicate_groups += predicates.length;
  if (language === "de") report.german_discontinuous_predicates += predicates.filter(g => g.segments.length > 1).length;
  if (review.length) report.review_records++;
  for (const reason of review) report.review_reasons[reason] = (report.review_reasons[reason] || 0) + 1;
}
for (const key of items.keys()) if (!expected.has(key)) report.errors.push({ key, error: "unexpected record" });
const openings = auditSharedOpenings(validatedPractice);
report.shared_openings = { checked: openings.checked, flagged: openings.flagged };
fs.writeFileSync("reports/annotation-opening-review.json", JSON.stringify(openings, null, 2) + "\n");
fs.mkdirSync(".tmp/annotation-refresh", { recursive: true });
fs.writeFileSync(".tmp/annotation-refresh/work.json", JSON.stringify({ practice, showcase }));
fs.writeFileSync("reports/annotation-refresh-validation.json", JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report, null, 2));
if (report.errors.length) process.exitCode = 1;
