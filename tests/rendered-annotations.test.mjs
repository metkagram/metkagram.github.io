import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { loadContent } from "../src/content.mjs";
import { loadPracticeAnnotationLayer } from "../src/practice-annotations.mjs";
import { patternPath } from "../src/seo-slugs.mjs";

const readPage = route => readFileSync(`dist${route}index.html`, "utf8");

// The generic renderer test does not go through the display-only contraction
// grouping or the buttons. Check both on the actual pages written by the build.
function checkLine(html, record, key) {
  const tags = [];
  const line = html
    .replace(/<button [^>]*data-tag-trigger>([^<]+)<span class="tag-tooltip"[\s\S]*?<\/button>&nbsp;/g, (_, tag) => {
      tags.push(tag);
      return "\0";
    })
    .replace(/<[^>]*>/g, "")
    .replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&amp;", "&");
  assert.equal(line.replaceAll("\0", ""), record.text, key);
  for (const [, text] of html.matchAll(/<span class="learning-emphasis [^"]+"[^>]*>(.*?)<\/span>/gs)) {
    assert.ok(text && text === text.trim(), `${key}: emphasis spills into a separator`);
  }
  assert.deepEqual(tags, record.spans.filter(s => s.label !== "Gender").map(s => s.label), key);
  const headings = [...html.matchAll(/class="tag-focus" lang="(en|de)">([^<]+)<\/span>/g)];
  assert.equal(headings.length, tags.length, key);
  assert.ok(headings.every(([, lang, text]) => lang === record.language && text.trim()), key);
  if (record.language === "en") {
    assert.doesNotMatch(line, /[a-z]\0+['’](?:s|m|ve|ll|re|d)\b|[a-z]-\0+[a-z]/i, key);
    assert.doesNotMatch(html, /class="tag-focus" lang="en">[^<]*\b(?:ca|wo)\b/i, key);
    assert.doesNotMatch(html, /[a-z]<\/span>(?:<\/span>)*n['’]t\b/i, key);
  }
}

test("all rendered reader and Practice lines preserve source text, tag order and word boundaries", () => {
  const content = loadContent();
  const { items } = loadPracticeAnnotationLayer(content);
  for (const locale of ["en", "ru"]) {
    for (const [target, collections] of Object.entries(content.collections)) {
      for (const [name, collection] of Object.entries(collections)) {
        for (const doc of collection.documents) {
          const page = readPage(`/${locale}/explore/${target}/${name}/${doc.id}/`);
          const lines = [...page.matchAll(/data-review-card><span class="annotated-line">(.*?)<\/span><span class="reader-note"/gs)];
          assert.equal(lines.length, doc.annotations.length, doc.id);
          doc.annotations.forEach((a, i) => checkLine(lines[i][1], a.canonical_annotation, a.id));
        }
      }
    }
    for (const pattern of content.advancedPatterns) {
      const page = readPage(patternPath(locale, pattern));
      const counts = { en: 0, de: 0 };
      for (const [, language, line] of page.matchAll(/<div class="pattern-comparison-language" lang="(en|de)"[^>]*>.*?<p>(.*?)<\/p>/gs)) {
        const key = `${pattern.id}:${language}:${++counts[language]}`;
        checkLine(line, items[key], key);
      }
      for (const { lang, examples } of pattern.langs) assert.equal(counts[lang], examples.length, pattern.id);
    }
  }
});

test("each Practice card shows both distinct Russian cues or one shared cue before the examples", () => {
  const content = loadContent();
  for (const locale of ["en", "ru"]) for (const pattern of content.advancedPatterns) {
    const page = readPage(patternPath(locale, pattern));
    const cards = [...page.matchAll(/<li class="pattern-comparison-card">([\s\S]*?)<\/li>/g)]
      .filter(([, card]) => card.includes('class="pattern-comparison-sentences"'));
    const examples = lang => pattern.langs.find(l => l.lang === lang).examples;
    const english = examples("en"), german = examples("de");
    assert.equal(cards.length, Math.max(english.length, german.length), pattern.id);
    for (const [i, [, card]] of cards.entries()) {
      const key = `${locale}/${pattern.id}/${i + 1}`;
      const en = english[i]?.translation_ru, de = german[i]?.translation_ru;
      const expected = en === de ? [["shared", en]] : [["en", en], ["de", de]].filter(([, value]) => value);
      const cues = [...card.matchAll(/<p lang="ru"(?: data-translation-for="(en|de)")?>(.*?)<\/p>/gs)];
      assert.deepEqual(cues.map(([, lang, body]) => {
        if (lang) assert.ok(body.startsWith(`<span class="cue-language">${lang.toUpperCase()}</span>`), key);
        const text = body.replace(/<span class="cue-language">.*?<\/span>/, "").replace(/<\/?span>/g, "");
        return [lang ?? "shared", text.replaceAll("&lt;", "<").replaceAll("&gt;", ">")
          .replaceAll("&quot;", '"').replaceAll("&#039;", "'").replaceAll("&amp;", "&")];
      }), expected, key);
      assert.ok(cues.every(cue => cue.index < card.indexOf('class="pattern-comparison-sentences"')), key);
    }
  }
});
