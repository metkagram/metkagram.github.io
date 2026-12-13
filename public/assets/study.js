import { paintBookmark, prefix, readBookmarks, toggleBookmark } from "./study-bookmarks.js";
import { setupTransfer } from "./study-transfer.js";
import { parseReview, rateLesson, studyQueue, todayCount, recallPrompt } from "./study-core.js";
import { readPatternProgress } from "./pattern-progress-core.js";

const root = document.querySelector(".study");
const locale = document.documentElement.lang;
const ru = locale === "ru";

const items = new Map([...root.querySelectorAll("[data-lesson]")].map(el => [el.id, el]));
const languages = [...root.querySelectorAll("[data-language-choice]")];
const rows = [...root.querySelectorAll("[data-select]")];
const step = root.querySelector(".study-step");
const finish = root.querySelector("[data-finish]");
const next = finish.querySelector("[data-next]");
const reviews = new Map();
const format = new Intl.DateTimeFormat(ru ? "ru-RU" : "en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const date = id => format.format(Date.parse(reviews.get(id).dueAt));
const tools = root.querySelector(".study-tools");
const goal = root.querySelector("[data-goal]");
const savedList = root.querySelector("[data-saved-list]");
const savedButton = root.querySelector("[data-open-saved]");
const phrase = root.querySelector("[data-phrase]");
const documents = JSON.parse(document.getElementById("study-index").textContent);
const lines = new Map();
for (const doc of documents) {
  doc.lines.forEach(([id, text, offset], i) => lines.set(id, {
    code: doc.code, title: doc.title, path: doc.path + "#sentence-" + (i + 1), text, offset
  }));
}
let bookmarks = new Set();
let language, active;
let temporary = false;

function warn() {
  temporary = true;
  root.querySelector("[data-storage]").setAttribute("role", "alert");
  root.querySelector("[data-storage]").textContent = ru
    ? "Хранилище недоступно. Прогресс останется только до закрытия или обновления страницы."
    : "Storage unavailable. Progress lasts only until you reload or leave this page.";
}

function load() {
  if (temporary) return;
  try {
    bookmarks = readBookmarks();
    reviews.clear();
    for (const id of items.keys()) reviews.set(id, parseReview(localStorage.getItem(prefix + id)));
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key?.startsWith(prefix)) continue;
      const id = key.slice(prefix.length);
      if (lines.has(id)) reviews.set(id, parseReview(localStorage.getItem(key)));
    }
    return localStorage.getItem(prefix + "language");
  } catch { warn(); }
}

function store(key, value) {
  try { localStorage.setItem(prefix + key, value); } catch { warn(); }
}

function read(key) {
  try { return localStorage.getItem(prefix + key); } catch { warn(); }
}

function refreshSaved(ids) {
  savedButton.querySelector("span").textContent = ids.length;
  root.querySelector("[data-empty-saved]").hidden = ids.length > 0;
  root.querySelector("[data-browse]").href = documents.find(doc => doc.code === language).path.split("/").slice(0,4).join("/") + "/";
  const container = root.querySelector("[data-saved-rows]");
  container.replaceChildren();
  for (const id of savedList.hidden ? [] : ids) {
    const line = lines.get(id);
    const row = document.createElement("div");
    const source = document.createElement("a");
    source.href = line.path;
    source.lang = line.code;
    source.textContent = line.text;
    const practice = document.createElement("button");
    practice.textContent = ru ? "Повторить" : "Practise";
    practice.addEventListener("click", () => openLesson(id));
    const remove = document.createElement("button");
    remove.textContent = ru ? "Убрать" : "Remove";
    remove.addEventListener("click", () => toggle(id));
    const info = document.createElement("div");
    info.append(source);
    if (reviews.get(id)) {
      const time = document.createElement("small");
      time.textContent = Date.parse(reviews.get(id).dueAt) <= Date.now() ? (ru ? "Пора повторить" : "Due now") : (ru ? "Повторить " : "Review on ") + date(id);
      info.append(time);
    }
    row.append(info, practice, remove);
    container.append(row);
  }
  for (const button of root.querySelectorAll("[data-bookmark]")) {
    paintBookmark(button, bookmarks.has(button.dataset.bookmark), ru);
  }
  if (savedList.hidden) return;
  const pages = root.querySelector("[data-saved-pages]");
  pages.replaceChildren();
  try {
    const urls = JSON.parse(localStorage.getItem("metkagram:saved-pages") || "[]");
    if (!Array.isArray(urls)) return;
    for (const value of urls) {
      const url = new URL(value);
      if (url.origin !== "https://metkagram.github.io" || !/^\/(ru|en)\//.test(url.pathname)) continue;
      if (!pages.childElementCount) {
        const heading = document.createElement("h3");
        heading.textContent = ru ? "Сохранённые страницы" : "Saved pages";
        pages.append(heading);
      }
      const link = document.createElement("a");
      link.href = url.pathname;
      link.textContent = documents.find(doc => doc.path.slice(3) === url.pathname.slice(3))?.title || url.pathname;
      pages.append(link);
    }
  } catch { /* Legacy page bookmarks are optional. */ }
}

function toggle(id) {
  try {
    bookmarks = toggleBookmark(id);
    if (active === id && !bookmarks.has(id)) openLesson(updatePlan().next, false);
    else updatePlan();
  } catch { warn(); }
}

function updatePlan() {
  const ids = [...items.keys()].filter(id => items.get(id).dataset.language === language);
  const savedIds = [...bookmarks].filter(id => lines.get(id)?.code === language).reverse();
  const tasks = [...savedIds, ...ids];
  const queue = studyQueue(tasks, reviews);
  const done = todayCount([...reviews.keys()].filter(id => (lines.get(id)?.code || items.get(id)?.dataset.language) === language), reviews);
  const target = Number(goal.value);
  const agenda = [...queue.due, ...tasks.filter(id => !reviews.get(id))].slice(0, Math.max(0, target - done));
  const progress = root.querySelector("progress");
  progress.max = target;
  progress.value = done;
  root.querySelector("[data-today]").textContent = (ru ? "Сегодня " : "Today ") + done + " / " + target + (done >= target ? " ✓" : "");
  const practice = root.querySelector("[data-phrase-plan]");
  practice.hidden = savedIds.length === 0;
  practice.textContent = ru ? "Повторить мои фразы →" : "Practise my phrases →";
  const phraseCount = agenda.filter(id => lines.has(id)).length;
  if (phraseCount) practice.textContent += (ru ? " Сегодня " : " Today ") + phraseCount;
  practice.onclick = () => openLesson(studyQueue(savedIds, reviews).next || savedIds[0]);
  refreshSaved(savedIds);
  const due = queue.due;
  const planned = queue.planned.filter(id => items.has(id));
  root.querySelector("[data-summary]").textContent = ru
    ? `Пройдено ${planned.length} из ${ids.length} · Повторить ${due.length}`
    : `${planned.length} of ${ids.length} done · ${due.length} due`;
  for (const row of rows) {
    const id = row.dataset.select;
    row.parentElement.hidden = !ids.includes(id);
    if (id === active) row.setAttribute("aria-current", "step");
    else row.removeAttribute("aria-current");
    row.querySelector("small").textContent = due.includes(id) ? (ru ? "Повторить" : "Due")
      : reviews.get(id) ? "✓ " + date(id) : agenda.includes(id) ? (ru ? "Сегодня" : "Today") : "";
  }
  const count = Object.keys(readPatternProgress().items).length;
  root.querySelector("[data-patterns]").textContent = count ? (ru ? `· Пройдено ${count}` : `· ${count} done`) : "";
  return queue;
}

function focusDesk(node) {
  node.focus({ preventScroll: true });
  step.scrollIntoView({ block: "start", behavior: "instant" });
}

function setFragment(target) {
  history.replaceState(history.state, "", "#" + target);
  document.querySelector(".locale-button").hash = target;
}

function showFinish(id) {
  active = null;
  store("resume:" + language, "");
  const queue = updatePlan();
  const complete = !queue.next;
  finish.hidden = false;
  finish.querySelector("h2").textContent = complete ? (ru ? "На сегодня всё" : "All caught up") :
    (ru ? "Занятие завершено" : "Lesson complete");
  const when = date(complete ? queue.planned[0] : id);
  finish.querySelector("p").textContent = complete
    ? (ru ? `Ближайшее повторение — ${when}. Можно выбрать любое занятие из плана.` : `Next review on ${when}. You can revisit any lesson in the plan.`)
    : (ru ? `Вернитесь к этой фразе ${when}.` : `Return to this phrase on ${when}.`);
  if (!complete && root.querySelector("progress").position === 1) {
    finish.querySelector("h2").textContent = ru ? "Цель на сегодня достигнута" : "Daily goal reached";
  }
  next.hidden = complete;
  step.textContent = (id ? "✓ " + (items.get(id)?.querySelector("h2").textContent || (ru ? "Мои фразы" : "My phrases")) : (ru ? "План занятий" : "Lesson plan"));
  setFragment(language);
}

function openLesson(id, moveFocus = true) {
  savedList.hidden = true;
  savedButton.setAttribute("aria-expanded", "false");
  phrase.hidden = true;
  for (const item of items.values()) item.hidden = item.id !== id;
  finish.hidden = true;
  active = id;
  if (!id) {
    showFinish();
    if (moveFocus) focusDesk(finish.querySelector("h2"));
    return;
  }
  const item = items.get(id);
  const queue = updatePlan();
  store("resume:" + language, id);
  if (lines.has(id)) {
    const line = lines.get(id);
    phrase.hidden = false;
    step.textContent = ru ? "Мои фразы · По памяти" : "My phrases · From memory";
    const prompt = phrase.querySelector(".study-prompt");
    prompt.lang = language;
    prompt.textContent = recallPrompt(line.text, line.offset);
    const input = phrase.querySelector("input");
    input.lang = language;
    input.value = "";
    input.readOnly = false;
    phrase.querySelector("[data-solution]").hidden = true;
    phrase.querySelector("[data-reveal]").hidden = false;
    const answer = phrase.querySelector(".study-answer");
    answer.lang = language;
    answer.textContent = line.text;
    const source = phrase.querySelector("a");
    source.href = line.path;
    source.textContent = line.title + " ↗";
    source.lang = language;
    setFragment(language);
    if (moveFocus) focusDesk(phrase.querySelector("h2"));
    return;
  }
  const review = queue.due.includes(id);
  const prompts = item.querySelectorAll(".study-prompt");
  const index = (reviews.get(id)?.attempts ?? 0) % prompts.length;
  prompts.forEach((prompt, i) => { prompt.hidden = i !== index; });
  item.querySelectorAll("[data-example] p").forEach((answer, i) => { answer.hidden = i !== index; });
  item.querySelector("[data-example]").open = false;
  const answer = item.querySelector("textarea");
  if (answer.dataset.task !== String(index)) answer.value = "";
  answer.dataset.task = String(index);
  answer.readOnly = false;
  const recall = review || read("step:" + language) === id;
  item.querySelector("[data-reading]").hidden = recall;
  item.querySelector("[data-try]").hidden = false;
  item.querySelector("[data-recall]").hidden = !recall;
  item.querySelector("[data-compare]").hidden = false;
  item.querySelector("[data-example]").hidden = true;
  item.querySelector("[data-rate]").hidden = true;
  step.textContent = review ? (ru ? "Повторение · По памяти" : "Review · From memory") : (ru ? "1 / 3 · Разбор" : "1 / 3 · Read");
  if (recall && !review) step.textContent = ru ? "2 / 3 · Своя фраза" : "2 / 3 · Your turn";
  setFragment(id);
  if (moveFocus) focusDesk(item.querySelector("h2"));
}

function choose(target, moveFocus = true) {
  const requested = items.get(target)?.dataset.language || target;
  language = languages.some(el => el.dataset.languageChoice === requested) ? requested : languages[0].dataset.languageChoice;
  for (const el of languages) el.setAttribute("aria-pressed", String(el.dataset.languageChoice === language));
  store("language", language);
  const preference = read("goal:" + language);
  goal.value = ["1", "3", "5"].includes(preference) ? preference : "3";
  const queue = updatePlan();
  const resume = read("resume:" + language);
  const valid = items.get(resume)?.dataset.language === language || (bookmarks.has(resume) && lines.get(resume)?.code === language);
  openLesson(items.has(target) ? target : queue.due[0] || (valid && resume) || queue.next, moveFocus);
}

for (const item of items.values()) {
  const reading = item.querySelector("[data-reading]");
  const recall = item.querySelector("[data-recall]");
  const example = item.querySelector("[data-example]");
  const answer = item.querySelector("textarea");
  const compare = item.querySelector("[data-compare]");
  const start = item.querySelector("[data-try]");
  answer.parentElement.hidden = false;
  start.addEventListener("click", () => {
    step.textContent = ru ? "2 / 3 · Своя фраза" : "2 / 3 · Your turn";
    store("step:" + language, item.id);
    reading.hidden = true;
    recall.hidden = false;
    focusDesk(item.querySelector("h2"));
  });
  compare.addEventListener("click", () => {
    step.textContent = ru ? "3 / 3 · Сравнение" : "3 / 3 · Compare";
    answer.readOnly = true;
    compare.hidden = true;
    example.hidden = false;
    example.open = true;
    item.querySelector("[data-rate]").hidden = false;
    // Restore the source only after the attempt, below the comparison.
    start.hidden = true;
    reading.hidden = false;
    recall.after(reading);
    focusDesk(example.querySelector("summary"));
    example.scrollIntoView({ block: "nearest", behavior: "instant" });
  });
}

function rate(id, rating) {
  const value = rateLesson(reviews.get(id), rating);
  reviews.set(id, value);
  store(id, JSON.stringify(value));
  store("step:" + language, "");
  if (items.has(id)) {
    items.get(id).querySelector("textarea").value = "";
    items.get(id).hidden = true;
  }
  phrase.hidden = true;
  phrase.querySelector("input").value = "";
  showFinish(id);
  focusDesk(finish.querySelector("h2"));
}

phrase.querySelector("[data-reveal]").addEventListener("click", event => {
  event.currentTarget.hidden = true;
  phrase.querySelector("input").readOnly = true;
  phrase.querySelector("[data-solution]").hidden = false;
  phrase.querySelector("a").focus();
});
root.querySelectorAll("[data-rating]").forEach(button => {
  button.addEventListener("click", () => rate(active, button.dataset.rating));
});
root.querySelectorAll("[data-bookmark]").forEach(button => {
  button.addEventListener("click", () => toggle(button.dataset.bookmark));
});
goal.addEventListener("change", () => {
  store("goal:" + language, goal.value);
  updatePlan();
});
savedButton.addEventListener("click", () => {
  savedList.hidden = !savedList.hidden;
  savedButton.setAttribute("aria-expanded", String(!savedList.hidden));
  if (!savedList.hidden) {
    updatePlan();
    savedList.querySelector("h2").focus();
  }
});
root.querySelector("[data-open-plan]").addEventListener("click", () => {
  savedList.hidden = true;
  savedButton.setAttribute("aria-expanded", "false");
  root.querySelector("aside h2").focus();
});
tools.hidden = false;
setupTransfer(root, ru, items, lines, languages.map(el => el.dataset.languageChoice), () => {
  load();
  choose(language, false);
});

languages.forEach(el => el.addEventListener("click", () => choose(el.dataset.languageChoice, false)));
rows.forEach(row => row.addEventListener("click", () => openLesson(row.dataset.select)));
next.addEventListener("click", () => openLesson(updatePlan().next));
root.querySelector("aside").hidden = false;
languages[0].parentElement.hidden = false;
step.hidden = false;
const saved = load();
choose(location.hash.slice(1) || saved, false);
window.addEventListener("hashchange", () => choose(location.hash.slice(1)));
function refresh() {
  load();
  if (lines.has(active) && !bookmarks.has(active)) openLesson(updatePlan().next, false);
  else if (active) updatePlan();
  else if (updatePlan().due.length) openLesson(updatePlan().next, false);
}
window.addEventListener("pageshow", event => { if (event.persisted) refresh(); });
window.addEventListener("storage", event => { if (!event.key || event.key.startsWith(prefix)) refresh(); });
