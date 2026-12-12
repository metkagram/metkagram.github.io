import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const read = (relative) => fs.readFileSync(path.join(ROOT, relative), "utf8");

test("Pattern Lens lazily upgrades from the inline starter set to the curated catalogue", () => {
  const source = read("research/archive/pattern-lens/pattern-lens.js");
  assert.match(source, /fetch\("\/data\/pattern-lens-patterns\.json"\)/);
  assert.match(source, /if \(cataloguePromise\) return cataloguePromise/);
  assert.match(source, /catalogue\.filter\(validCataloguePattern\)/);
  assert.match(source, /if \(valid\.length > patterns\.length\) patterns = valid/);
  assert.match(source, /\.catch\(\(\) => patterns\)/);
  assert.doesNotMatch(source, /advanced-patterns\.json/);
});

test("generated curated Lens catalogue is larger than the historical starter set but remains bounded", () => {
  const catalogue = JSON.parse(read("dist/data/pattern-lens-patterns.json"));
  assert.ok(catalogue.length > 18, "the archived benchmark retains its full catalogue");
  assert.ok(catalogue.length <= 96, `curated browser catalogue must stay bounded, found ${catalogue.length}`);
  assert.ok(Buffer.byteLength(JSON.stringify(catalogue)) < 500_000, "curated catalogue must remain lightweight for browser loading");
});

test("curated Lens catalogue records have the minimum browser-safe shape", () => {
  const catalogue = JSON.parse(read("dist/data/pattern-lens-patterns.json"));
  assert.ok(catalogue.every((pattern) => typeof pattern.id === "string" && pattern.id.length > 0));
  assert.ok(catalogue.every((pattern) => Array.isArray(pattern.langs) && pattern.langs.some((item) => item.lang && item.formula && item.example)));
});
