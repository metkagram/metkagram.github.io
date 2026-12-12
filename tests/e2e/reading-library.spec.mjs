import { expect, test } from "@playwright/test";
import { loadContent } from "../../src/content.mjs";

test("library search opens the matching sentence and Back restores the results", async ({ page }) => {
  await page.goto("/en/explore/");
  const search = page.getByRole("searchbox", { name: "Search by title or phrase" });
  const results = page.locator("[data-collection-list] a:visible");
  await expect(page.getByRole("article")).toHaveCount(2);
  const position = await search.boundingBox();
  await search.fill("CANDY  store");
  await expect(results).toHaveCount(1);
  expect((await search.boundingBox()).x).toBe(position.x);
  await expect(results.locator("mark")).toHaveText("candy store");
  await expect(results).toHaveAttribute("href", /rE5woks1IXa2kVWvT6SP\/#sentence-4$/);
  await results.click();
  const target = page.locator(".reader-sentence:target");
  await expect(target).toBeInViewport({ ratio: 1 });
  await expect(target).toHaveAttribute("aria-current", "step");
  await expect(page.locator(".reader-steps output")).toHaveText("4 / 11");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  await page.goBack();
  await expect(search).toHaveValue("CANDY  store");
  await expect(results).toHaveCount(1);
  await search.fill("no such sentence xyz");
  await expect(page.getByRole("status")).toContainText("No texts found");
  await page.getByRole("button", { name: "Clear" }).click();
  await expect(search).toBeFocused();
  await expect(page.getByRole("article")).toHaveCount(2);
  await expect(results).toHaveCount(0);
});

test("both languages use the published opening lines and preserve umlauts in searches", async ({ page }) => {
  const library = loadContent().collections;
  for (const language of ["english", "german"]) {
    await page.goto("/en/explore/");
    await page.getByRole("main").getByRole("link", { name: language === "english" ? "English" : "German", exact: true }).click();
    await expect(page).toHaveURL(new RegExp("/en/explore/" + language + "/$"));
    const entries = page.locator("[data-collection-list] > a");
    const expected = Object.values(library[language]).flatMap(group => group.documents.map(doc => doc.annotations[0].original_text));
    expect((await entries.locator(".reading-preview").allTextContents()).sort()).toEqual(expected.sort());
  }
  await page.getByRole("searchbox").fill("Pläne");
  const matches = await page.locator(".reading-entry:visible mark").allTextContents();
  expect(matches.length).toBeGreaterThan(0);
  for (const match of matches) {
    expect(match.toLowerCase()).toBe("pläne");
  }
  await page.getByRole("searchbox").fill("nächsten paar Tage");
  await expect(page.locator(".reading-entry:visible").first()).toHaveAttribute("href", /german\/dialogues\/[^/]+\/#sentence-1$/);
  await page.goto("/ru/explore/english/library/");
  await page.getByRole("searchbox").fill("anecdote");
  await expect(page.locator(".reading-entry:visible")).toHaveCount(1);
  await expect(page.locator(".reading-entry:visible")).toHaveAttribute("href", /rE5woks1IXa2kVWvT6SP\/$/);
});

test("next text keeps the chosen layout and a new tab starts in Sentences", async ({ page, context }) => {
  await page.goto("/en/explore/english/library/rE5woks1IXa2kVWvT6SP/");
  await page.getByRole("button", { name: "Article", exact: true }).click();
  await page.getByRole("link", { name: /Read next/ }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Discuss Health and Wellness");
  await expect(page.getByRole("button", { name: "Article", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".reader-steps")).toBeHidden();
  const fresh = await context.newPage();
  await fresh.goto(page.url());
  await expect(fresh.locator(".reader-steps")).toBeVisible();
  await fresh.close();
});

test("the same readable tags and keyboard controls work from Home to the reader", async ({ page }) => {
  let palette;
  for (const path of ["", "method/", "explore/", "explore/english/dialogues/iglIrNfAke7r4OZ0KxuB/"]) {
    await page.goto("/en/" + path);
    const menu = page.locator("[data-menu-toggle]");
    if (await menu.isVisible()) {
      await menu.click();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Escape");
      await expect(menu).toBeFocused();
      await expect(page.locator("#site-nav")).toBeHidden();
    }
    const verb = page.locator(".tag-trigger.verb").first();
    await page.mouse.move(0, 0);
    const box = await verb.boundingBox();
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(24);
    palette ??= await verb.evaluate(tag => ({ color: getComputedStyle(tag).color, background: getComputedStyle(tag).backgroundColor }));
    await expect(verb).toHaveCSS("color", palette.color);
    await expect(verb).toHaveCSS("background-color", palette.background);
    await verb.click();
    await expect(verb.locator("[role=tooltip]")).toBeInViewport({ ratio: 1 });
    await verb.press("Escape");
    await expect(verb.locator("[role=tooltip]")).toBeHidden();
  }
});

test("reading lists and contents links remain usable with scripts disabled", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false, viewport: { width: 320, height: 720 } });
  await page.goto("/en/explore/");
  await expect(page.getByRole("searchbox")).toHaveCount(0);
  await page.getByRole("article", { name: "English" }).getByRole("link", { name: /Short texts/ }).click();
  await expect(page.locator(".reading-entry:visible")).toHaveCount(12);
  await page.getByRole("link", { name: /Tell a Story/ }).click();
  await expect(page.locator("#sentence-11")).toBeVisible();
  for (const section of ["method", "research"]) {
    await page.goto("/en/" + section + "/");
    await page.getByText("On this page", { exact: true }).click();
    const links = page.getByRole("navigation", { name: "On this page" }).getByRole("link");
    expect(await links.count()).toBeGreaterThan(3);
    for (const link of await links.all()) {
      await expect(page.locator(await link.getAttribute("href"))).toHaveCount(1);
    }
  }
  await page.close();
});
