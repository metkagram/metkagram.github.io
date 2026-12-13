import { test, expect } from '@playwright/test';

test("Practice keeps tags next to their words and long compounds inside the column", async ({ page }) => {
  const widths = new Set([page.viewportSize().width, 320]);
  for (const slug of [
    "should-have-past-participle-mod003",
    "compared-with-the-alternative-a-funding-proposal-c1cmp001",
    "to-be-particularly-adjective-focused-on-lex202"
  ]) {
    await page.goto(`/en/practice/patterns/${slug}/`);
    await page.evaluate(() => document.fonts.ready);
    const lines = page.locator(".pattern-comparison-language p");
    await expect(lines.first()).toBeVisible();
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      const problems = await lines.evaluateAll(nodes => {
        const failures = [];
        for (const line of nodes) {
          if (line.scrollWidth > line.clientWidth + 1) failures.push("overflow");
          const em = parseFloat(getComputedStyle(line).fontSize);
          for (const tag of line.querySelectorAll(".tag-trigger")) {
            const button = tag.getBoundingClientRect();
            // Contractions have two buttons before the same word.
            const next = tag.nextElementSibling.getClientRects()[0];
            const gap = next.left - button.right;
            const center = button.top + button.height / 2;
            if (center < next.top || center > next.bottom || gap < 1 || gap > .4 * em) {
              failures.push(tag.querySelector(".tag-focus").textContent);
            }
          }
        }
        return failures;
      });
      expect(problems, `${slug} at ${width}px`).toEqual([]);
    }
  }
});

test('refreshed EN/DE emphasis remains readable and grammar help works at viewport edges', async({page})=>{
 await page.goto('/en/practice/c1arg001/');
 // The legacy route redirects before the destination's stylesheets finish loading.
 await page.waitForURL('**/en/practice/patterns/*-c1arg001/', { waitUntil: 'load' });
 await page.evaluate(() => document.fonts.ready);
 for(const language of ['en','de']){
  const sentence=page.locator(`.pattern-comparison-list > li:first-child [lang="${language}"] p`);
  await expect(sentence.locator('.emphasis-target').first()).toBeVisible();
  await expect(sentence.locator('.emphasis-predicate').first()).toBeVisible();
 }
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 const ids=await page.locator('[role="tooltip"]').evaluateAll(nodes=>nodes.map(n=>n.id));
 expect(new Set(ids).size).toBe(ids.length);
 const tags=page.locator('.pattern-comparison-list > li:first-child [data-tag-trigger]');
 const tag=tags.last();await tag.scrollIntoViewIfNeeded();await tag.click();
 await expect(tag).toHaveAttribute('aria-expanded','true');
 await expect(tag.locator('[role="tooltip"]')).toBeVisible();
 const box=await tag.locator('[role="tooltip"]').boundingBox();
 expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize().width);
 await page.keyboard.press('Escape');await expect(tag).toHaveAttribute('aria-expanded','false');
});

test("selecting a verb links just its separated parts in the current sentence", async ({ page }) => {
  for (const [url, selector, words] of [
    ["/en/explore/german/library/eWYLoVYXbTeKDwtXKsu5/", "#sentence-9", ["nahm", "an"]],
    ["/ru/practice/patterns/let-s-break-it-down-step-detail-lex346/", ".pattern-comparison-card:nth-child(3) [data-target-language=en]", ["broke", "down"]]
  ]) {
    await page.goto(url);
    const line = page.locator(selector);
    const tag = line.locator(".tag-trigger.verb").first();
    await tag.click();
    await expect(tag.locator(".tag-focus")).toHaveText(words.join(" … "));
    if (words[0] === "nahm") await expect(tag.locator(".tag-tooltip")).toContainText("annehmen");
    const linked = page.locator(".is-linked-predicate");
    await expect(linked).toHaveText(words);
    await expect(linked.first()).toHaveCSS("text-decoration-line", "underline");
    await page.keyboard.press("Escape");
    await expect(linked).toHaveCount(0);
    await tag.focus();
    await page.keyboard.press("Enter");
    await expect(linked).toHaveText(words);
    await line.locator(".tag-trigger.subject").first().click();
    await expect(linked).toHaveCount(0);
  }
});

test("the reader keeps the helper separate from the phrasal verb explanation", async ({ page }) => {
  await page.goto("/en/explore/english/library/wqUVpDGLopKj08kfOkg8/");
  const line = page.locator("#sentence-9");
  const verb = line.locator(".tag-trigger.verb");
  await verb.click();
  await expect(verb.locator(".tag-focus")).toHaveText("pick … up");
  const linked = line.locator(".is-linked-predicate");
  expect((await linked.allTextContents()).map(s => s.trim()).filter(Boolean)).toEqual(["'ll", "pick", "up"]);
  await verb.click();
  await expect(linked).toHaveCount(0);
});

test("Practice keeps both contraction buttons and gives würde conditional help", async ({ page }) => {
  for (const locale of ["en", "ru"]) {
    await page.goto(`/${locale}/practice/patterns/to-be-particularly-adjective-focused-on-lex202/`);
    const line = page.locator(".pattern-comparison-card").nth(4).locator("[data-target-language=en] p");
    const token = line.locator(".annotated-token").first();
    await expect(token.locator(".annotated-word")).toHaveText("I'm");
    const tags = token.locator(".tag-trigger");
    await expect(tags).toHaveCount(2);
    await expect(tags.first()).toHaveAttribute("aria-label", "S");
    await expect(tags.last()).toHaveAttribute("aria-label", "V");
    await tags.last().click();
    await expect(tags.last().locator(".tag-focus")).toHaveText("'m");
    await page.goto(`/${locale}/practice/patterns/i-d-put-it-this-way-lex307/`);
    const example = page.locator(".pattern-comparison-card").first().locator("[data-target-language=de]");
    const tag = example.locator(".tag-trigger.helper").first();
    const title = locale === "en" ? "Conditional helper" : "Условное наклонение";
    await expect(tag).toHaveAttribute("aria-label", "Hf, " + title);
    await expect(tag).not.toHaveClass(/tense-past/);
    await tag.click();
    await expect(tag.locator("strong")).toHaveText(title);
    await expect(tag.locator(".tag-tooltip")).not.toContainText(/future|past tense|будуще|прошедш/i);
    await expect(example.locator(".is-linked-predicate")).toHaveText(["würde", "ausdrücken"]);
  }
});

test("negative verbs and possessive have got keep complete explanations in the reader", async ({ page }) => {
  for (const locale of ["en", "ru"]) {
    await page.goto(`/${locale}/explore/english/library/QblMUnm2RJe5iiQrk41t/`);
    const line = page.locator("#sentence-4");
    const tag = line.locator(".tag-trigger.helper").first();
    await expect(tag.locator("..").locator(".annotated-word")).toHaveText("can't");
    await tag.click();
    await expect(tag.locator(".tag-focus")).toHaveText("can't believe");
    expect(await line.locator(".is-linked-predicate").allTextContents()).toEqual(["can't", "believe"]);
    await page.keyboard.press("Escape");
    await expect(line.locator(".is-linked-predicate")).toHaveCount(0);

    await page.goto(`/${locale}/explore/english/library/HEgC8GzgBQyfE4RyyOLP/`);
    for (const type of ["helper", "verb"]) {
      const button = page.locator(`#sentence-7 .tag-trigger.${type}`).first();
      await button.click();
      await expect(button.locator(".tag-focus")).toHaveText("have got");
      await expect(button.locator(".tag-tooltip")).toContainText(locale === "en" ? "I have" : "у меня есть");
      await page.keyboard.press("Escape");
    }
  }
});

test("Practice uses local explanations and links German lassen to the infinitive only", async ({ page }) => {
  for (const locale of ["en", "ru"]) {
    const practice = `/${locale}/practice/patterns/`;
    await page.goto(practice + "the-manager-let-the-team-test-the-new-process-grminf036/");
    const german = page.locator(".pattern-comparison-card").nth(3).locator("[data-target-language=de] p");
    const verb = german.locator(".tag-trigger.verb").first();
    await verb.click();
    await expect(verb.locator(".tag-focus")).toHaveText("ließ … testen");
    await expect(german.locator(".is-linked-predicate")).toHaveText(["ließ", "testen"]);
    for (const [slug, lang, word, title] of [
      ["against-all-odds-lex103", "de", "allen Widrigkeiten", locale === "en" ? "Dative with zum Trotz" : "Дательный падеж с zum Trotz"],
      ["subject-had-better-not-bare-infinitive-gfb019", "en", "had better", locale === "en" ? "Strong advice" : "Настоятельный совет"],
      ["subject-negative-meaning-adverb-predicate-gfl006", "en", "has", locale === "en" ? "Question tag" : "Разделительный вопрос"]
    ]) {
      await page.goto(practice + slug + "/");
      const sentence = page.locator(".pattern-comparison-card").first().locator(`[data-target-language=${lang}] p`);
      const button = sentence.locator(".tag-trigger").filter({
        has: page.locator(".tag-focus", { hasText: new RegExp(`^${word}$`) })
      }).last();
      await button.click();
      await expect(button.locator("strong")).toHaveText(title);
    }
  }
});

test("the two Practice languages highlight only the corrected construction", async ({ page }) => {
  for (const locale of ["en", "ru"]) {
    await page.goto(`/${locale}/practice/patterns/discuss-about-x-discuss-x-xprrtr001/`);
    const card = page.locator(".pattern-comparison-card").first();
    for (const [lang, expected] of [["en", ["discuss"]], ["de", ["Seit", "warte"]]]) {
      const line = card.locator(`[data-target-language=${lang}] p`);
      await expect(line.locator(".emphasis-target")).toHaveText(expected);
      const onRight = await line.evaluate(p => {
        const copy = p.cloneNode(true);
        copy.querySelectorAll("button").forEach(button => button.remove());
        const before = document.createRange();
        before.setStart(copy, 0);
        before.setEndBefore(copy.querySelector(".emphasis-target"));
        return before.toString().includes("→ ✓");
      });
      expect(onRight).toBe(true);
    }
  }
});
