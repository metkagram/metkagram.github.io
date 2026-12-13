const locale = document.documentElement.lang === "ru" ? "ru" : "en";
const copy = {
  en: { showing: "Showing", of: "of", patterns: "patterns", noMatch: "No texts found. Try a shorter phrase." },
  ru: { showing: "Показано", of: "из", patterns: "паттернов", noMatch: "Ничего не найдено. Попробуйте более короткую фразу." }
}[locale];

const reasoningSources = [
  "/data/reasoning-frames/clf-041-044.json",
  "/data/reasoning-frames/clf-045-048.json",
  "/data/reasoning-frames/clf-049-052.json",
  "/data/reasoning-frames/clf-053-056.json",
  "/data/reasoning-frames/clf-057-060.json",
  "/data/reasoning-frames/clf-061-068.json",
  "/data/reasoning-frames/clf-069-070.json"
];

function setupMenu() {
  const button = document.querySelector("[data-menu-toggle]");
  const nav = document.querySelector("#site-nav");
  if (!button || !nav) return;
  function setOpen(open) {
    button.setAttribute("aria-expanded", String(open));
    nav.dataset.open = String(open);
  }
  button.addEventListener("click", () => setOpen(nav.dataset.open !== "true"));
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || nav.dataset.open !== "true") return;
    setOpen(false);
    button.focus();
  });
  function closeOutside(event) {
    if (nav.dataset.open === "true" && !nav.contains(event.target) && !button.contains(event.target)) setOpen(false);
  }
  document.addEventListener("focusin", closeOutside);
  document.addEventListener("click", closeOutside);
  window.addEventListener("pageshow", () => setOpen(false));
}

function setupLocaleSuggestion() {
  const suggestion = document.querySelector("[data-locale-suggestion]");
  if (!suggestion || !navigator.language?.toLowerCase().startsWith("ru") || sessionStorage.getItem("metkagram:locale-dismissed")) return;
  suggestion.hidden = false;
  suggestion.querySelector("[data-dismiss-locale]")?.addEventListener("click", () => {
    sessionStorage.setItem("metkagram:locale-dismissed", "1");
    suggestion.hidden = true;
  });
}

function setupNativeLanguage() {
  const controls = [...document.querySelectorAll("[data-native-language-control]")];
  if (!controls.length) return;
  // Keep support-language preference local to the interface locale. A Russian
  // preference from /ru/ must never leak into an English page (or vice versa).
  const key = `metkagram:native-language:${locale}`;
  const labels = controls.map((control) => Object.fromEntries([...control.querySelectorAll("option")].map((option) => [option.value, option.textContent])));
  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Storage is optional. */ }
  const value = locale === "en"
    ? "en"
    : (["en", "ru", "other"].includes(saved) ? saved : "ru");
  const apply = (next) => {
    document.documentElement.dataset.nativeLanguage = next;
    document.querySelectorAll("[data-native-translation]").forEach((item) => { item.hidden = next !== "ru"; });
    document.querySelectorAll("[data-native-other-notice]").forEach((item) => { item.hidden = next !== "other"; });
    controls.forEach((control, index) => {
      control.querySelector("[data-native-language-select]").value = next;
      control.querySelector("[data-native-language-summary]").textContent = labels[index][next];
    });
    try { localStorage.setItem(key, next); } catch { /* Keep this page usable without storage. */ }
  };
  controls.forEach((control) => control.querySelector("[data-native-language-select]").addEventListener("change", (event) => apply(event.target.value)));
  apply(value);
}

function setupTagRules() {
  const triggers = [...document.querySelectorAll("[data-tag-trigger]")];
  if (!triggers.length) return;
  let expanded = null;
  let linked = [];
  const closeAll = () => {
    expanded?.setAttribute("aria-expanded", "false");
    expanded = null;
    linked.forEach(part => part.classList.remove("is-linked-predicate"));
    linked = [];
  };
  const highlightPredicate = (trigger) => {
    if (!trigger.matches(".verb, .helper")) return;
    const line = trigger.closest(".annotated-line, .pattern-comparison-language p");
    const part = trigger.closest(".annotated-token")?.querySelector("[data-predicate-group]");
    if (!line || !part) return;
    linked = [...line.querySelectorAll("[data-predicate-group]")].filter(
      node => node.dataset.predicateGroup === part.dataset.predicateGroup
    );
    linked.forEach(node => node.classList.add("is-linked-predicate"));
  };
  triggers.forEach((trigger) => {
    const positionTooltip = () => {
      const tooltip = trigger.querySelector(".tag-tooltip");
      if (!tooltip) return;
      tooltip.removeAttribute("data-below");
      if (getComputedStyle(tooltip).position === "fixed") {
        tooltip.style.left = "";
        // Keep a tapped rule above the optional analytics prompt.
        const prompt = document.querySelector(".analytics-consent");
        tooltip.style.bottom = prompt ? `${innerHeight - prompt.getBoundingClientRect().top + 8}px` : "";
        return;
      }
      tooltip.style.bottom = "";
      tooltip.style.left = "0px";
      const rect = tooltip.getBoundingClientRect();
      const controls = document.querySelector(".reader-navigation") || document.querySelector(".site-header");
      if (rect.top < (controls?.getBoundingClientRect().bottom ?? 0) + 12) tooltip.setAttribute("data-below", "");
      const shift = Math.min(0, innerWidth - 16 - rect.right);
      tooltip.style.left = `${Math.max(shift, 16 - rect.left)}px`;
    };
    trigger.addEventListener("focus", positionTooltip);
    trigger.addEventListener("click", () => {
      const next = trigger.getAttribute("aria-expanded") !== "true";
      closeAll();
      if (next) {
        expanded = trigger;
        trigger.setAttribute("aria-expanded", "true");
        highlightPredicate(trigger);
        positionTooltip();
      }
    });
    trigger.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeAll();
        trigger.blur();
      }
    });
  });
  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-tag-trigger]")) closeAll();
  });
}

function setupReadingLayout() {
  const reader = document.querySelector(".reader-article");
  if (!reader) return;
  const text = reader.querySelector(".reader-text");
  const lines = [...text.querySelectorAll(".reader-sentence")];
  if (!lines.length) return;
  const navigation = reader.querySelector(".reader-navigation");
  const layouts = navigation.querySelectorAll("[data-layout]");
  const previous = navigation.querySelector("[data-previous-sentence]");
  const next = navigation.querySelector("[data-next-sentence]");
  const number = navigation.querySelector("[data-current-number]");
  const bySentence = () => reader.dataset.readingLayout === "sentences";
  const layoutKey = "metkagram:reading-layout";
  function setLayout(value) {
    reader.dataset.readingLayout = value;
    layouts.forEach(item => item.setAttribute("aria-pressed", String(item.dataset.layout === value)));
  }
  try {
    if (sessionStorage.getItem(layoutKey) === "article") setLayout("article");
  } catch { /* Keep the default when storage is disabled. */ }
  let current = -1;
  function select(index) {
    if (!lines[index] || index === current) return;
    lines[current]?.removeAttribute("aria-current");
    current = index;
    if (bySentence()) lines[current].setAttribute("aria-current", "step");
    number.textContent = String(current + 1);
    previous.disabled = current === 0;
    next.disabled = current === lines.length - 1;
  }
  const selectTarget = () => select(Math.max(0, lines.findIndex(line => '#' + line.id === location.hash)));
  navigation.hidden = false;
  selectTarget();
  window.addEventListener("hashchange", selectTarget);

  // Let a reader scroll freely. Only move the marker once the current
  // sentence has passed behind the toolbar or left the bottom of the page.
  function followPage() {
    if (!bySentence()) return;
    const top = navigation.getBoundingClientRect().bottom;
    const rect = lines[current].getBoundingClientRect();
    if (rect.bottom <= top) {
      const first = lines.findIndex(line => line.getBoundingClientRect().bottom > top + 8);
      select(first < 0 ? lines.length - 1 : first);
    } else if (rect.top >= innerHeight) {
      select(lines.findLastIndex(line => line.getBoundingClientRect().top < innerHeight - 8));
    }
  }
  window.addEventListener("scroll", followPage, { passive: true });
  function step(delta) {
    if (!lines[current + delta]) return;
    select(current + delta);
    const line = lines[current];
    const rect = line.getBoundingClientRect();
    const bottom = document.querySelector(".analytics-consent")?.getBoundingClientRect().top ?? innerHeight;
    if (rect.top < navigation.getBoundingClientRect().bottom || rect.bottom > bottom - 12) {
      line.scrollIntoView({ block: "center", behavior: "instant" });
    }
  }
  previous.addEventListener("click", () => step(-1));
  next.addEventListener("click", () => step(1));
  document.addEventListener("keydown", event => {
    if (!bySentence() || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.target !== document.body && !navigation.contains(event.target)) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    if (text.getBoundingClientRect().bottom <= 0 || text.getBoundingClientRect().top >= innerHeight) return;
    event.preventDefault();
    step(event.key === "ArrowRight" ? 1 : -1);
  });
  function pickLine(event) {
    const line = event.target.closest(".reader-sentence");
    if (line && (event.type === "focusin" || window.getSelection()?.isCollapsed)) select(lines.indexOf(line));
  }
  text.addEventListener("click", pickLine);
  text.addEventListener("focusin", pickLine);
  layouts.forEach(button => button.addEventListener("click", () => {
    if (button.dataset.layout === reader.dataset.readingLayout) return;
    const line = lines[current];
    const before = line.getBoundingClientRect().top;
    setLayout(button.dataset.layout);
    try { sessionStorage.setItem(layoutKey, button.dataset.layout); } catch { /* Optional preference. */ }
    if (bySentence()) line.setAttribute("aria-current", "step");
    else line.removeAttribute("aria-current");
    if (navigation.getBoundingClientRect().top <= 0) {
      window.scrollBy({ top: line.getBoundingClientRect().top - before, behavior: "instant" });
    }
  }));
}

function setupReviewCards() {
  const toggles = [...document.querySelectorAll("[data-review-toggle]")];
  if (!toggles.length) return;
  const storagePrefix = `metkagram:sentence-review:v1:${window.location.pathname}:`;
  const readStored = (key) => {
    try { return window.localStorage.getItem(key) === "1"; } catch { return false; }
  };
  const writeStored = (key, reviewed) => {
    try { window.localStorage.setItem(key, reviewed ? "1" : "0"); } catch { /* Local progress stays optional. */ }
  };
  const apply = (button, reviewed) => {
    const card = button.closest("[data-review-card]");
    card?.classList.toggle("is-reviewed", reviewed);
    button.setAttribute("aria-pressed", String(reviewed));
    button.setAttribute("aria-label", reviewed ? button.dataset.reviewOn : button.dataset.reviewOff);
    button.textContent = reviewed ? button.dataset.reviewOn : button.dataset.reviewOff;
  };
  toggles.forEach((button) => {
    const key = `${storagePrefix}${button.dataset.reviewId}`;
    apply(button, readStored(key));
    button.addEventListener("click", () => {
      const reviewed = button.getAttribute("aria-pressed") !== "true";
      apply(button, reviewed);
      writeStored(key, reviewed);
    });
  });
}

function setupCollectionSearch() {
  const input = document.querySelector("[data-collection-search]");
  const list = document.querySelector("[data-collection-list]");
  if (!input || !list) return;
  const shelves = document.querySelector(".reading-shelves");
  const clear = document.querySelector("[data-clear-search]");
  const count = document.querySelector("[data-collection-count]");
  const normalize = value => value.normalize("NFC").toLowerCase().replaceAll("’", "'");
  const items = [...list.querySelectorAll("[data-sentences]")].map(link => {
    const sentences = JSON.parse(link.dataset.sentences);
    const title = link.querySelector("strong");
    return {
      link, href: link.getAttribute("href"), title, name: title.textContent, sentences,
      preview: link.querySelector(".reading-preview"), lines: sentences.map(normalize)
    };
  });
  function highlight(element, text, query) {
    const start = query ? normalize(text).indexOf(query) : -1;
    if (start === -1) {
      element.textContent = text;
      return;
    }
    const mark = document.createElement("mark");
    mark.textContent = text.slice(start, start + query.length);
    element.replaceChildren(text.slice(0, start), mark, text.slice(start + query.length));
  }
  function apply() {
    const query = normalize(input.value.trim().replace(/\s+/g, " "));
    clear.hidden = !input.value;
    if (shelves) {
      shelves.hidden = Boolean(query);
      list.hidden = !query;
    }
    let visible = 0;
    for (const item of items) {
      const titleMatch = normalize(item.name).includes(query);
      const index = titleMatch ? -1 : item.lines.findIndex(line => line.includes(query));
      item.link.hidden = !titleMatch && index === -1;
      if (item.link.hidden) continue;
      visible++;
      item.link.href = index < 0 ? item.href : item.href + "#sentence-" + (index + 1);
      highlight(item.title, item.name, query);
      highlight(item.preview, item.sentences[Math.max(index, 0)], query);
    }
    count.textContent = !query ? "" : visible ? `${copy.showing} ${visible} ${copy.of} ${items.length}` : copy.noMatch;
  }
  input.closest(".reading-search").hidden = false;
  input.addEventListener("input", apply);
  // Remember a search only when opening a result. Never put it in shared URLs.
  list.addEventListener("click", event => {
    if (event.target.closest("a")) history.replaceState({ ...history.state, readingQuery: input.value }, "");
  });
  clear.addEventListener("click", () => {
    input.value = "";
    apply();
    input.focus();
  });
  if (history.state?.readingQuery) {
    input.value = history.state.readingQuery;
    history.replaceState({ ...history.state, readingQuery: "" }, "");
    apply();
  }
}

function patternIdFromHref(href = "") {
  const parts = href.split("/").filter(Boolean);
  return (parts.at(-1) || "").toUpperCase();
}

async function loadReasoningFrames() {
  const responses = await Promise.all(reasoningSources.map(async (url) => {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Unable to load ${url}`);
    return response.json();
  }));
  return new Map(responses.flat().map((frame) => [frame.id.toUpperCase(), frame]));
}

function setupPatternFilters(reasoningFrames = new Map()) {
  const list = document.querySelector("[data-pattern-list]");
  if (!list) return;
  const buttons = [...document.querySelectorAll("[data-language-filter]")];
  const category = document.querySelector("[data-category-filter]");
  const search = document.querySelector("[data-pattern-search]");
  const items = [...list.querySelectorAll("a[data-language]")];
  const empty = list.querySelector("[data-empty-state]");
  const count = document.querySelector("[data-pattern-count]");

  for (const item of items) {
    const frame = reasoningFrames.get(item.dataset.patternId || patternIdFromHref(item.getAttribute("href")));
    const move = frame?.reasoning?.move || "";
    item.dataset.reasoning = move;
    if (frame) {
      const reasoningSearch = [frame.logic, frame.reasoning?.move, frame.reasoning?.what_it_does_en, frame.reasoning?.what_it_does_ru].filter(Boolean).join(" ");
      item.dataset.searchText = `${item.dataset.searchText || ""} ${reasoningSearch}`.toLocaleLowerCase(locale);
    }
  }

  const moves = [...new Set(items.map((item) => item.dataset.reasoning).filter(Boolean))].sort();
  let reasoning;
  if (moves.length) {
    const tools = document.querySelector(".practice-tools");
    const searchLabel = search?.closest("label");
    const label = document.createElement("label");
    label.textContent = locale === "ru" ? "Логический ход" : "Reasoning move";
    reasoning = document.createElement("select");
    reasoning.dataset.reasoningFilter = "";
    const all = document.createElement("option");
    all.value = "";
    all.textContent = locale === "ru" ? "Все логические ходы" : "All reasoning moves";
    reasoning.append(all);
    for (const move of moves) {
      const option = document.createElement("option");
      option.value = move;
      option.textContent = move;
      reasoning.append(option);
    }
    label.append(reasoning);
    if (searchLabel) searchLabel.before(label);
    else tools?.append(label);
  }

  const apply = () => {
    const active = buttons.filter((button) => button.getAttribute("aria-pressed") === "true").map((button) => button.dataset.languageFilter);
    const query = search?.value.trim().toLocaleLowerCase(locale) || "";
    let visible = 0;
    for (const item of items) {
      const languages = item.dataset.language.split(" ");
      const matchesLanguage = active.some((language) => languages.includes(language));
      const matchesCategory = !category?.value || item.dataset.category === category.value;
      const matchesReasoning = !reasoning?.value || item.dataset.reasoning === reasoning.value;
      const matchesQuery = !query || item.dataset.searchText.includes(query);
      const match = matchesLanguage && matchesCategory && matchesReasoning && matchesQuery;
      item.hidden = !match;
      if (match) visible += 1;
    }
    if (empty) empty.hidden = visible > 0;
    if (count) count.textContent = `${copy.showing} ${visible} ${copy.patterns}`;
  };
  buttons.forEach((button) => button.addEventListener("click", () => {
    const next = button.getAttribute("aria-pressed") !== "true";
    if (!next && buttons.filter((item) => item.getAttribute("aria-pressed") === "true").length === 1) return;
    button.setAttribute("aria-pressed", String(next));
    apply();
  }));
  empty?.querySelector("[data-reset-patterns]")?.addEventListener("click", () => {
    buttons.forEach((button) => button.setAttribute("aria-pressed", "true"));
    if (category) category.value = "";
    if (reasoning) reasoning.value = "";
    if (search) search.value = "";
    apply();
    search?.focus();
  });
  category?.addEventListener("change", apply);
  reasoning?.addEventListener("change", apply);
  search?.addEventListener("input", apply);
}

function findReasoningFrame(reasoningFrames) {
  const id = patternIdFromHref(window.location.pathname);
  const direct = reasoningFrames.get(id);
  if (direct) return direct;
  const formulas = [...document.querySelectorAll(".pattern-formulas code")].map((item) => item.textContent.trim().toLocaleLowerCase());
  return [...reasoningFrames.values()].find((frame) => frame.langs?.some((lang) => formulas.includes(lang.formula.trim().toLocaleLowerCase())));
}

function appendReasoningField(container, labelText, value) {
  if (!value) return;
  const block = document.createElement("div");
  const label = document.createElement("span");
  label.className = "language-code";
  label.textContent = labelText;
  const text = document.createElement("p");
  text.textContent = value;
  block.append(label, text);
  container.append(block);
}

function setupReasoningNotes(reasoningFrames) {
  const page = document.querySelector(".pattern-page");
  const comparison = page?.querySelector(".pattern-comparison");
  if (!page || !comparison) return;
  const frame = findReasoningFrame(reasoningFrames);
  if (!frame?.reasoning) return;

  const r = frame.reasoning;
  const section = document.createElement("section");
  section.className = "pattern-reference-card reasoning-reference";
  const header = document.createElement("header");
  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow";
  eyebrow.textContent = `${locale === "ru" ? "Логический ход" : "Reasoning move"} · ${r.move}`;
  header.append(eyebrow);
  section.append(header);

  const firstRow = document.createElement("div");
  firstRow.className = "pattern-formulas";
  appendReasoningField(firstRow, locale === "ru" ? "Что делает" : "What it does", locale === "ru" ? r.what_it_does_ru : r.what_it_does_en);
  appendReasoningField(firstRow, locale === "ru" ? "Когда использовать" : "When to use", locale === "ru" ? r.when_to_use_ru : r.when_to_use_en);
  section.append(firstRow);

  const secondRow = document.createElement("div");
  secondRow.className = "pattern-formulas";
  if (locale === "en") appendReasoningField(secondRow, "Contrast", r.contrast_en);
  appendReasoningField(secondRow, locale === "ru" ? "Частая ошибка" : "Common mistake", locale === "ru" ? r.common_mistake_ru : r.common_mistake_en);
  if (secondRow.children.length) section.append(secondRow);
  comparison.before(section);
}

async function copyShareUrl(url) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(url);
    return;
  }
  const field = document.createElement("textarea");
  field.value = url;
  field.setAttribute("readonly", "");
  field.style.position = "fixed";
  field.style.opacity = "0";
  document.body.append(field);
  field.select();
  const copied = document.execCommand("copy");
  field.remove();
  if (!copied) throw new Error("copy unavailable");
}

function setupShareBars() {
  document.querySelectorAll("[data-share-bar]").forEach((bar) => {
    const url = bar.dataset.shareUrl;
    const title = bar.dataset.shareTitle;
    const feedback = bar.querySelector("[data-share-feedback]");
    const native = bar.querySelector("[data-native-share]");
    if (navigator.share && native) {
      native.hidden = false;
      native.addEventListener("click", async () => {
        try { await navigator.share({ title, url }); } catch (error) { if (error.name !== "AbortError") feedback.textContent = url; }
      });
    }
    bar.querySelector("[data-copy-link]")?.addEventListener("click", async () => {
      try {
        await copyShareUrl(url);
        feedback.textContent = bar.dataset.shareCopied;
      } catch {
        feedback.textContent = url;
      }
    });
    bar.querySelector("[data-print-page]")?.addEventListener("click", () => window.print());
  });
}

function setupHomeMotion() {
  const home = document.querySelector(".home-hero");
  if (!home || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const root = document.documentElement;
  root.classList.add("motion-enabled");
  const revealTargets = [
    ...document.querySelectorAll(".mode-doors, .home-method, .study-language, .home-connect, .home-faq, .site-footer")
  ];
  const observer = new IntersectionObserver((entries, instance) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-revealed");
      instance.unobserve(entry.target);
    });
  }, { threshold: 0.14 });
  revealTargets.forEach((target) => observer.observe(target));

  const header = document.querySelector(".site-header");
  let scheduled = false;
  const updateHeader = () => {
    scheduled = false;
    header?.classList.toggle("is-scrolled", window.scrollY > 16);
  };
  window.addEventListener("scroll", () => {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(updateHeader);
  }, { passive: true });
  updateHeader();
}

setupMenu();
setupLocaleSuggestion();
setupNativeLanguage();
setupReadingLayout();
setupTagRules();
setupReviewCards();
setupCollectionSearch();
setupShareBars();
setupHomeMotion();

if (document.querySelector("[data-pattern-list], .pattern-page")) {
  loadReasoningFrames()
    .then((reasoningFrames) => {
      setupPatternFilters(reasoningFrames);
      setupReasoningNotes(reasoningFrames);
    })
    .catch(() => setupPatternFilters());
} else {
  setupPatternFilters();
}
