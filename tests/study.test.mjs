import { test } from "node:test";
import assert from "node:assert/strict";
import { loadContent } from "../src/content.mjs";
import { lessonFeed, resolveLessons, studyPage } from "../src/study.mjs";
import { parseReview, rateLesson, studyQueue } from "../public/assets/study-core.js";

test("lessons resolve to marked public sentences, including both tasks in each UI", () => {
  const content = loadContent();
  const lessons = resolveLessons(content);
  for (const lang of ["en", "de"]) assert.ok(lessons.filter(l => l.code === lang).length >= 7);
  for (const locale of ["ru","en"]) {
    const page = studyPage(locale, lessons, content);
    for (const lesson of lessons) {
      assert.ok(page.includes(`/${locale}/explore/${lesson.slug}/${lesson.group}/${lesson.document.id}/#sentence-${lesson.number}`));
      assert.ok(page.includes(`tag-rule-${lesson.id}-`));
    }
  }
  const first = lessons[0];
  assert.throws(() => resolveLessons(content, [first, first]), /Invalid lesson ID/);
  assert.throws(() => resolveLessons(content, [{ ...first, tasks: [] }]), /Incomplete lesson/);
  assert.throws(() => resolveLessons(content, [{ ...first, source: "missing" }]), /Missing annotated/);
});

test("oldest due first, then unseen lessons, then rest", () => {
  const day = 86400000;
  const reviews = new Map([["a", rateLesson(null, "got-it", 0)], ["b", rateLesson(null, "needs-work", 0)]]);
  const ids = ["a", "b", "c"];
  assert.equal(studyQueue(ids, reviews, 0).next, "c");
  assert.equal(studyQueue(["a","b"], reviews, 0).next, undefined);
  assert.deepEqual(studyQueue(ids, reviews, day * 3).due, ["b","a"]);
  assert.equal(studyQueue(ids, reviews, day).next, "b");
  const a = reviews.get("a");
  assert.deepEqual(rateLesson(a, "got-it", day), a);
  assert.equal(rateLesson(a, "got-it", day * 3).intervalDays, 6);
  assert.equal(rateLesson(a, "needs-work", day * 3).attempts, 2);
  assert.deepEqual(parseReview(JSON.stringify(a)), a);
  for (const value of ["{", "[]", "null", '{"attempts":1,"dueAt":"bad"}']) assert.equal(parseReview(value), null);
});

test("each subscription only includes lessons in the requested language and links to stable exercises", () => {
  const lessons = resolveLessons(loadContent());
  for (const locale of ["en", "ru"]) {
    for (const code of ["en", "de"]) {
      const xml = lessonFeed(locale, lessons, code);
      assert.ok(xml.includes(`/${locale}/study/${code}.xml`));
      assert.equal(xml.match(/<item>/g).length, lessons.filter(l => l.code === code).length);
      for (const lesson of lessons) {
        assert.equal(xml.includes(`/${locale}/study/#${lesson.id}</link>`), lesson.code === code);
        assert.equal(xml.includes(`urn:metkagram:lesson:${locale}:${lesson.id}</guid>`), lesson.code === code);
      }
    }
  }
});

import { readingIndex } from "../src/study.mjs";
import { readBackup, recallPrompt, todayCount } from "../public/assets/study-core.js";

test("each bookmark has a unique source and a usable gap", () => {
  const content = loadContent();
  const ids = new Set();
  for (const doc of readingIndex(content, "ru")) {
    for (const [id, text, offset] of doc.lines) {
      assert.ok(!ids.has(id));
      ids.add(id);
      assert.ok(recallPrompt(text, offset).includes("____"));
    }
  }
  assert.equal(ids.size, 969);
  assert.equal(recallPrompt("Das kann warten.", 9), "Das kann ____.");
});

test("backup import only accepts known identifiers and valid review data", () => {
  const data = { format: "metkagram-study-1", saved: ["line", "unknown"], reviews: { line: rateLesson(null, "got-it", 0) }, goals: { en: 5, de: -1 } };
  const restore = () => readBackup(JSON.stringify(data), new Set(), new Set(["line"]), ["en","de"]);
  assert.deepEqual(restore().saved, ["line"]);
  assert.deepEqual(restore().goals, { en: 5 });
  assert.equal(todayCount(["line"], restore().reviews, new Date(0)), 1);
  assert.equal(todayCount(["line"], restore().reviews, new Date(86400000)), 0);
  data.reviews.line.streak = "invalid";
  assert.throws(restore);
});
