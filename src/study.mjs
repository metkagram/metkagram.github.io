import syllabus from "../data/study-lessons.json" with { type: "json" };
import { annotationLanguages, getLanguage, interfaceLocales } from "./language-registry.mjs";
import { SITE_URL, bookmarkIcon, annotationLine, escapeHtml, itemUrl, layout } from "./render.mjs";

// Keep bookmarks and review history independent of both document order and UI locale.
export function resolveLessons(content, records = syllabus) {
  const sources = new Map();
  const wanted = new Set(records.map(record => record.source));
  for (const code of annotationLanguages) {
    const { slug } = getLanguage(code);
    for (const [group, collection] of Object.entries(content.collections[slug] || {})) {
      for (const document of collection.documents) {
        document.annotations.forEach((line, i) => {
          if (!wanted.has(line.id)) return;
          if (sources.has(line.id)) throw new Error(`Ambiguous lesson source: ${line.id}`);
          sources.set(line.id, { code, slug, group, document, line, number: i + 1 });
        });
      }
    }
  }
  const ids = new Set([...annotationLanguages, "language"]);
  return records.map(record => {
    const { id, source, title, note, tasks } = record;
    const match = sources.get(source);
    if (!match?.line.canonical_annotation?.spans?.length) throw new Error(`Missing annotated lesson source: ${source}`);
    if (!/^[a-z][a-z0-9-]+$/.test(id) || ids.has(id)) throw new Error(`Invalid lesson ID: ${id}`);
    ids.add(id);
    if (!Array.isArray(tasks) || tasks.length < 2 || tasks.some(task => !task.example?.trim()) ||
        new Set(tasks.map(task => task.example)).size !== tasks.length ||
        interfaceLocales.some(locale => [title, note, ...tasks].some(field => !field?.[locale]?.trim()))) {
      throw new Error(`Incomplete lesson: ${id}`);
    }
    return { ...record, ...match };
  });
}

function exercise(locale, lesson) {
  const { id, code, title, line, slug, group, document, number, tasks, note } = lesson;
  const ru = locale === "ru";
  const source = itemUrl(locale, slug, group, document) + "#sentence-" + number;
  return `<article data-lesson="${id}" data-language="${code}" id="${id}">
    <h2 tabindex="-1">${escapeHtml(title[locale])}</h2>
    <div data-reading>
      <p class="study-guide">${ru ? "Прочитайте фразу. Нажмите на метку, чтобы разобрать слово." : "Read the sentence. Select a tag to explore the word."}</p>
      <div class="reader-text"><p class="annotated-line" lang="${code}">${annotationLine(line, locale, slug, id)}</p></div>
      <p class="study-note">${escapeHtml(note[locale])}</p>
      <a class="study-source" href="${source}">${ru ? "Открыть фразу в тексте" : "Read in context"} ↗</a>
      <button class="save-lesson" data-bookmark="${line.id}" hidden>${bookmarkIcon}<span></span></button>
      <button class="study-primary" data-try hidden>${ru ? "Попробовать без подсказки" : "Try without hints"} →</button>
    </div>
    <div data-recall>
      ${tasks.map(task => `<p class="study-prompt">${escapeHtml(task[locale])}</p>`).join("")}
      <label hidden>${ru ? "Ответьте вслух или запишите свой вариант" : "Say it aloud or write your answer"}
        <textarea lang="${code}" rows="3" autocomplete="off" maxlength="800"></textarea>
      </label>
      <button class="study-primary" data-compare hidden>${ru ? "Сравнить с примером" : "Compare with an example"} →</button>
      <details data-example>
        <summary>${ru ? "Возможный ответ" : "One possible answer"}</summary>
        ${tasks.map(task => `<p lang="${code}">${escapeHtml(task.example)}</p>`).join("")}
      </details>
      <div data-rate hidden>
        <p>${ru ? "Сравните конструкцию и смысл. Слова могут отличаться. Получилось сказать самому?" : "Compare the structure and meaning. Different wording is fine. Could you say it on your own?"}</p>
        <button data-rating="needs-work">${ru ? "Нужна подсказка" : "Needed help"}</button>
        <button class="study-primary" data-rating="got-it">${ru ? "Получилось" : "Got it"}</button>
      </div>
    </div>
  </article>`;
}

// Resolve bookmarks against the current public reading list, never stored URLs or HTML.
export function readingIndex(content, locale) {
  const documents = [];
  for (const code of annotationLanguages) {
    const { slug } = getLanguage(code);
    for (const [group, collection] of Object.entries(content.collections[slug])) {
      for (const doc of collection.documents) {
        const lines = doc.annotations.map(line => [
          line.id, line.original_text, line.canonical_annotation.spans.find(span => span.type === "verb")?.start
        ]);
        documents.push({ code, title: doc.title, path: itemUrl(locale, slug, group, doc), lines });
      }
    }
  }
  return documents;
}

function studyTools(ru, locale) {
  return `<div class="study-tools" hidden>
    <div class="study-today">
      <div><strong data-today role="status"></strong><progress max="3" value="0" aria-label="${ru ? "Цель на сегодня" : "Daily goal"}"></progress></div>
      <label>${ru ? "Цель на день" : "Daily goal"}
        <select data-goal>${[1, 3, 5].map(n => `<option value="${n}">${n} ${ru ? n === 1 ? "задание" : n === 3 ? "задания" : "заданий" : n === 1 ? "task" : "tasks"}</option>`).join("")}</select>
      </label>
      <button data-open-plan>${ru ? "План" : "Plan"} ↓</button>
      <button data-open-saved>${bookmarkIcon}${ru ? "Сохранённое" : "Saved"} <span></span></button>
    </div>
    <div data-saved-list hidden>
      <h2 tabindex="-1">${ru ? "Мои фразы" : "My phrases"}</h2>
      <p data-empty-saved>${ru ? "Нажмите на закладку рядом с фразой в режиме «По предложениям». Она попадёт в ваш план." : "Select the bookmark beside a phrase in Sentences mode to add it to your plan."}</p>
      <div data-saved-rows></div>
      <a data-browse href="/${locale}/explore/">${ru ? "Найти фразы в текстах" : "Find phrases in the library"} →</a>
      <div data-saved-pages></div>
    </div>
  </div>`;
}

function savedPractice(ru) {
  return `<section data-phrase hidden>
    <h2 tabindex="-1">${ru ? "Вспомните пропущенное слово" : "Recall the missing word"}</h2>
    <p class="study-prompt"></p>
    <label>${ru ? "Произнесите фразу или впишите слово" : "Say the sentence or type the missing word"}
      <input autocomplete="off" spellcheck="false" maxlength="100">
    </label>
    <button class="study-primary" data-reveal>${ru ? "Показать фразу" : "Show phrase"}</button>
    <div data-solution hidden>
      <p class="study-answer"></p>
      <a class="study-source"></a>
      <p>${ru ? "Скажите свою фразу с этим словом. Удалось вспомнить без подсказки?" : "Use the word in a sentence of your own. Did you remember it unaided?"}</p>
      <button data-rating="needs-work">${ru ? "Нужна подсказка" : "Needed help"}</button>
      <button class="study-primary" data-rating="got-it">${ru ? "Получилось" : "Got it"}</button>
    </div>
  </section>`;
}

export function studyPage(locale, lessons, content) {
  const ru = locale === "ru";
  const title = ru ? "Мои занятия" : "My lessons";
  const description = ru ? "Разберите английскую или немецкую фразу с метками, ответьте в новой ситуации и вернитесь к ней через несколько дней." : "Explore an annotated English or German sentence, use it in a new situation and return for spaced practice.";
  const languages = [...new Set(lessons.map(lesson => lesson.code))];
  const body = `<section class="study">
    <header>
      <h1>${title}</h1>
      <div role="group" aria-label="${ru ? "Язык занятий" : "Study language"}" hidden>
        ${languages.map(code => `<button data-language-choice="${code}" lang="${code}">${getLanguage(code).nativeName}</button>`).join("")}
      </div>
    </header>
    ${studyTools(ru, locale)}
    <p class="study-loading" role="status">${ru ? "Загружаем план…" : "Loading your plan…"}</p>
    <script type="application/json" id="study-index">${JSON.stringify(readingIndex(content, locale)).replaceAll("<", "\\u003c")}</script>
    <noscript><p>${ru ? "Для записи прогресса включите JavaScript. Можно заниматься по списку ниже." : "Enable JavaScript to track progress or work through the lessons below."}</p></noscript>
    <div class="study-body">
      <section class="study-desk">
        <p class="study-step" hidden></p>
        ${languages.map(code => `<div id="${code}">${lessons.filter(lesson => lesson.code === code).map(lesson => exercise(locale, lesson)).join("")}</div>`).join("")}
        ${savedPractice(ru)}
        <div data-finish hidden>
          <h2 tabindex="-1">${ru ? "Занятие завершено" : "Lesson complete"}</h2>
          <p></p>
          <button class="study-primary" data-next>${ru ? "Следующее занятие" : "Next lesson"} →</button>
          <a href="/${locale}/explore/">${ru ? "Выбрать текст для чтения" : "Choose something to read"} →</a>
        </div>
      </section>
      <aside hidden>
        <h2 tabindex="-1">${ru ? "План занятий" : "Lesson plan"}</h2>
        <p data-summary aria-live="polite"></p>
        <ol>${lessons.map(lesson => `<li><button data-select="${lesson.id}"><span>${escapeHtml(lesson.title[locale])}</span><small></small></button></li>`).join("")}</ol>
        <button data-phrase-plan hidden></button>
        <p data-storage>${ru ? "Прогресс хранится только в этом браузере. Текст ответов не сохраняется." : "Progress stays in this browser. Your answers are not saved."}</p>
        <a href="/${locale}/practice/">${ru ? "Библиотека паттернов" : "Pattern library"} <span data-patterns></span> →</a>
        <details class="study-feeds">
          <summary>${ru ? "Перенести прогресс" : "Transfer progress"}</summary>
          <p>${ru ? "Скачайте план, фразы и даты повторений для обоих языков. Откройте файл здесь на другом устройстве. Фразы объединятся, для повторений останется более свежая запись." : "Download both languages’ plans, phrases and review dates. Open the file here on another device. Saved phrases are combined and newer reviews are kept."}</p>
          <button data-export>${ru ? "Скачать" : "Download"}</button>
          <button data-import>${ru ? "Загрузить" : "Import"}</button>
          <input hidden type="file" accept=".json,application/json" data-backup>
          <p role="status" data-transfer-status></p>
        </details>
        <details class="study-feeds">
          <summary>${ru ? "Новые занятия по RSS" : "New lessons via RSS"}</summary>
          <p>${ru ? "Скопируйте ссылку в приложение для чтения RSS." : "Copy a link into your feed reader."}</p>
          ${languages.map(code => `<a type="application/rss+xml" href="/${locale}/study/${code}.xml" lang="${code}">${getLanguage(code).nativeName}</a>`).join(" · ")}
        </details>
      </aside>
    </div>
  </section>`;
  return layout({ locale, pathname: `/${locale}/study/`, title: title + (ru ? " — английский и немецкий" : " — English and German") + " | Metkagram", description, body, bodyClass: "study-page" });
}

// Append new lessons to the syllabus. Stable GUIDs keep edits from looking like new issues.
export function lessonFeed(locale, lessons, code) {
  const url = `${SITE_URL}/${locale}/study/`;
  const title = `Metkagram · ${getLanguage(code).nativeName}`;
  const description = locale === "ru" ? "Новые занятия по текстам с разметкой" : "New lessons from annotated texts";
  const entries = lessons.filter(lesson => lesson.code === code).reverse();
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
<channel>
  <title>${escapeHtml(title)}</title>
  <link>${url}#${code}</link>
  <description>${description}</description>
  <language>${locale}</language>
  <atom:link href="${url}${code}.xml" rel="self" type="application/rss+xml"/>
  ${entries.map(({ id, title, line, note }) => `<item>
    <title>${escapeHtml(title[locale])}</title>
    <link>${url}#${id}</link>
    <guid isPermaLink="false">urn:metkagram:lesson:${locale}:${id}</guid>
    <description>${escapeHtml(line.original_text)} — ${escapeHtml(note[locale])}</description>
  </item>`).join("\n  ")}
</channel>
</rss>
`;
}
