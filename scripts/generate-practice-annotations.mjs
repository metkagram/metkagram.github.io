import fs from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";
import zlib from "node:zlib";
import { ANNOTATION_SCHEMA_VERSION } from "../src/annotation-schema.mjs";
import { loadContent } from "../src/content.mjs";
import { practiceAnnotationWork, showcaseAnnotationWork, validateGeneratedAnnotation } from "../src/annotation-corpus.mjs";
import { applyReadingEdits } from "./reading-edits.mjs";
import { annotationSource, planRefresh, refreshFingerprint, storedShowcase } from "./annotation-refresh-plan.mjs";
import { targetMeta } from "../src/i18n.mjs";

const endpoint = (process.env.METKAGRAM_ANNOTATION_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
async function fetchJson(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(120_000) });
  if (!response.ok) throw new Error(`${response.status}: ${await response.text()}`);
  return response.json();
}
const health = await fetchJson(`${endpoint}/health`);
if (health.status !== "ok" || !health.heuristics_version || !health.spacy_version ||
    health.schema_version !== ANNOTATION_SCHEMA_VERSION ||
    !["en", "de"].every(l => health.models?.[l]?.dependency_parser && health.models[l].version && health.models[l].name)) throw new Error("Updated EN/DE dependency service required");
const content = loadContent();
const practice = practiceAnnotationWork(content);
const showcase = showcaseAnnotationWork(content);
const work = [...practice, ...showcase];
const archive = "data/pattern-annotations.json.gz";
const full = process.env.METKAGRAM_ANNOTATION_FULL === "1";
const previous = !full && fs.existsSync(archive) ? JSON.parse(zlib.gunzipSync(fs.readFileSync(archive))) : null;
const fingerprint = refreshFingerprint(health);
const { items, pending } = planRefresh({ work, health, previous, showcase: storedShowcase(content), fingerprint, full });
console.log(`Reused ${work.length - pending.length} validated records. Parsing ${pending.length} of ${work.length}.`);
for (let start = 0; start < pending.length; start += 128) {
  const batch = pending.slice(start, start + 128);
  const annotations = await fetchJson(`${endpoint}/v1/annotate/batch`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ items: batch.map(({text, language, formula}) => ({text, language, formula})) }) });
  if (!Array.isArray(annotations) || annotations.length !== batch.length) throw new Error(`Invalid batch ${start}`);
  for (const [index, record] of annotations.entries()) {
    const source = batch[index];
    if (record.text !== source.text || record.inline_text !== source.text || record.language !== source.language) throw new Error(`${source.key}: source mismatch`);
    if (source.annotation_id) applyReadingEdits(record);
    record.source = annotationSource(source);
    const errors = validateGeneratedAnnotation(record, source, health);
    if (errors.length) throw new Error(`${source.key}: ${errors.join(', ')}`);
    items[source.key] = record;
  }
  console.log(`Annotated ${start + batch.length}/${pending.length}`);
}
// Keep both the archive and the review queue in source order, including cache hits.
const review = [];
for (const { key, language, text, formula } of work) {
  for (const reason of items[key].emphasis.review) review.push({ key, language, text, formula, reason });
}
// A full transformer run takes minutes. Never attach the old analysis to an
// example or formula that changed while the batches were being parsed.
const current = loadContent();
if (!isDeepStrictEqual(work, [...practiceAnnotationWork(current), ...showcaseAnnotationWork(current)])) {
  throw new Error("Source sentences or formulas changed during parsing. Run the refresh again.");
}
const finalHealth = await fetchJson(`${endpoint}/health`);
if (!isDeepStrictEqual(health, finalHealth) || !isDeepStrictEqual(fingerprint, refreshFingerprint(finalHealth))) {
  throw new Error("Annotation pipeline changed during parsing. Run the refresh again.");
}
const payload = {
  schema_version: ANNOTATION_SCHEMA_VERSION, generated_at: previous?.generated_at,
  generator: "local-spacy-dependency", spacy_version: health.spacy_version,
  heuristics_version: health.heuristics_version, models: health.models, refresh: fingerprint,
  count: practice.length, items: Object.fromEntries(practice.map(s => [s.key, items[s.key]]))
};
// Prepare every output before replacing any source artifact.
const writes = new Map();
const documents = new Map();
for (const source of pending) {
  if (!source.annotation_id) continue;
  const target = Object.values(targetMeta).find(t => t.dataKey === source.language);
  const file = path.join("data/metkagram-export", target.gram, source.collection, "documents.json");
  if (!documents.has(file)) documents.set(file, JSON.parse(fs.readFileSync(file)));
  const annotation = documents.get(file).find(d => d.id === source.document_id).annotations.find(a => a.id === source.annotation_id);
  annotation.canonical_annotation = { ...items[source.key], id: annotation.id };
}
for (const [file, value] of documents) writes.set(file, JSON.stringify(value) + "\n");
const ledgerFile = "data/pending-practice-annotation-rebuilds.json";
const ledger = JSON.parse(fs.readFileSync(ledgerFile));
ledger.patterns = []; ledger.retired_records = []; ledger.refreshed_by = health.heuristics_version;
writes.set(ledgerFile, JSON.stringify(ledger, null, 2) + "\n");
writes.set("reports/annotation-refresh-review.json", JSON.stringify({ heuristics_version: health.heuristics_version, count: review.length, items: review }, null, 2) + "\n");
// Publish the cache metadata last. If a run is interrupted, the previous
// fingerprint cannot certify records that were never regenerated.
if (!previous?.generated_at || !isDeepStrictEqual(payload, previous)) {
  payload.generated_at = new Date().toISOString();
  writes.set(archive, zlib.gzipSync(JSON.stringify(payload), { level: 9 }));
}
for (const [file, data] of writes) {
  if (typeof data === "string" && fs.existsSync(file) && fs.readFileSync(file, "utf8") === data) writes.delete(file);
  else fs.writeFileSync(file + ".tmp", data);
}
for (const file of writes.keys()) fs.renameSync(file + ".tmp", file);
console.log(`Validated ${practice.length} Practice and ${showcase.length} showcase annotations; ${review.length} review items.`);
