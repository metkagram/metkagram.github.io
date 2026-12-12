import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadContent } from "../src/content.mjs";
import { buildLensCatalogueSelection } from "../src/lens-catalogue.mjs";
import { patternUrl } from "../src/seo-slugs.mjs";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");

function writeDist(relativePath, content) {
  const output = path.join(DIST, relativePath);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, content);
}

function browserRecord(pattern) {
  return {
    id: pattern.id,
    reasoning_move: pattern.reasoning?.move || null,
    page_urls: {
      en: patternUrl("en", pattern),
      ru: patternUrl("ru", pattern),
    },
    langs: pattern.langs
      .filter((lang) => ["en", "de"].includes(lang.lang))
      .map((lang) => ({
        lang: lang.lang,
        formula: lang.formula,
        example: lang.example,
        translation: lang.translation,
      })),
  };
}

function patchCatalog(report) {
  const file = path.join(DIST, "data", "catalog.json");
  if (!fs.existsSync(file)) return;
  const catalog = JSON.parse(fs.readFileSync(file, "utf8"));
  catalog.patternLensCatalogue = {
    selectionPolicy: report.selectionPolicy,
    catalogueCount: report.catalogueCount,
    catalogueLimit: report.catalogueLimit,
    coverageReport: "/data/pattern-lens-coverage.json",
  };
  fs.writeFileSync(file, `${JSON.stringify(catalog, null, 2)}\n`);
}

export function buildLensCatalogue() {
  if (!fs.existsSync(DIST)) throw new Error("dist/ does not exist. Run the base render first.");
  const content = loadContent();
  const { patterns, report } = buildLensCatalogueSelection(content, ROOT);
  const catalogue = patterns.map(browserRecord);

  writeDist("data/pattern-lens-patterns.json", `${JSON.stringify(catalogue)}\n`);
  writeDist("data/pattern-lens-coverage.json", `${JSON.stringify(report, null, 2)}\n`);
  patchCatalog(report);

  console.log(`Pattern Lens catalogue: ${catalogue.length} job-balanced Frames across ${report.coverage.coveredLearnerJobCount}/${report.coverage.learnerJobCount} learner jobs.`);
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) buildLensCatalogue();
