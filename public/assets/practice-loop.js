const STORAGE_KEY = 'metkagram:practice:v1';
const locale = document.documentElement.lang === 'ru' ? 'ru' : 'en';
const copy = locale === 'ru' ? {
  eyebrow: 'Активная практика',
  dueNow: 'Пора повторить сейчас.',
  dueOn: (date) => `Следующее повторение: ${date}.`,
  queueTitle: 'Локальная очередь повторений',
  due: 'к повторению',
  upcoming: 'запланировано',
  review: 'Повторить',
  localNote: 'Прогресс хранится только в этом браузере.'
} : {
  eyebrow: 'Active practice',
  dueNow: 'This pattern is due for review now.',
  dueOn: (date) => `Next review: ${date}.`,
  queueTitle: 'Local review queue',
  due: 'due now',
  upcoming: 'scheduled',
  review: 'Review',
  localNote: 'Progress stays only in this browser.'
};

function readState() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? { version: 1, items: parsed.items || {} } : { version: 1, items: {} };
  } catch {
    return { version: 1, items: {} };
  }
}

function formatDate(value) {
  try {
    return new Intl.DateTimeFormat(locale === 'ru' ? 'ru-RU' : 'en-GB', { day: 'numeric', month: 'short' }).format(new Date(value));
  } catch {
    return value;
  }
}

function escapeHtml(value = '') {
  return String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');
}

function setupPracticeQueue() {
  const intro = document.querySelector('.practice-intro');
  const list = document.querySelector('[data-pattern-list]');
  if (!intro || !list) return;

  const render = () => {
    document.querySelector('[data-practice-review-queue]')?.remove();
    const state = readState();
    const entries = Object.values(state.items || {}).filter((item) => item?.patternId && item?.language && item?.dueAt);
    if (!entries.length) return;
    const now = Date.now();
    const due = entries.filter((item) => new Date(item.dueAt).getTime() <= now).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
    const upcoming = entries.filter((item) => new Date(item.dueAt).getTime() > now).sort((a, b) => new Date(a.dueAt) - new Date(b.dueAt));
    const patternLinks = new Map([...list.querySelectorAll('[data-pattern-id]')].map((link) => [link.dataset.patternId.toUpperCase(), link.getAttribute('href')]));
    const queue = document.createElement('section');
    queue.className = 'practice-review-queue section-pad ruled';
    queue.dataset.practiceReviewQueue = '';
    const visible = (due.length ? due : upcoming).slice(0, 6);
    queue.innerHTML = `<div><p class="eyebrow">${copy.eyebrow}</p><h2>${copy.queueTitle}</h2><div class="practice-review-summary"><span><strong>${due.length}</strong> ${copy.due}</span><span><strong>${upcoming.length}</strong> ${copy.upcoming}</span><span>${copy.localNote}</span></div></div><div class="practice-review-list">${visible.map((item) => `<a href="${escapeHtml(patternLinks.get(item.patternId.toUpperCase()) || item.patternPath || `/${locale}/practice/`)}"><span><strong>${escapeHtml(item.patternId)}</strong> · ${item.language.toUpperCase()}<br><small>${new Date(item.dueAt).getTime() <= now ? copy.dueNow : copy.dueOn(formatDate(item.dueAt))}</small></span><span>${copy.review} →</span></a>`).join('')}</div>`;
    intro.after(queue);
  };

  render();
  window.addEventListener('metkagram:practice-updated', render);
}

setupPracticeQueue();
