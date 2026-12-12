import { expect, test } from "@playwright/test";
import { expectedPatternCount } from "../helpers/curriculum-contract.mjs";
import { loadContent } from "../../src/content.mjs";

test("English and Russian interfaces stay separate and locale switch preserves context", async ({ page }) => {
  await page.goto("/en/explore/german/dialogues/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Dialogues");
  await page.getByRole("link", { name: "RU", exact: true }).click();
  await expect(page).toHaveURL(/\/ru\/explore\/german\/dialogues\/$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Диалоги");
});

test("root remains a crawlable multilingual entity gateway", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { name: "Metkagram." })).toBeVisible();
  await expect(page.getByRole("link", { name: "Open in English" })).toHaveAttribute("href", "/en/");
  await expect(page.getByRole("link", { name: "Открыть на русском" })).toHaveAttribute("href", "/ru/");
  await expect(page.getByRole("link", { name: "Method" })).toHaveAttribute("href", "/en/method/");
  await expect(page.getByRole("link", { name: "Research" })).toHaveAttribute("href", "/en/research/");
  await expect(page.getByRole("link", { name: "Cite" })).toHaveAttribute("href", "/en/cite/");
  await expect(page.getByRole("link", { name: "Repository" })).toHaveAttribute("href", "https://github.com/metkagram/metkagram.github.io");
});

test("home keeps the interface switch and leads with the real-sentence learning flow", async ({ page }) => {
  await page.goto("/en/");
  const wordmark = page.locator(".site-header .wordmark");
  await expect(wordmark.locator("img")).toHaveAttribute("src", "/assets/logo/metkagram-logo-dark.svg");
  await expect(wordmark.locator(".wordmark-name")).toHaveText("Metkagram");
  await expect(page.getByRole("link", { name: "RU", exact: true })).toBeVisible();
  await expect(page.locator(".annotation-sheet")).toHaveCount(0);
  const readingEntry = page.locator('[data-product-entry="reading"]');
  await expect(readingEntry).toBeVisible();
  await expect(readingEntry).toContainText("Read annotated texts");
  await expect(readingEntry).toHaveAttribute("href", "/en/explore/");
  const libraryEntry = page.locator('#site-nav [data-product-entry="library"]');
  await expect(libraryEntry).toHaveText("Patterns");
  await expect(libraryEntry).toHaveAttribute("href", "/en/practice/");
  await expect(page.locator(".studio-board")).toHaveCount(0);
  await expect(page.locator(".studio-flow, .studio-pattern-sheet")).toHaveCount(0);
});

test("the homepage excerpt opens its published sentence and keeps the tag before the word", async ({ page }) => {
  await page.goto("/en/");
  const excerpt = page.locator(".home-reading-example");
  const tag = excerpt.locator("[data-tag-trigger]").first();
  await tag.click();
  await expect(tag).toHaveAttribute("aria-expanded", "true");
  await expect(tag.locator("+ .annotated-word")).toHaveText("I");
  await tag.press("Escape");
  await excerpt.getByRole("link").click();
  const sentence = page.locator(".reader-sentence:target");
  await expect(sentence).toContainText("the night before exams");
  const notes = page.getByRole("switch", { name: "Sentence notes" });
  await expect(sentence.locator("[data-review-toggle]")).toBeHidden();
  await notes.check();
  const read = sentence.getByRole("button", { name: "Mark as read" });
  await read.click();
  await page.reload();
  await notes.check();
  await expect(sentence.getByRole("button", { name: "Marked as read" })).toHaveAttribute("aria-pressed", "true");
});

test("readers can recover from an empty pattern search and filter by a reviewed move", async ({ page }) => {
  await page.goto("/en/practice/");
  const search = page.locator("[data-pattern-search]");
  const moves = page.locator("[data-reasoning-filter]");
  await expect(moves).toBeVisible();
  await moves.selectOption({ index: 1 });
  const items = page.locator("[data-pattern-list] > a:visible");
  expect(await items.count()).toBeGreaterThan(0);
  expect(await items.count()).toBeLessThan(expectedPatternCount);
  await search.fill("unfindable-phrase-for-this-test");
  await page.getByRole("button", { name: "Clear filters" }).click();
  await expect(search).toBeFocused();
  await expect(moves).toHaveValue("");
  await expect(items).toHaveCount(expectedPatternCount);
});

test("method page explains the learning loop and names its research sources", async ({ page }) => {
  await page.goto("/en/method/");
  await expect(page.locator(".site-header .wordmark img")).toHaveAttribute("src", "/assets/logo/metkagram-logo-light.svg");
  await expect(page.getByRole("heading", { name: "Sentence → Tag → Structure → Pattern → Variation → Recall" })).toBeVisible();
  await expect(page.getByText("Principles behind the method")).toBeVisible();
  await expect(page.getByRole("link", { name: /Karpicke \(2020\)/ })).toHaveAttribute("href", "https://pubmed.ncbi.nlm.nih.gov/33006925/");
  const inlineMarks = (line) => [...line.querySelectorAll("[data-tag-trigger]")].map((tag) => [
    tag.getAttribute("aria-label"), tag.nextElementSibling.textContent.trim()
  ]);
  const preview = page.locator(".method-sentence .annotated-line");
  const modalQuestion = await preview.nth(1).evaluate(inlineMarks);
  const perfectQuestion = await preview.nth(2).evaluate(inlineMarks);
  await page.getByRole("link", { name: "Read the full dialogue" }).click();
  const source = page.locator(".annotation-sheet .annotated-line");
  expect(await source.nth(1).evaluate(inlineMarks)).toEqual(modalQuestion);
  expect(await source.nth(4).evaluate(inlineMarks)).toEqual(perfectQuestion);
});

test("articles and study sets provide compact sharing and printing controls", async ({ page }) => {
  await page.goto("/en/method/");
  const share = page.locator("[data-share-bar]");
  await expect(share).toBeVisible();
  await expect(share.getByRole("link", { name: "Telegram" })).toHaveAttribute("href", /t\.me\/share\/url/);
  await expect(share.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", /linkedin\.com\/sharing\/share-offsite/);
  await expect(share.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", /wa\.me\/\?text=/);
  await expect(share.getByRole("link", { name: "X" })).toHaveAttribute("href", /x\.com\/intent\/post/);
  await expect(share.getByRole("button", { name: "Copy link" })).toBeVisible();
  await expect(share.getByRole("button", { name: "Print page" })).toBeVisible();
  await page.goto("/en/practice/sets/argumentation/");
  await expect(page.locator("[data-share-bar]").getByRole("button", { name: "Print page" })).toBeVisible();
});

test("mobile app history points learners to the current web workspace", async ({ page }) => {
  await page.goto("/en/apps/");
  await expect(page.getByRole("heading", { name: "The mobile app became a research stage." })).toBeVisible();
  await expect(page.locator("main").getByRole("link", { name: "Annotation Library", exact: true })).toHaveAttribute("href", "/en/explore/");
  await expect(page.getByRole("link", { name: "Pattern Practice" }).first()).toHaveAttribute("href", "/en/practice/");
  await expect(page.getByRole("link", { name: "Project history" })).toHaveAttribute("href", "/en/history/");
});

test("sentence frames keep a place across clicks, arrow keys and layout changes", async ({ page }) => {
  await page.goto("/en/explore/english/library/rE5woks1IXa2kVWvT6SP/");
  const current = page.locator('.reader-sentence[aria-current="step"]');
  const previous = page.getByRole("button", { name: "Previous sentence" });
  const next = page.getByRole("button", { name: "Next sentence" });
  await expect(current).toHaveId("sentence-1");
  await expect(previous).toBeDisabled();
  await next.click();
  await expect(current).toHaveId("sentence-2");
  await page.keyboard.press("ArrowLeft");
  await expect(current).toHaveId("sentence-1");
  await page.locator("#sentence-3 .annotated-line").click({ position: { x: 1, y: 1 } });
  await expect(current).toHaveId("sentence-3");
  await expect(page.locator(".reader-steps output")).toHaveText("3 / 11");
  for (let i = 4; i <= 11; i++) {
    await next.click();
    await expect(current).toHaveId(`sentence-${i}`);
    await expect(current).toBeInViewport();
  }
  await expect(next).toBeDisabled();
  await page.getByRole("button", { name: "Article", exact: true }).click();
  await expect(page.locator(".reader-steps")).toBeHidden();
  await expect(current).toHaveCount(0);
  await expect(page.locator("#sentence-11")).toBeInViewport();
  await page.getByRole("button", { name: "Sentences", exact: true }).click();
  await expect(current).toHaveId("sentence-11");
  await expect(current).toBeInViewport();
  await previous.click();
  await expect(current).toHaveId("sentence-10");
});

test("readings flow as prose and keep each tag before an intact word", async ({ page }) => {
  const id = "rE5woks1IXa2kVWvT6SP";
  const source = loadContent().collections.english.library.documents.find(doc => doc.id === id);
  await page.goto(`/en/explore/english/library/${id}/`);
  await page.getByRole("button", { name: "Article", exact: true }).click();
  await expect(page.locator("#sentence-1")).toHaveCSS("display", "inline");
  const paragraphs = page.locator(".reader-text > p");
  await expect(paragraphs).toHaveCount(5);
  const sentences = page.locator(".reader-sentence .annotated-line");
  const visibleText = await sentences.evaluateAll(lines => lines.map(line => {
    const copy = line.cloneNode(true);
    copy.querySelectorAll("button").forEach(tag => tag.remove());
    return copy.textContent.replaceAll("\u00a0", "");
  }));
  expect(visibleText).toEqual(source.annotations.map(a => a.original_text));
  const contraction = page.locator("#sentence-11 .annotated-token").first();
  await expect(contraction.locator("button")).toHaveCount(2);
  await expect(contraction.locator(".tag-focus")).toHaveText(["that", "’s"]);
  await expect(contraction.locator("button + button + .annotated-word")).toHaveText("that’s");
  await expect(page.locator(".reader-note:visible, .line-number, .annotation-row")).toHaveCount(0);
  await expect(page.locator(".reader-end a")).toHaveCount(2);
  await page.locator(".reader-extras > summary").click();
  await expect(page.locator("[data-share-bar]")).toBeVisible();
});

test("document reading mode can reveal explanations for the whole set", async ({ page }) => {
  await page.goto("/ru/explore/german/dialogues/hgq8uVS1vaEM9KsnC8zC/");
  const toggle = page.getByRole("switch", { name: "Разбор предложений" });
  const details = page.locator(".reader-note:visible");
  await expect(details).toHaveCount(0);
  await toggle.check();
  await expect(details).toHaveCount(11);
  await expect(details.nth(1).locator(".sentence-pattern-link a")).toHaveText("Müssen wir + Infinitiv?");
  await expect(details.first().locator("[data-native-translation]")).toBeVisible();
  await expect(details.first().locator("[data-english-translation]")).toBeHidden();
  await toggle.uncheck();
  await expect(details).toHaveCount(0);
});

test("grammar tags expose a readable rule on click and keyboard focus", async ({ page }) => {
  await page.goto("/en/explore/english/dialogues/iglIrNfAke7r4OZ0KxuB/");
  const tag = page.locator(".reader-sentence").first().locator("[data-tag-trigger]").first();
  await expect(tag).toHaveAttribute("aria-expanded", "false");
  const box = await tag.boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(24);
  expect(box.height).toBeGreaterThanOrEqual(24);
  await tag.focus();
  await expect(tag.locator("[role=tooltip]")).toContainText("The main actor or receiver in the sentence.");
  await tag.click();
  await expect(tag).toHaveAttribute("aria-expanded", "true");
  const rule = tag.locator("[role=tooltip]");
  await expect(rule).toContainText("Use it to find who or what the sentence is about.");
  await expect(rule).toBeInViewport({ ratio: 1 });
  const banner = page.locator(".analytics-consent");
  if (await banner.isVisible()) {
    const box = await rule.boundingBox();
    expect(box.y + box.height).toBeLessThanOrEqual((await banner.boundingBox()).y);
  }
  await tag.press("Escape");
  await expect(rule).toBeHidden();
});

test("pattern catalogue opens every pattern directly and filters all patterns", async ({ page }) => {
  await page.goto("/en/practice/");
  const rows = page.locator("[data-pattern-list] > a");
  expect(await rows.count()).toBe(expectedPatternCount);
  await expect(page.locator("[data-study-set-card]")).toHaveCount(0);
  await expect(page.locator(".study-dashboard")).toHaveCount(0);
  await page.locator('[data-category-filter]').selectOption("HED");
  const patterns = loadContent().advancedPatterns;
  await expect(page.locator("[data-pattern-list] > a:visible")).toHaveCount(patterns.filter(p => p.group_id === "HED").length);
  await page.locator('[data-pattern-list] > a:visible').first().click();
  await expect(page).toHaveURL(/\/en\/practice\/patterns\/[^/]+-c1hed001\/$/);
  await expect(page.locator(".pattern-comparison-list li")).toHaveCount(patterns.find(p => p.id === "C1HED001").langs[0].examples.length);
  await page.goto("/en/practice/");
  await page.locator('[data-language-filter="de"]').click();
  const visible = page.locator("[data-pattern-list] > a:visible");
  await expect(visible).not.toHaveCount(0);
  await expect(visible.first()).toHaveAttribute("data-language", /en/);
  await page.locator("[data-pattern-search]").fill("would");
  await expect(page.locator("[data-pattern-count]")).toHaveText(/Showing \d+ patterns/);
});

test("German annotated texts preserve gender and past-tense signals", async ({ page }) => {
  await page.goto("/en/explore/german/dialogues/hgq8uVS1vaEM9KsnC8zC/");
  await expect(page.locator(".gender-mark").first()).toBeVisible();
  await expect(page.locator("#sentence-9 .tense-past")).toHaveCount(0);
  await expect(page.locator(".reader-paragraph")).toHaveCount(7);
  await page.goto("/en/explore/german/library/1SrjlmsNThaGUDSi01Xp/");
  const sentence = page.locator("#sentence-10");
  await expect(sentence.locator(".tense-past")).toBeVisible();
  await expect(sentence.locator(".tense-past + .annotated-word")).toHaveText("war");
  await expect(sentence.getByRole("button", { name: "Hf", exact: true })).toBeVisible();
});

test("mobile navigation opens and keyboard focus is visible", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "mobile", "mobile-only assertion");
  await page.goto("/ru/");
  const menu = page.locator("[data-menu-toggle]");
  await expect(menu).toBeVisible();
  await menu.click();
  await expect(page.locator("#site-nav")).toHaveAttribute("data-open", "true");
  await page.keyboard.press("Tab");
  await expect(page.locator(":focus")).toBeVisible();
});
