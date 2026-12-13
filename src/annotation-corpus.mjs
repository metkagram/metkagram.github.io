import { createHash } from "node:crypto";
import { cleanMarkedText, validateAnnotation } from "./annotation-schema.mjs";
import { collectionKeys, targetMeta } from "./i18n.mjs";

// Source identity includes the learning objective: changing only a formula must
// invalidate its derived emphasis even when the sentence stays unchanged.
export function annotationSourceHash({ text, language, formula = "" }) {
  return createHash("sha256").update(JSON.stringify([language, text, formula])).digest("hex");
}

// Run the same checks before replacing any files and on the stored corpus.
// A fragment may legitimately lack a predicate. Surface any silent omissions.
export function validateGeneratedAnnotation(record, source, parser) {
  if (!record) return ["missing"];
  const errors = validateAnnotation(record);
  if (record.text !== source.text || record.inline_text !== source.text ||
      record.language !== source.language || record.source?.source_hash !== source.source_hash) errors.push("source mismatch");
  const { validation, emphasis } = record;
  if (validation?.status !== "valid" || validation.spacy_loaded !== true || validation.generator !== "spacy-dependency" ||
      validation.spacy_model !== parser.models[source.language].name || validation.heuristics_version !== parser.heuristics_version) {
    errors.push("missing or inconsistent parser provenance");
  }
  if (!emphasis?.version || emphasis.version !== parser.heuristics_version) errors.push("missing or stale emphasis analysis");
  if (errors.length) return errors;
  if (!record.spans?.some(s => s.label !== "Gender") &&
      (emphasis.groups.some(g => g.kind === "predicate") || !emphasis.review.includes("predicate-not-located"))) {
    errors.push("no grammar tag without a corresponding parser abstention");
  }
  if (source.formula) {
    const targets = emphasis.groups.filter(g => g.kind === "target");
    const unresolved = emphasis.review.filter(reason => [
      "insufficient-fixed-pattern-anchors", "target-pattern-not-located", "competing-pattern-matches"
    ].includes(reason));
    if (targets.length + unresolved.length !== 1) errors.push("expected one target or one target review reason");
    const correction = source.text.indexOf("→ ✓");
    for (const { segments } of targets) {
      if (source.text.startsWith("❌") && correction >= 0 && segments.some(s => s.start < correction + "→ ✓".length)) {
        errors.push("teaching target includes the incorrect side of an exercise");
      }
      if (source.language === "en" && segments.some(s =>
        /[a-z]$/i.test(s.text) && /^n['’]t\b/i.test(source.text.slice(s.end)))) {
        errors.push("teaching target splits a negative contraction");
      }
    }
  }
  return errors;
}

export function practiceAnnotationWork(content) {
  const work = [];
  for (const pattern of content.advancedPatterns) for (const lang of pattern.langs) {
    if (!["en", "de"].includes(lang.lang)) continue;
    const examples = [["primary", lang.example], ...(lang.examples || []).map((e, i) => [String(i + 1), e.text])];
    for (const [suffix, value] of examples) {
      const item = { key: `${pattern.id}:${lang.lang}:${suffix}`, text: cleanMarkedText(value), language: lang.lang, formula: lang.formula, set_id: pattern.set_id, pattern_id: pattern.id };
      work.push({ ...item, source_hash: annotationSourceHash(item) });
    }
  }
  return work;
}

export function showcaseAnnotationWork(content) {
  const work = [];
  for (const target of Object.values(targetMeta)) for (const collection of collectionKeys) {
    for (const document of content.collections[target.key][collection].documents) for (const annotation of document.annotations || []) {
      const item = { key: `${target.dataKey}:${collection}:${document.id}:${annotation.id}`, text: annotation.original_text, language: target.dataKey, formula: "", document_id: document.id, annotation_id: annotation.id, collection };
      if (!item.text) throw new Error(`Missing source text: ${item.key}`);
      work.push({ ...item, source_hash: annotationSourceHash(item) });
    }
  }
  return work;
}
