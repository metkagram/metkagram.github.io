import { nextPracticeReview } from "./practice-loop-core.js";

export function parseReview(raw) {
  try {
    const item = JSON.parse(raw);
    if (Number.isSafeInteger(item?.attempts) && item.attempts > 0 &&
        Number.isInteger(item.intervalDays) && item.intervalDays > 0 && item.intervalDays <= 30 &&
        Number.isFinite(Date.parse(item.dueAt))) return item;
  } catch { /* Ignore an unreadable item without losing other lessons. */ }
  return null;
}

export function studyQueue(ids, reviews, now = Date.now()) {
  const planned = ids.filter(id => reviews.get(id))
    .sort((a, b) => Date.parse(reviews.get(a).dueAt) - Date.parse(reviews.get(b).dueAt));
  const due = planned.filter(id => Date.parse(reviews.get(id).dueAt) <= now);
  const next = due[0] || ids.find(id => !reviews.get(id));
  return { next, due, planned };
}

export function rateLesson(previous, rating, now = Date.now()) {
  // Rehearsing early must not keep pushing the scheduled test further away.
  if (previous && Date.parse(previous.dueAt) > now && rating === "got-it") return previous;
  return { ...nextPracticeReview(previous, rating, now), attempts: (previous?.attempts || 0) + 1 };
}

export function recallPrompt(text, offset) {
  const words = [...text.matchAll(/\p{L}+(?:['’\-]\p{L}+)*/gu)];
  const word = words.find(w => w.index === offset) || words.sort((a, b) => b[0].length - a[0].length)[0];
  if (!word) return text;
  const hint = words.length === 1 ? word[0][0] : "";
  return text.slice(0, word.index) + hint + "____" + text.slice(word.index + word[0].length);
}

export function todayCount(ids, reviews, now = new Date()) {
  return ids.filter(id => new Date(reviews.get(id)?.reviewedAt).toDateString() === now.toDateString()).length;
}

export function readBackup(raw, lessons, lines, languages) {
  const data = JSON.parse(raw);
  if (data?.format !== "metkagram-study-1" || !Array.isArray(data.saved) ||
      !data.reviews || !data.goals) throw new Error("Invalid study backup");
  const saved = data.saved.filter(id => lines.has(id));
  const goals = {};
  for (const lang of languages) {
    if ([1,3,5].includes(data.goals[lang])) goals[lang] = data.goals[lang];
  }
  const reviews = new Map();
  for (const [id, value] of Object.entries(data.reviews)) {
    if (!lessons.has(id) && !lines.has(id)) continue;
    const review = parseReview(JSON.stringify(value));
    if (!review || !Number.isFinite(Date.parse(review.reviewedAt)) ||
        !["got-it", "needs-work"].includes(review.lastRating) ||
        !Number.isSafeInteger(review.streak) || review.streak < 0) throw new Error("Invalid review");
    const { reviewedAt, dueAt, attempts, intervalDays, lastRating, streak } = review;
    reviews.set(id, { reviewedAt, dueAt, attempts, intervalDays, lastRating, streak });
  }
  return { saved, goals, reviews };
}
