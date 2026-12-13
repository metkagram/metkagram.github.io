import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { cleanMarkedText, validateAnnotation } from "../src/annotation-schema.mjs";
import { loadContent } from "../src/content.mjs";
import { loadPracticeAnnotationLayer } from "../src/practice-annotations.mjs";

const ROOT = process.cwd();

test("English clauses following nouns retain their own verb marks", () => {
  const { items } = loadPracticeAnnotationLayer(loadContent());
  for (const [key, word, label] of [
    ["LEX385:en:2", "crashed", "V"], ["LEX385:en:4", "canceled", "vP"],
    ["LEX341:en:primary", "be", "vI"], ["LEX341:en:1", "succeed", "vI"],
    ["LEX341:en:6", "agree", "vI"], ["CON010:en:7", "fails", "V"]
  ]) {
    const { text, spans } = items[key];
    assert.ok(spans.some(s => s.label === label && text.slice(s.start, s.end) === word), key);
  }
});

test("the Practice annotation layer covers every current source sentence without inventing rebuilt Marks", () => {
  const content = loadContent();
  const { payload, items, pendingPatternIds, overlayPendingCount } = loadPracticeAnnotationLayer(content, ROOT);
  assert.equal(payload.schema_version, "1.0.0");
  if (payload.generator === "mixed-local-annotations-and-explicit-pending-records") {
    assert.equal(payload.previous_generator, "local-spacy-dependency");
  } else {
    assert.equal(payload.generator, "local-spacy-dependency");
  }

  let expected = 0;
  for (const pattern of content.advancedPatterns) for (const language of pattern.langs) {
    const references = [{ key: "primary", text: language.example }, ...(language.examples || []).map((example, index) => ({ key: String(index + 1), text: example.text }))];
    for (const reference of references) {
      expected += 1;
      const key = `${pattern.id}:${language.lang}:${reference.key}`;
      const annotation = items[key];
      assert.ok(annotation, `missing ${key}`);
      assert.equal(annotation.text, cleanMarkedText(reference.text), `${key} text changed`);
      assert.equal(annotation.inline_text, cleanMarkedText(reference.text), `${key} inline text changed`);
      assert.equal(validateAnnotation(annotation).length, 0, `${key} fails the canonical schema`);
      if (annotation.validation?.status === "pending") {
        assert.ok(/^GF[A-O]\d{3}$/.test(pattern.id) || pendingPatternIds.has(pattern.id), `${key}: pending annotation must be explicitly authorised`);
        assert.deepEqual(annotation.spans, [], `${key}: pending record must not fabricate dependency Marks`);
        assert.equal(annotation.validation.needs_rebuild, true);
        assert.equal(annotation.validation.generator, "none");
      } else {
        assert.ok(annotation.spans.length > 0 || annotation.emphasis?.review.includes("predicate-not-located"), `${key} has no annotation or explicit parser review`);
        assert.equal(annotation.validation?.spacy_loaded, true, `${key} was not regenerated`);
        assert.ok(annotation.emphasis?.version, `${key} lacks learning emphasis analysis`);
      }
    }
  }
  assert.equal(Object.keys(items).length, expected);
  assert.equal(overlayPendingCount, 0, "all changed source text must now have regenerated annotations");
  assert.equal(pendingPatternIds.size, 0);
});

test("German verbs keep their function in subject clauses and distinguish mood from past tense", () => {
  const { items } = loadPracticeAnnotationLayer(loadContent());
  const find = (key, word) => {
    const { text, spans } = items[key];
    const mark = spans.find(s => text.slice(s.start, s.end) === word);
    assert.ok(mark, key);
    return mark;
  };
  assert.equal(find("LEX203:de:4", "braucht").label, "V");
  assert.equal(find("LEX203:de:4", "ist").label, "V");
  assert.equal(find("GFC007:de:2", "sie").label, "S");
  assert.equal(find("GFC007:de:2", "Hätte").label, "Hr");
  assert.equal(find("LEX307:de:1", "würde").role, "conditional helper");
  assert.equal(find("LEX203:de:2", "sollten").label, "M");
  assert.ok(!find("LEX203:de:2", "sollten").tense);
  for (const [key, r] of Object.entries(items)) {
    if (r.language !== "de") continue;
    for (const span of r.spans) {
      const word = r.text.slice(span.start, span.end);
      if (span.label === "S" || span.label === "Hf") assert.ok(!span.tense, key);
      if (span.role === "conditional helper") assert.equal(span.label, "Hf", key);
      if (/^würde(?:n|st|t)?$/i.test(word) && span.label === "Hf") assert.equal(span.role, "conditional helper", key);
    }
  }
});

test("English linking verbs, contractions and compounds preserve their grammatical units", () => {
  const { items } = loadPracticeAnnotationLayer(loadContent());
  for (const [key, word, label] of [
    ["LEX203:en:4", "is", "V"], ["LEX019:en:3", "Let's", "V"],
    ["GER004:en:1", "’re", "Hst"], ["LEX329:en:7", "double-check", "V"],
    ["LEX207:en:2", "user-friendly", "p2"], ["CLF044:en:1", "auto-approve", "vI"],
    ["C1NEG001:en:7", "re-identified", "vP"]
  ]) {
    const { text, spans } = items[key];
    assert.ok(spans.some(s => s.label === label && text.slice(s.start, s.end) === word), key);
  }
  // The existential introduces a noun. Keep the whole compound in the
  // teaching target without labelling it as a subject complement.
  assert.ok(!items["CLF046:en:1"].spans.some(s => s.label === "p2"));
  for (const [key, word] of [["LEX359:en:4", "well-defined"], ["CLF046:en:1", "trade-off"], ["LEX346:en:primary", "Let’s"]]) {
    const group = items[key].emphasis.groups.find(g => g.kind === "target");
    assert.ok(group?.segments.some(s => s.text.includes(word)), key);
  }
});

test("case, tense, gender and auxiliary decisions survive the Practice export", () => {
  const { items } = loadPracticeAnnotationLayer(loadContent());
  const mark = (key, word) => {
    const { text, spans } = items[key];
    return spans.findLast(s => text.slice(s.start, s.end) === word);
  };
  assert.equal(mark("LEX103:de:1", "allen Widrigkeiten").role, "concessive dative");
  assert.equal(mark("LEX307:de:3", "Erfahrung").label, "S");
  assert.equal(mark("GRMADJ031:de:2", "wählten").tense, "past");
  assert.equal(mark("XPRRTR001:de:1", "warte").tense, null);
  assert.equal(mark("COM003:de:3", "Homeoffice").gender, "neuter");
  assert.equal(mark("GFB019:en:1", "had").role, "had better");
  assert.equal(mark("GFB019:en:1", "better"), undefined);
  assert.equal(mark("GFL006:en:1", "has").role, "perfect question tag");
  assert.equal(mark("GFL002:en:1", "do"), undefined);
  for (const [key, words] of [["GRMINF036:de:3", ["ließ", "testen"]], ["GRMFCS006:en:5", ["did", "become"]]]) {
    const group = items[key].emphasis.groups.find(g => g.kind === "predicate" && g.segments.some(s => s.text === words[0]));
    assert.deepEqual(group.segments.map(s => s.text), words);
  }
});

test("uncertain nouns keep their gender, and requests keep the main verb", () => {
  const { items } = loadPracticeAnnotationLayer(loadContent());
  const has = (key, word, label) => items[key].spans.some(s =>
    s.label === label && items[key].text.slice(s.start, s.end) === word);
  assert.ok(has("COM008:de:1", "KI", "S"));
  assert.equal(items["COM008:de:1"].spans.find(s => s.label === "S").gender, "feminine");
  for (let n = 1; n <= 7; n++) {
    const key = "GRMFCS011:de:" + n;
    assert.ok(has(key, "der Vorschlag", "S"), key);
    assert.ok(has(key, "Zeitplan", "Gender"), key);
    assert.ok(!has(key, "ein realistischer Zeitplan", "S"), key);
  }
  assert.ok(has("LEX311:en:1", "Let", "V"));
  assert.ok(has("LEX311:en:1", "rephrase", "vI"));
  assert.ok(!has("XPRINT005:en:1", "this", "S"));
  assert.ok(!has("GFJ008:en:2", "everyone", "S"));
  assert.ok(!has("GFJ011:en:2", "the children", "S"));
  assert.ok(!has("GFJ013:en:2", "the children", "S"));
  // The first team is the object of let. The same words in the finite
  // relative clause must retain their own subject Mark.
  const repeated = items["GRMINF036:en:1"];
  const subjects = repeated.spans.filter(s => s.label === "S").map(s => s.start);
  assert.deepEqual(subjects, [0, repeated.text.lastIndexOf("the team")]);
});
