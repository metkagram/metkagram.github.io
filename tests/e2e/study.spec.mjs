import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("portfolio_analytics_consent", "no"));
});

test("read, produce, compare, and retrieve a different situation when due", async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-13T10:00:00Z"));
  await page.goto("/ru/");
  await page.locator("main .study-entry").click();
  const active = page.locator("[data-lesson]:visible");
  await expect(page.locator(".study-tools")).toBeVisible();
  await expect(active).toHaveCount(1);
  await expect(active).toHaveId("try-a-change");
  const tag = active.locator("[data-tag-trigger]").first();
  await tag.click();
  await expect(tag.getByRole("tooltip")).toBeInViewport();
  await tag.press("Escape");
  await active.locator("[data-try]").click();
  await expect(active.locator(".study-prompt:visible")).toContainText("будильник");
  await expect(active.locator("[data-reading]")).toBeHidden();
  await expect(active.locator("[data-example]")).toBeHidden();
  await active.getByRole("textbox").fill("My private response");
  await active.locator("[data-compare]").click();
  await expect(active.locator("[data-example] p:visible")).toContainText("Have you tried leaving");
  await expect(active.getByRole("textbox")).toHaveValue("My private response");
  await active.locator('[data-rating="needs-work"]').click();
  await expect(page.locator("[data-summary]")).toContainText("Пройдено 1 из");
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("My private response");
  await page.locator("[data-next]").click();
  await expect(active).toHaveId("first-step");
  await page.goto("/en/study/");
  await expect(active).toHaveId("first-step");
  await page.clock.setFixedTime(new Date("2026-12-14T10:01:00Z"));
  await page.goto("/en/study/");
  await expect(active).toHaveId("try-a-change");
  await expect(active.locator("[data-reading]")).toBeHidden();
  await expect(active.locator(".study-prompt:visible")).toContainText("colleague");
  await active.locator("[data-compare]").click();
  await expect(active.locator("[data-example] p:visible")).toContainText("keyword");
  await active.locator('[data-rating="got-it"]').click();
  await expect(page.locator("[data-summary]")).toContainText("0 due");
});

test("the reader and lesson share a source, study language stays independent of UI", async ({ page }) => {
  await page.goto("/en/explore/");
  await page.locator('a[href="/en/study/#de"]').click();
  const active = page.locator("[data-lesson]:visible");
  await expect(page.locator(".study-tools")).toBeVisible();
  await expect(active).toHaveCount(1);
  await expect(active).toHaveId("take-care");
  await active.locator(".study-source").click();
  await expect(page.locator(".reader-sentence:target")).toContainText("Catering");
  await page.locator(".reader-article .study-entry").click();
  await expect(active).toHaveId("take-care");
  await page.getByRole("link", { name: "RU", exact: true }).click();
  await expect(page.locator('button[aria-pressed=true][data-language-choice]')).toHaveText("Deutsch");
  for (const language of ["English", "Deutsch"]) {
    await page.getByRole("button", { name: language, exact: true }).click();
    for (const row of await page.locator("[data-select]:visible").all()) {
      await row.click();
      await expect(active).toHaveId(await row.getAttribute("data-select"));
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});

test("unavailable storage leaves practice usable with a clear warning", async ({ page }) => {
  await page.addInitScript(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("metkagram:study:")) throw new Error("Storage disabled");
      original.call(this, key, value);
    };
  });
  await page.goto("/ru/study/");
  await expect(page.locator("[data-storage]")).toContainText("Хранилище недоступно");
  await page.locator("[data-try]:visible").click();
  await page.locator("[data-compare]:visible").click();
  await page.locator('[data-rating="got-it"]:visible').click();
  await expect(page.locator("[data-summary]")).toContainText("Пройдено 1 из");
});

test("reader bookmarks become recall tasks and transfer to a clean profile", async ({ page, browser, baseURL }) => {
  await page.goto("/ru/explore/english/library/rE5woks1IXa2kVWvT6SP/#sentence-4");
  const save = page.locator("#sentence-4 [data-bookmark]");
  await save.click();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(save).toHaveAttribute("aria-pressed", "true");
  await page.locator(".reading-saved a").click();
  await expect(page.locator("[data-phrase] .study-prompt")).toContainText("____");
  await expect(page.locator("[data-solution]")).toBeHidden();
  await page.locator("[data-goal]").selectOption("1");
  await page.locator("[data-phrase] input").fill("found");
  await page.locator("[data-reveal]").click();
  await expect(page.locator(".study-answer")).toContainText("candy store");
  await page.locator('[data-phrase] [data-rating="got-it"]').click();
  await expect(page.locator("[data-today]")).toContainText("1 / 1 ✓");
  await expect(page.locator("[data-finish] h2")).toContainText("Цель");
  await page.getByText("Перенести прогресс", { exact:true }).click();
  const pending = page.waitForEvent("download");
  await page.locator("[data-export]").click();
  const file = await (await pending).path();
  const second = await browser.newPage({ baseURL });
  await second.addInitScript(() => localStorage.setItem("portfolio_analytics_consent","no"));
  await second.goto("/en/study/");
  await second.getByText("Transfer progress", {exact:true}).click();
  await second.locator("[data-backup]").setInputFiles(file);
  await expect(second.locator("[data-transfer-status]")).toHaveText("Progress imported.");
  await expect(second.locator("[data-goal]")).toHaveValue("1");
  await expect(second.locator("[data-today]")).toContainText("1 / 1 ✓");
  await second.locator("[data-open-saved]").click();
  await expect(second.locator("[data-saved-rows] a")).toHaveAttribute("href", "/en/explore/english/library/rE5woks1IXa2kVWvT6SP/#sentence-4");
  await second.getByRole("button", { name:"Remove", exact:true }).click();
  await expect(second.locator("[data-saved-rows] a")).toHaveCount(0);
  await second.close();
});

test("goal, saved lesson and recall step survive leaving the study area", async ({ page }) => {
  await page.goto("/ru/study/#decision");
  const lesson = page.locator("#decision");
  await lesson.locator("[data-bookmark]").click();
  await page.locator("[data-goal]").selectOption("5");
  await lesson.locator("[data-try]").click();
  await page.goto("/ru/");
  await page.locator(".my-study").click();
  await expect(lesson.locator("[data-compare]")).toBeVisible();
  await expect(page.locator("[data-goal]")).toHaveValue("5");
  await expect(page.locator("[data-open-saved]")).toContainText("1");
  await page.locator("[data-language-choice=en]").click();
  await expect(page.locator("[data-goal]")).toHaveValue("3");
  await expect(page.locator("[data-open-saved]")).toContainText("0");
});

test("a slow connection hides the full answer list until one task is ready", async ({ page }) => {
  let release;
  const ready = new Promise(resolve => { release = resolve; });
  await page.route("**/assets/study.js", async route => {
    await ready;
    await route.continue();
  });
  await page.goto("/en/study/", { waitUntil: "commit" });
  try {
    await expect(page.locator(".study-loading")).toBeVisible();
    await expect(page.locator("[data-lesson]:visible")).toHaveCount(0);
  } finally {
    release();
  }
  await expect(page.locator(".study-tools")).toBeVisible();
  await expect(page.locator("[data-lesson]:visible")).toHaveCount(1);
  const tag = page.locator("[data-lesson]:visible [data-tag-trigger]").first();
  await tag.click();
  await expect(tag.getByRole("tooltip")).toBeInViewport();
});

test("the library of lessons is still readable without JavaScript", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  await page.goto("/en/study/");
  await expect(page.locator(".study-loading")).toBeHidden();
  await expect(page.locator("#take-care")).toBeVisible();
  await expect(page.locator("#take-care .study-source")).toHaveAttribute("href", /german\/dialogues\/.+\/#sentence-5/);
  await page.close();
});
