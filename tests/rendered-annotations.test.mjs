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
