import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { ANNOTATION_SCHEMA_VERSION } from "../src/annotation-schema.mjs";
import { validateGeneratedAnnotation } from "../src/annotation-corpus.mjs";
import { targetMeta } from "../src/i18n.mjs";

function digest(...files) {
  const hash = createHash("sha256");
  for (const file of files) hash.update(readFileSync(new URL(file, import.meta.url)));
  return hash.digest("hex");
}

export function refreshFingerprint(health) {
  return {
    pipeline: health.pipeline_hash ?? null,
    generator: digest("./generate-practice-annotations.mjs", "./annotation-refresh-plan.mjs", "../src/annotation-corpus.mjs"),
    reading_edits: digest("./reading-edits.mjs")
  };
}

export function storedShowcase(content) {
  const records = new Map();
  for (const { key, dataKey } of Object.values(targetMeta)) {
    for (const [name, collection] of Object.entries(content.collections[key])) {
      for (const doc of collection.documents) for (const a of doc.annotations) {
        records.set(`${dataKey}:${name}:${doc.id}:${a.id}`, a.canonical_annotation);
      }
    }
  }
  return records;
}

export function annotationSource(source) {
  return {
    dataset: source.pattern_id ? "advanced-patterns" : "public-showcase",
    set_id: source.set_id || null,
    pattern_example_id: source.pattern_id ? source.key : null,
    source_hash: source.source_hash
  };
}

function reusable(record, source, health) {
  if (!record || !isDeepStrictEqual(record.source, annotationSource(source))) return false;
  if (source.annotation_id && record.id !== source.annotation_id) return false;
  if (!Array.isArray(record.spans) || !record.emphasis) return false;
  // Broken nested groups in an old cache entry must not prevent its repair.
  try {
    return validateGeneratedAnnotation(record, source, health).length === 0;
  } catch (error) {
    if (error instanceof TypeError) return false;
    throw error;
  }
}

export function planRefresh({ work, health, previous, showcase, fingerprint, full = false }) {
  const samePipeline = !full && previous?.generator === "local-spacy-dependency" &&
    previous.schema_version === ANNOTATION_SCHEMA_VERSION && health.schema_version === ANNOTATION_SCHEMA_VERSION &&
    previous.spacy_version === health.spacy_version && previous.heuristics_version === health.heuristics_version &&
    Boolean(fingerprint.pipeline) && previous.refresh?.pipeline === fingerprint.pipeline &&
    previous.refresh.generator === fingerprint.generator;
  const seen = new Set();
  const items = Object.create(null);
  const pending = [];
  for (const source of work) {
    const { key, language, annotation_id } = source;
    if (seen.has(key)) throw new Error(`Duplicate ${key}`);
    seen.add(key);
    if (samePipeline && isDeepStrictEqual(previous.models?.[language], health.models[language]) &&
        (!annotation_id || previous.refresh.reading_edits === fingerprint.reading_edits)) {
      const record = annotation_id ? showcase.get(key) : previous.items?.[key];
      if (reusable(record, source, health)) {
        items[key] = record;
        continue;
      }
    }
    pending.push(source);
  }
  return { items, pending };
}
