# Metkagram

Metkagram is a research-oriented NLP and language-learning project built around a simple idea:

> **see the structure → reuse the frame → understand the move → choose → transfer**

The project connects visual sentence annotation with a large learner-facing library of reusable language patterns. English and German remain the established learning languages; French now has a bounded Frame-only pilot. Metkagram does not try to compete with large language models at general writing. Its job is to make useful language structure visible, reusable, comparable and inspectable.

Production: https://metkagram.github.io

For repository work from ChatGPT or another coding agent, start with [AGENTS.md](AGENTS.md).

Canonical project documents:

- [Product direction](docs/PRODUCT_DIRECTION.md)
- [Terminology](docs/TERMINOLOGY.md)
- [Language architecture](docs/LANGUAGE_ARCHITECTURE.md)
- [Thinking in Language](docs/THINKING_IN_LANGUAGE.md)
- [Ptichi spoken-practice integration](docs/PTICHI_INTEGRATION.md)
- [Architecture](ARCHITECTURE.md)

## Metkagram vocabulary

The core domain chain is:

**Mark → Frame → Move → Contrast → Choice → Route → Bridge**

- **Mark** — a visual cue placed inside a real sentence.
- **Frame** — a reusable structure in one language.
- **Move** — the communicative or reasoning job behind the Frame.
- **Contrast** — a reviewed difference between nearby Frames.
- **Choice** — choose between nearby Frames before feedback.
- **Route** — an ordered learning sequence.
- **Bridge** — a reviewed cross-language relation between Frames.

`Pattern` remains the familiar learner-facing umbrella term and the compatibility term used by existing stable IDs, URLs and datasets.

Learner-facing surfaces use one naming family: **Annotation Library, Pattern Practice, Pattern Atlas, Pattern Map, Pattern Contrasts, Pattern Choice, Pattern Routes and Pattern Bridge**.

Legacy technical names may remain in filenames and URLs while compatibility requires them. Stable identifiers are intentionally not mass-renamed for cosmetic consistency.

## Current product surfaces

### Pattern Practice

The public curriculum contains 600+ reusable B2–C1 English/German patterns organised through named study sets and learning paths. Existing pattern records preserve stable IDs, formulas, examples, Russian translations, variations and quality metadata.

A reasoning-enabled layer adds reviewed Moves and relation metadata. The **Thinking in Language** curriculum currently contributes 40 additive Frames across eight sets: problem framing, uncertainty, systems thinking, decision quality, causal diagnosis, hypothesis testing, perspective taking and metacognitive learning. These sets extend the curriculum rather than replacing established material.

### Annotation Library

Readers open published English and German texts at `/en/explore/` or `/ru/explore/` and select a tag before a word to inspect its role. To request annotation of an existing text, they can contact the team at `/en/contact/#annotation-request`. Former Lens bookmarks redirect to the library in the same interface language.

### Pattern Atlas

`/en/patterns/` and `/ru/patterns/` organise existing patterns around real learner jobs such as hedging, disagreement, argumentation, professional communication, causal diagnosis, hypothesis testing and metacognitive learning. Atlas topics are editorial and additive rather than generated from keyword permutations.

### Pattern Map

The build derives reviewed relationships over the reasoning-enabled subset. The underlying data may remain graph-shaped, but the learner-facing surface is called Pattern Map: the important question is why two patterns are connected, not whether the visitor has recently completed a graph-theory course.

### Pattern Contrasts and Pattern Choice

Reviewed Contrasts explain actionable differences between nearby patterns. Pattern Choice turns those distinctions into short retrieval tasks: choose first, then reveal bounded feedback.

Existing `/clinic/` compatibility routes and technical dataset IDs remain valid during the naming migration.

### Pattern Routes

Pattern Routes compose canonical objects into short ordered learning sequences without duplicating formulas or explanations into another source of truth.

### Pattern Bridge

Pattern Bridge supports reviewed cross-language retrieval. A Bridge is not a learner translation: translation explains an example in a support language, while a Bridge records how the same or a related communicative Move is naturally realised in another learning language.

### Ptichi spoken-practice integration

Ptichi is the first intended spoken-rehearsal consumer of Metkagram's provider-neutral practice handoff. The products stay separate: Metkagram supplies reviewed language objects and communicative intent; Ptichi can consume a small provenance-safe module and own local recording, self-listening, A/B comparison and changed-context transfer.

**Current status:** the Metkagram-side handoff contract and static API reference are published. Native Ptichi module loading and a production `Open in Ptichi` action are **not released yet**, and Metkagram remains fully useful on its own. See [docs/PTICHI_INTEGRATION.md](docs/PTICHI_INTEGRATION.md) and [docs/SPOKEN_PRACTICE_HANDOFF.md](docs/SPOKEN_PRACTICE_HANDOFF.md).

## Multilingual architecture

Metkagram treats language as independent capabilities rather than one setting:

1. **interface locale** — navigation and product explanations;
2. **learning language** — language whose Frames are studied;
3. **translation locale** — support language used for learner translations;
4. **annotation capability** — whether reviewed Metkagram Marks exist for that language.

Current public state:

- interface: English (`en`), Russian (`ru`);
- established learning languages: English (`en`), German (`de`);
- learning pilot: French (`fr`) with Frame-only content;
- canonical learner-support translations: Russian (`ru`);
- annotation: English (`en`), German (`de`);
- French annotation: not available in the current pilot;
- reviewed French Bridges: not claimed by the current pilot.

The capability registry lives in `src/language-registry.mjs`. The build publishes `/data/languages.json` and the normalized Move–Frame–Bridge domain layer plus localized glossary pages at `/en/glossary/` and `/ru/glossary/`.

This structure allows new languages to arrive incrementally. A language can support reviewed Frames and learner translations before it has its own annotation profile, reviewed Bridges or localized interface.

## Research programme

Metkagram separates product claims from research hypotheses. Current research covers visual cue utility, structural noticing, retrieval-first practice, cross-language retrieval, annotation agreement and intent-to-pattern retrieval. Published evaluation fixtures are bounded evidence surfaces, not claims of language-learning efficacy.

AI is treated as a tutor/interface around canonical learning objects, not as the source of truth for the curriculum.

## Public repository boundary

This repository is the public product and publication layer, not the entire research workspace.

The public release intentionally contains the learner-facing curriculum, selected annotation material, reviewed reasoning relations, public evaluation fixtures, static APIs, research documentation and website code.

The private research core may retain the full annotated corpus, model-preparation exports, annotation engine and spaCy pipeline, linguistic heuristics, generation prompts/intermediate assets, participant data and unpublished research work.

Public visibility does not remove the current licensing and attribution terms. See [LICENSE](LICENSE), [LICENSING.md](LICENSING.md) and [docs/PUBLICATION_BOUNDARY.md](docs/PUBLICATION_BOUNDARY.md).

## Product sequence

**Annotation Library → Pattern Practice + Pattern Atlas → Pattern Map → Pattern Contrasts → Pattern Choice → Pattern Routes → Pattern Bridge → active practice → research/evaluation → agent, teacher and spoken-practice integrations → additional reviewed language capabilities**

## Local development

Requirements: Node.js 24 or newer.

```bash
npm install
npm run build
npm run dev
```

Open `http://127.0.0.1:4173`.

## Validation

```bash
npm run verify
npm run test:e2e
```

`npm run verify` runs the staged build and the regression tests. The build is explicit about its stages (see `ARCHITECTURE.md` → "Build pipeline"): `build:source` regenerates canonical release metadata, `build:validate` validates all canonical source data before rendering, `build:derive` computes deterministic data artifacts, `build:render` renders the static site and feature pages, and `build:audit` runs read-only output checks (release contracts, internal links, SEO graph).

## Research and licensing

Metkagram is source-available, not open source or open data by default. Reading, linking and citation are welcome. Substantial reuse, derived corpora, model training, redistribution and commercial integration require scoped permission unless applicable law independently permits the use.

Research collaborations, teacher/education pilots, institutional evaluation, data/API licensing and commercial proposals are described in [docs/RESEARCH_USE.md](docs/RESEARCH_USE.md).

## History note

Earlier repository revisions were public and, before 17 August 2026, were offered under CC BY-NC 4.0. Current source-available terms do not revoke grants already received for earlier copies. The public/private boundary governs current releases; it is not a claim that historical Git objects never existed.
