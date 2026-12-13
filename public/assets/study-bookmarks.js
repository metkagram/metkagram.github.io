export const prefix = "metkagram:study:v1:";
export const bookmarkKey = prefix + "bookmarks";

export function readBookmarks() {
  const value = JSON.parse(localStorage.getItem(bookmarkKey) || "[]");
  return new Set(Array.isArray(value) ? value.filter(id => typeof id === "string") : []);
}

export function toggleBookmark(id) {
  const saved = readBookmarks();
  if (!saved.delete(id)) saved.add(id);
  localStorage.setItem(bookmarkKey, JSON.stringify([...saved]));
  return saved;
}

export function paintBookmark(button, saved, ru) {
  button.hidden = false;
  const label = saved ? (ru ? "Убрать из сохранённых" : "Remove from saved phrases")
    : (ru ? "Сохранить фразу" : "Save phrase");
  button.setAttribute("aria-pressed", String(saved));
  button.title = label;
  button.setAttribute("aria-label", label);
  const text = button.querySelector("span");
  if (text) text.textContent = saved ? (ru ? "Сохранено" : "Saved") : label;
}

const reader = document.querySelector(".reader-article");
if (reader) {
  const ru = document.documentElement.lang === "ru";
  const buttons = reader.querySelectorAll("[data-bookmark]");
  const feedback = reader.querySelector("[data-save-feedback]");
  function refresh() {
    let saved;
    try { saved = readBookmarks(); } catch { saved = new Set(); }
    buttons.forEach(button => paintBookmark(button, saved.has(button.dataset.bookmark), ru));
  }
  buttons.forEach(button => button.addEventListener("click", () => {
    try {
      const saved = toggleBookmark(button.dataset.bookmark).has(button.dataset.bookmark);
      paintBookmark(button, saved, ru);
      feedback.textContent = saved ? (ru ? "Фраза добавлена в план" : "Phrase added to your plan")
        : (ru ? "Фраза убрана из плана" : "Phrase removed from your plan");
    } catch {
      feedback.textContent = ru ? "Не удалось сохранить. Проверьте настройки браузера." : "Could not save. Check browser storage.";
    }
  }));
  refresh();
  window.addEventListener("pageshow", refresh);
  window.addEventListener("storage", event => { if (!event.key || event.key === bookmarkKey) refresh(); });
}
