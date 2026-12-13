import assert from "node:assert/strict";
import test from "node:test";
import { planRefresh, refreshFingerprint, storedShowcase } from "../scripts/annotation-refresh-plan.mjs";
import { annotationSourceHash, practiceAnnotationWork, showcaseAnnotationWork } from "../src/annotation-corpus.mjs";
import { loadContent } from "../src/content.mjs";
import { loadPracticeAnnotationLayer } from "../src/practice-annotations.mjs";

const content = loadContent();
const { payload } = loadPracticeAnnotationLayer(content);
const en = practiceAnnotationWork(content).filter(s => s.key.startsWith("GFI003:en:")).slice(0, 2);
const de = practiceAnnotationWork(content).find(s => s.key === "GFI003:de:1");
const reader = showcaseAnnotationWork(content).find(s => s.language === "de");
const work = [...en, de, reader];
const health = {
  schema_version: payload.schema_version, spacy_version: payload.spacy_version,
  heuristics_version: payload.heuristics_version, models: payload.models, pipeline_hash: "a".repeat(64)
};
const fingerprint = refreshFingerprint(health);
const previous = { ...payload, refresh: fingerprint, items: Object.fromEntries([...en, de].map(s => [s.key, payload.items[s.key]])) };
const showcase = storedShowcase(content);
const plan = (overrides = {}) => planRefresh({ work, health, previous, fingerprint, showcase, ...overrides });

test("the refresh validates both stored sources and only parses changed keys", () => {
  const { items, pending } = plan();
  assert.deepEqual(pending, []);
  assert.deepEqual(Object.keys(items), work.map(s => s.key));
  assert.equal(items[reader.key].id, reader.annotation_id);
  for (const change of [{ formula: "Changed objective" }, { text: "We stopped walking." }]) {
    const edited = { ...en[1], ...change };
    edited.source_hash = annotationSourceHash(edited);
    assert.deepEqual(plan({ work: [en[0], edited, de, reader] }).pending, [edited]);
  }
  assert.deepEqual(plan({ work: [reader, de] }).pending, []);
  assert.deepEqual(Object.keys(plan({ work: [reader, de] }).items), [reader.key, de.key]);
  assert.throws(() => plan({ work: [...work, en[0]] }), /Duplicate/);
});

test("changed, missing or unversioned parser inputs invalidate the affected cache", () => {
  for (const override of [
    { full: true }, { previous: null }, { previous: { ...previous, refresh: undefined } },
    { fingerprint: { ...fingerprint, pipeline: null } }, { fingerprint: { ...fingerprint, pipeline: "b".repeat(64) } },
    { fingerprint: { ...fingerprint, generator: "updated" } }, { health: { ...health, spacy_version: "updated" } },
    { health: { ...health, heuristics_version: "updated" } }, { health: { ...health, schema_version: "updated" } }
  ]) assert.deepEqual(plan(override).pending, work);
  const models = structuredClone(health.models);
  models.en.version += "-updated";
  assert.deepEqual(plan({ health: { ...health, models } }).pending, en);
  assert.deepEqual(plan({ fingerprint: { ...fingerprint, reading_edits: "updated" } }).pending, [reader]);
});

test("incomplete records and corrupt offsets cannot survive reuse", () => {
  for (const corrupt of [
    r => { r.spans = null; },
    r => { r.spans[0].end = 10000; },
    r => { r.emphasis.groups = [null]; },
    r => { r.source.pattern_example_id = de.key; },
    r => { r.validation.status = "pending"; }
  ]) {
    const items = structuredClone(previous.items);
    corrupt(items[en[0].key]);
    assert.deepEqual(plan({ previous: { ...previous, items } }).pending, [en[0]]);
  }
  assert.deepEqual(plan({ showcase: new Map() }).pending, [reader]);
  const wrong = { ...showcase.get(reader.key), id: "wrong" };
  assert.deepEqual(plan({ showcase: new Map([[reader.key, wrong]]) }).pending, [reader]);
});
