import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { legacyAnnotationToCanonical, patternToCanonicalCards, renderCanonicalText, validateAnnotation } from "../src/annotation-schema.mjs";
import { loadContent } from "../src/content.mjs";
import { paragraphContinuations } from "../src/reading-paragraphs.mjs";
import { applyReadingEdits } from "../scripts/reading-edits.mjs";
import { patternPath } from "../src/seo-slugs.mjs";

test("legacy annotations migrate to text-first spans with Unicode-safe offsets", () => {
  const record = legacyAnnotationToCanonical({ id: "unicode", original_text: "Ich werde lernen.", text_span: { children: [{ tag: "tag", text: "S" }, { tag: "nsubj", text: "Ich " }, { tag: "tag", text: "Hf" }, { tag: "aux", text: "werde " }, { tag: "ROOT", text: "lernen." }] } }, { language: "de" });
  assert.deepEqual(validateAnnotation(record), []);
  assert.deepEqual(record.spans.map(({ start, end, label }) => [start, end, label]), [[0, 4, "S"], [4, 10, "Hf"]]);
  assert.equal(renderCanonicalText(record, (span, text) => `[${span.label}:${text}]`), "[S:Ich ][Hf:werde ]lernen.");
});

test("German legacy annotations preserve gender colors and past-tense markers", () => {
  const record = legacyAnnotationToCanonical({
    id: "german-morphology",
    original_text: "Die Frau gewann mit dem Mann.",
    text_span: { children: [
      { tag: "", text: "Die " },
      { tag: "tag", text: "S" },
      { tag: "FEM", text: "Frau " },
      { tag: "tag", text: "V", extra: "Past" },
      { tag: "ROOT", text: "gewann " },
      { tag: "", text: "mit dem " },
      { tag: "MASC", text: "Mann" },
      { tag: "punct", text: "." }
    ] }
  }, { language: "de" });
  assert.deepEqual(validateAnnotation(record), []);
  assert.equal(record.spans.find((span) => span.label === "S").gender, "feminine");
  assert.equal(record.spans.find((span) => span.label === "V").tense, "past");
  assert.deepEqual(record.spans.find((span) => span.role === "gender"), {
    id: "german-morphology-s3", start: 24, end: 28, type: "function", label: "Gender", role: "gender", gender: "masculine"
  });
});

test("German-only morphology signals are not added to English records", () => {
  const record = legacyAnnotationToCanonical({ id: "english-control", original_text: "The time passed.", text_span: { children: [{ tag: "FEM", text: "The time " }, { tag: "tag", text: "V", extra: "Past" }, { tag: "ROOT", text: "passed" }, { tag: "punct", text: "." }] } }, { language: "en" });
  assert.equal(record.spans.some((span) => span.gender || span.tense), false);
});

test("pattern cards retain reusable slots, translated examples, and marked spans", () => {
  const [card] = patternToCanonicalCards({ id: "P1", group_id: "request", set_id: "set", metaphor_ru: "explanation", langs: [{ lang: "en", formula: "Could + subject + verb", example: "**Could you** help?", translation: "Не могли бы вы помочь?", examples: [{ text: "**Could you** wait?", translation_ru: "Не могли бы вы подождать?" }] }] });
  assert.deepEqual(validateAnnotation(card), []);
  assert.equal(card.slots[0].label, "Could + subject + verb");
  assert.equal(card.examples[0].translation, "Не могли бы вы подождать?");
  assert.equal(card.text, "Could you help?");
});

test("service-produced pattern annotations replace authored-only emphasis", () => {
  const pattern = { id: "P2", group_id: "request", set_id: "set", langs: [{ lang: "en", formula: "Will + subject + verb", example: "I will learn.", examples: [{ text: "We will practise.", translation_ru: "Мы будем практиковаться." }] }] };
  const service = { "P2:en:primary": { id: "service-primary", text: "I will learn.", spans: [{ id: "s1", start: 0, end: 1, type: "subject", label: "S" }], validation: { generator: "spacy-dependency" } }, "P2:en:1": { id: "service-example", text: "We will practise.", spans: [{ id: "s1", start: 0, end: 2, type: "subject", label: "S" }], validation: { generator: "spacy-dependency" } } };
  const [card] = patternToCanonicalCards(pattern, service);
  assert.equal(card.spans[0].label, "S");
  assert.equal(card.examples[0].spans[0].label, "S");
});

test("support-language preference appears only where translations have immediate value", () => {
  const root = process.cwd();
  const html = fs.readFileSync(path.join(root, "dist", patternPath("en", "CLF041").slice(1), "index.html"), "utf8");
  const script = fs.readFileSync(path.join(root, "public/assets/app.js"), "utf8");
  const header = html.slice(html.indexOf("<header"), html.indexOf("</header>") + 9);
  assert.doesNotMatch(header, /data-native-language-control/);
  assert.match(html, /class="context-language-preference section-pad"/);
  assert.match(html, /data-native-language-control/);
  assert.match(html, /data-native-translation hidden/);
  assert.match(html, /Translations and explanations in your language are not available yet/);
  assert.match(script, /metkagram:native-language/);
  assert.match(script, /next !== "ru"/);
  assert.match(script, /document\.documentElement\.lang === "ru"/);
});

test("article notes preserve annotation markup and localise the repeat control", () => {
  const root = process.cwd();
  const en = fs.readFileSync(path.join(root, "dist/en/explore/english/dialogues/IkXWCWXrzyFAUh2qVACA/index.html"), "utf8");
  const ru = fs.readFileSync(path.join(root, "dist/ru/explore/english/dialogues/IkXWCWXrzyFAUh2qVACA/index.html"), "utf8");
  const script = fs.readFileSync(path.join(root, "public/assets/app.js"), "utf8");
  assert.match(en, /data-review-card/);
  assert.match(en, /data-review-toggle[^>]+data-review-id="sentence-1"/);
  assert.match(en, />Mark as read<\/button>/);
  assert.match(ru, />Отметить как прочитанное<\/button>/);
  assert.match(en, /class="annotated-token[^>]*"><button class="grammar-tag[^>]*>[\s\S]*?<\/button>&nbsp;/);
  assert.match(script, /metkagram:sentence-review:v1/);
  assert.match(script, /classList\.toggle\("is-reviewed", reviewed\)/);
});

test("reading paragraphs point to existing sentences, with every dialogue grouped by turn", () => {
  const seen = new Set();
  for (const collections of Object.values(loadContent().collections)) {
    for (const [collection, { documents }] of Object.entries(collections)) {
      for (const doc of documents) {
        const joins = paragraphContinuations.get(doc.id);
        if (collection === "dialogues") assert.ok(joins?.length, doc.title);
        if (!joins) continue;
        assert.ok(joins.every((n, i) => n > (joins[i - 1] || 1) && n <= doc.annotations.length), doc.title);
        seen.add(doc.id);
      }
    }
  }
  assert.deepEqual(seen, new Set(paragraphContinuations.keys()));
});

test("editorial decisions survive reprocessing the reading collection", () => {
  const records = Object.values(loadContent().collections).flatMap(collections =>
    Object.values(collections).flatMap(({ documents }) =>
      documents.flatMap(doc => doc.annotations.map(a => a.canonical_annotation))));
  for (const record of records) {
    const copy = structuredClone(record);
    applyReadingEdits(copy);
    assert.deepEqual(copy, record, record.text);
    assert.doesNotMatch(record.text, / {2,}| ['’](?:ll|s|d)\b/);
  }
  const marks = sentence => {
    const r = records.find(r => r.text === sentence);
    return r.spans.map(mark => [mark.label, r.text.slice(mark.start, mark.end)]);
  };
  assert.deepEqual(marks("Do you have an elevator pitch ready?"), [["S", "you"], ["vI", "have"]]);
  assert.deepEqual(marks("Von Anfang an war klar, dass er erfolgreich sein wird.").at(-1), ["Hf", "wird"]);
  assert.deepEqual(marks("Schau nach oben!"), [["V", "Schau"]]);
  const imperative = records.find(r => r.text === "Schau nach oben!");
  assert.deepEqual(imperative.emphasis.review, []);
  assert.deepEqual(imperative.emphasis.groups.filter(g => g.kind === "predicate").flatMap(g => g.segments.map(s => s.text)), ["Schau"]);
  assert.deepEqual(marks("Good luck improving your conflict resolution skills!"), [["vP", "improving"]]);
  assert.deepEqual(marks("Good luck developing your leadership skills!"), [["vP", "developing"]]);
  assert.deepEqual(marks("Good luck with your networking!"), []);
  for (const r of records.filter(r => r.text.startsWith("According to "))) {
    assert.ok(!r.spans.some(s => s.start === 0));
    assert.ok(!r.emphasis.groups.some(g => g.segments.some(s => s.text === "According")));
  }
});

test("reader labels distinguish the perfect, a direct object and a fixed connector", () => {
  const records = Object.values(loadContent().collections).flatMap(collections =>
    Object.values(collections).flatMap(({ documents }) =>
      documents.flatMap(doc => doc.annotations.map(a => a.canonical_annotation))));
  const yoga = records.find(r => r.text.includes("it's been wonderful"));
  assert.deepEqual(yoga.spans.filter(s => ["'s", "been"].includes(yoga.text.slice(s.start, s.end))).map(s => s.label), ["Hr", "vP"]);
  const consider = records.find(r => r.text === "She considers the project challenging.");
  assert.deepEqual(consider.spans.filter(s => s.label === "S").map(s => consider.text.slice(s.start, s.end)), ["She"]);
  const exceptions = records.filter(r => r.text.includes("es sei denn"));
  assert.ok(exceptions.length);
  for (const r of exceptions) {
    const start = r.text.indexOf("es sei denn");
    assert.ok(!r.spans.some(s => start <= s.start && s.start < start + "es sei denn".length), r.text);
    assert.ok(!r.emphasis.groups.some(g => g.kind === "predicate" && g.segments.some(s => s.text === "sei")), r.text);
  }
});

test("both interfaces teach the same sentence with each tag on its own word", () => {
  for (const locale of ["en", "ru"]) {
    for (const [language, code, expected] of [
      ["english", "en", "[S]We [V]learn language patterns and [Hf]will [vI]use them."],
      ["german", "de", "[S]Wir [V]lernen [/→]die Muster und [Hf]werden [/→]sie [vI]benutzen."]
    ]) {
      const html = fs.readFileSync(path.join("dist", locale, "explore", language, "annotation-rules/index.html"), "utf8");
      const [, lang, sample] = html.match(/class="rules-sample">.*?<p lang="(en|de)">(.*?)<\/p>/s);
      assert.equal(lang, code);
      assert.equal(sample.replace(/<b [^>]+>(.*?)<\/b>&nbsp;/g, "[$1]").replace(/<[^>]+>/g, ""), expected);
    }
  }
});
