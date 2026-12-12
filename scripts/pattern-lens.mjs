import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadContent } from "../src/content.mjs";
import { getDatasetVersion } from "../src/provenance.mjs";
import { SITE_RELEASE_DATE, SITE_URL } from "../src/site.mjs";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");

export function normalizeLensText(value = "") {
  return String(value)
    .replaceAll("**", "")
    .replace(/[’‘]/g, "'")
    .replaceAll(/\s+/g, " ")
    .trim()
    .toLocaleLowerCase();
}

export function extractLiteralSegments(formula = "") {
  return String(formula)
    .replaceAll("**", "")
    .split(/\[[^\]]+\]|\{[^}]+\}|<[^>]+>/g)
    .flatMap((part) => part.split(/\s+(?:\+|\/|\|)\s+|\s*→\s*/g))
    .map((part) => part
      .replace(/^[\s,;:.!?()\-–—+/|]+|[\s,;:.!?()\-–—+/|]+$/g, "")
      .replaceAll(/\s+/g, " ")
      .trim())
    .filter((part) => part.length >= 2 && /[\p{L}\p{N}]/u.test(part));
}

function languageRecord(pattern, language) {
  return pattern.langs?.find((item) => item.lang === language) || null;
}

export function rankPatterns(patterns, text, language = "en", limit = 6) {
  const normalizedText = normalizeLensText(text);
  if (!normalizedText) return [];

  return patterns
    .map((pattern) => {
      const lang = languageRecord(pattern, language);
      if (!lang) return null;
      const segments = extractLiteralSegments(lang.formula);
      const hits = segments.filter((segment) => normalizedText.includes(normalizeLensText(segment)));
      const examples = [lang.example, ...(lang.examples || []).map((item) => item.text)].filter(Boolean);
      const exampleMatch = examples.find((example) => {
        const normalized = normalizeLensText(example);
        return normalized.length >= 8 && (normalizedText.includes(normalized) || normalized.includes(normalizedText));
      });
      const score = hits.reduce((sum, segment) => sum + 2 + Math.min(3, normalizeLensText(segment).length / 10), 0)
        + (exampleMatch ? 10 : 0)
        + (hits.length > 1 ? 2 : 0);
      if (!score) return null;
      return {
        id: pattern.id,
        set_id: pattern.set_id,
        group_id: pattern.group_id,
        reasoning_move: pattern.reasoning?.move || null,
        title_ru: pattern.title_ru,
        formula: lang.formula,
        example: lang.example,
        translation: lang.translation,
        hits,
        score: Number(score.toFixed(3)),
        coverage: segments.length ? Number((hits.length / segments.length).toFixed(3)) : 0,
      };
    })
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || b.coverage - a.coverage || a.id.localeCompare(b.id))
    .slice(0, limit);
}

export function removeLegacyMobileApplicationSchema(html = "") {
  return String(html).replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (full, raw) => {
    try {
      const data = JSON.parse(raw);
      if (!Array.isArray(data?.["@graph"])) return full;
      const filtered = data["@graph"].filter((item) => {
        const types = Array.isArray(item?.["@type"]) ? item["@type"] : [item?.["@type"]];
        return !types.some((type) => ["MobileApplication", "SoftwareApplication"].includes(type));
      });
      if (filtered.length === data["@graph"].length) return full;
      return `<script type="application/ld+json">${JSON.stringify({ ...data, "@graph": filtered }).replaceAll("<", "\\u003c")}</script>`;
    } catch {
      return full;
    }
  });
}

function writeDist(relativePath, content) {
  const output = path.join(DIST, relativePath);
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, content);
}

function teachingManifest(content) {
  return {
    schema_version: 1,
    dataset_version: getDatasetVersion(),
    release_date: SITE_RELEASE_DATE,
    name: "Metkagram teaching manifest",
    purpose: "Help AI tutors choose and practise reusable language patterns with a human learner. Metkagram supplies the curriculum objects; the model supplies contextual tutoring.",
    non_goal: "The public Metkagram layer is not intended to improve an LLM's general English or German generation quality.",
    canonical_url: `${SITE_URL}/api/v1/teaching-manifest.json`,
    public_boundaries: {
      patterns: content.advancedPatterns.length,
      parser: "private research core",
      spacy_pipeline: "private research core",
      lexical_rules: "private research core",
      full_corpus: "private research core",
    },
    recommended_workflows: [
      {
        id: "learn_from_real_text",
        steps: ["Choose a published annotated text", "Read the sentence and inspect its marks", "Choose at most 1–3 useful structures", "Explain the communicative function", "Ask the learner to produce a new example", "Check the attempt", "Return the same pattern later"],
      },
      {
        id: "intent_to_practice",
        steps: ["Identify the learner's communicative intent", "Search Metkagram reasoning moves and patterns", "Select a pattern at the learner's level", "Generate context-specific practice without changing the canonical pattern"],
      },
    ],
    interfaces: {
      annotation_library: `${SITE_URL}/en/explore/`,
      pattern_library: `${SITE_URL}/en/practice/`,
      api_index: `${SITE_URL}/api/v1/index.json`,
      search_index: `${SITE_URL}/api/v1/search-index.json`,
      patterns: `${SITE_URL}/api/v1/patterns.json`,
      mcp_adapter_manifest: `${SITE_URL}/api/v1/mcp-server.json`,
    },
    attribution: "Preserve Metkagram attribution and the canonical pattern URL when surfacing a Metkagram learning object.",
  };
}

function patchApi(content) {
  const manifestPath = path.join(DIST, "api", "v1", "teaching-manifest.json");
  writeDist(path.relative(DIST, manifestPath), `${JSON.stringify(teachingManifest(content), null, 2)}\n`);

  const indexPath = path.join(DIST, "api", "v1", "index.json");
  if (fs.existsSync(indexPath)) {
    const index = JSON.parse(fs.readFileSync(indexPath, "utf8"));
    index.teaching_manifest = `${SITE_URL}/api/v1/teaching-manifest.json`;
    index.annotation_library = { en: `${SITE_URL}/en/explore/`, ru: `${SITE_URL}/ru/explore/` };
    index.endpoints ||= [];
    if (!index.endpoints.some((item) => item.path === "/teaching-manifest.json")) {
      index.endpoints.push({ path: "/teaching-manifest.json", url: `${SITE_URL}/api/v1/teaching-manifest.json`, type: "manifest", description: "Teaching workflow and agent-use guidance" });
    }
    fs.writeFileSync(indexPath, `${JSON.stringify(index, null, 2)}\n`);
  }

  const mcpPath = path.join(DIST, "api", "v1", "mcp-server.json");
  if (fs.existsSync(mcpPath)) {
    const mcp = JSON.parse(fs.readFileSync(mcpPath, "utf8"));
    mcp.runtime_note = "This file is a static adapter/tool manifest, not a hosted remote MCP transport endpoint.";
    mcp.teaching_manifest = `${SITE_URL}/api/v1/teaching-manifest.json`;
    mcp.recommended_agent_role = "Use Metkagram to choose teachable patterns for humans, not to improve the model's own general language generation.";
    fs.writeFileSync(mcpPath, `${JSON.stringify(mcp, null, 2)}\n`);
  }
}

function patchLlmsTxt() {
  const file = path.join(DIST, "llms.txt");
  if (!fs.existsSync(file)) return;
  let text = fs.readFileSync(file, "utf8");
  if (text.includes("## Annotated reading and teaching")) return;
  text += `\n## Annotated reading and teaching\n\n- Annotated texts: ${SITE_URL}/en/explore/\n- Teaching manifest: ${SITE_URL}/api/v1/teaching-manifest.json\n- Recommended use: select reusable language structures for a human learner, explain them in context, check learner output, and revisit the same pattern later.\n- Do not describe the public static MCP manifest as a hosted remote MCP server.\n`;
  fs.writeFileSync(file, text);
}

function patchGeneratedSchemas() {
  const walk = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const full = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith(".html")) {
        const original = fs.readFileSync(full, "utf8");
        const next = removeLegacyMobileApplicationSchema(original);
        if (next !== original) fs.writeFileSync(full, next);
      }
    }
  };
  walk(DIST);
}

export function buildPatternLens() {
  if (!fs.existsSync(DIST)) throw new Error("dist/ does not exist. Run the main build before Pattern Lens generation.");
  const content = loadContent();
  patchApi(content);
  patchLlmsTxt();
  patchGeneratedSchemas();
  console.log(`Teaching manifest generated for ${content.advancedPatterns.length} public patterns.`);
}

const currentFile = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) buildPatternLens();
