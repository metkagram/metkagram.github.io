import { prefix, readBookmarks, bookmarkKey } from "./study-bookmarks.js";
import { readBackup, parseReview } from "./study-core.js";

export function setupTransfer(root, ru, lessons, lines, languages, refresh) {
  const status = root.querySelector("[data-transfer-status]");
  const file = root.querySelector("[data-backup]");
  root.querySelector("[data-export]").addEventListener("click", () => {
    try {
      const saved = [...readBookmarks()].filter(id => lines.has(id));
      const reviews = {};
      for (const id of [...lessons.keys(), ...saved]) {
        const review = parseReview(localStorage.getItem(prefix + id));
        if (review) reviews[id] = review;
      }
      const goals = Object.fromEntries(languages.map(lang => [lang, Number(localStorage.getItem(prefix + "goal:" + lang)) || 3]));
      const json = JSON.stringify({ format: "metkagram-study-1", saved, goals, reviews });
      const link = document.createElement("a");
      link.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      link.download = "metkagram-study.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    } catch { status.textContent = ru ? "Не удалось прочитать прогресс." : "Cannot read progress."; }
  });
  root.querySelector("[data-import]").addEventListener("click", () => file.click());
  file.addEventListener("change", async () => {
    const source = file.files[0];
    if (!source) return;
    file.value = "";
    try {
      if (source.size > 1024 * 1024) throw new Error("File too large");
      const data = readBackup(await source.text(), lessons, lines, languages);
      const saved = new Set([...readBookmarks(), ...data.saved]);
      localStorage.setItem(bookmarkKey, JSON.stringify([...saved]));
      for (const [lang, goal] of Object.entries(data.goals)) localStorage.setItem(prefix + "goal:" + lang, goal);
      for (const [id, review] of data.reviews) {
        const previous = parseReview(localStorage.getItem(prefix + id));
        if (!previous || Date.parse(previous.reviewedAt) < Date.parse(review.reviewedAt)) {
          localStorage.setItem(prefix + id, JSON.stringify(review));
        }
      }
      refresh();
      status.textContent = ru ? "Прогресс загружен." : "Progress imported.";
    } catch {
      status.textContent = ru ? "Ошибка загрузки. Проверьте файл и доступ к хранилищу." : "Import failed. Check the file and browser storage.";
    }
  });
}
