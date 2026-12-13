# Annotation refresh: evidence and implementation contract

The current source sentences and their language-specific formulas are authoritative.
The refresh covers all public EN/DE Practice examples and the 72-document public
showcase. It does not export the private document corpus. The existing grammatical
labels and renderer remain authoritative; emphasis is supplementary span metadata.

## After an edit

Run `npm run annotations:refresh` in the site checkout after adding or editing
English or German source sentences, changing a Practice formula, or updating
the parser or reading corrections. The command starts the private service on
a temporary loopback port, checks the saved annotations, parses changed
records, stops the service, audits every record and rebuilds the canonical
export. It needs the private Python
environment described below. Normal website builds still work without Python.

A sentence edit invalidates that example. A formula edit invalidates the
primary sentence and all numbered examples for that Pattern and learning
language. Reuse requires matching source metadata, valid UTF-16 spans, a
matching schema and the same parser and generator fingerprints. A changed
model invalidates its language. Changes to reading corrections affect the
showcase. A missing parser fingerprint or changed pipeline requires a full
pass. The generator prints the number reused and the number parsed.

Use `METKAGRAM_ANNOTATION_FULL=1 npm run annotations:refresh` to bypass the
saved archive explicitly. The command still checks the source and service
again before replacing any generated files. An unchanged incremental run
keeps the existing archive and its generation timestamp.

Run `node scripts/annotation-refresh-audit.mjs` to check the stored records
without starting spaCy. The coverage counts in
`reports/annotation-refresh-validation.json` separate sentences with grammar
tags, gender cues alone, and no Marks. Short replies such as “Thanks!” may
have no predicate. Their review reason is recorded in
`reports/annotation-refresh-review.json`. An uncertain Practice target can
still have complete grammar tags.

The `practice_targets` counts in the validation report separate primary
examples, numbered examples and their review queues for each learning
language. The correction count includes primary and numbered examples.
The `numbered_target_coverage` summary counts Patterns separately by learning
language. It distinguishes all, some and zero numbered examples highlighted.
The local file `.tmp/annotation-refresh/numbered-targets.json` lists the study
sets and unresolved examples in context, starting with Patterns where no
numbered example has a target. These are coverage counts. Assess the
correctness of a match separately using positive and near-miss examples.

The generator rejects contradictory target and review states. In a paired
❌ → ✓ exercise, only the corrected side can carry a teaching target. The
grammar Marks on both sides still let the learner compare the two readings.
Keep the negative ending in contractions such as *won’t* inside the highlight.

Check the whole construction when reviewing a target. For example,
*stopped working* ends an activity and *stopped to check* introduces a
purpose. In German, both *um … zu lesen* and *um … mitzunehmen* express
purpose. A prepositional *um* followed by an unrelated *zu* needs a
different reading. In *must have changed* the two helpers belong to one
predicate. In *must have the lock changed* the noun is the affected object.

When a formula lists several verbs with one shared noun, check the noun
as well as the verb. A match on *have* alone does not establish a construction
about a *shortcoming*. When an example substitutes a different expression,
retain the review item until the wording or accepted alternatives are reviewed.
A spaced middle dot in a formula introduces a second form that the lesson
explicitly teaches. For example, *sich daran gewöhnen, etwas zu tun* and
*sich an etwas gewöhnen* take different complements. The original formula
gets the first attempt. A missing target can then use the additional form.
Changing either part invalidates the source hash. Keep both the language's
formula and the matching entry in the Pattern's `formulas` list in sync.

Check the grammatical relation when two words have the same spelling. In
*Sie erkannten den Bedarf an Veränderung an*, the final *an* belongs to
*anerkennen*. In *She prefers listening to podcasts to reading books*,
the second *to* introduces the comparison. Check the full span and its
position. If two analyses remain plausible, retain the review entry.

For German modal perfect constructions, check both infinitives in examples
such as *hätte anrufen sollen* and *hätte helfen können*.
See [IDS on the Ersatzinfinitiv](https://grammis.ids-mannheim.de/systematische-grammatik/1615).

Every refresh and stored-record audit also writes
`reports/annotation-opening-review.json`. It compares complete words in
shared openings of at least three words across three or more numbered
examples of the same Pattern and language. It checks the Mark, role,
tense and gender, skipping phrases that cross into the variable ending.
Differences are editorial prompts. Check each sentence in context before
changing the parser or a reviewed reading. Agreement alone cannot establish
that the shared analysis is correct.

### Repeat the quality checks

1. Reproduce a suspected error with a short contrast in the private parser tests.
   Include a nearby case that should keep its current analysis. Run
   `.venv/bin/python -m pytest -q tests` in the service directory.
2. Regenerate with `npm run annotations:refresh`. Compare the target and
   predicate counts with the previous audit and inspect new review items.
   Word boundaries in the example and its formula must agree. A missing
   highlight can indicate a tokenization change even when the text is intact.
3. Run `npm run verify` and `npm run test:e2e`. The build tests check the
   rendered reader and Practice lines in both interface languages against
   their source text and tag order. Browser tests cover activating and
   clearing linked verbs with the keyboard and pointer.

The German past star refers to past time. A conditional *würde* with an
infinitive keeps `Hf` with the role `conditional helper` and a localized
explanation. Check ambiguous forms such as *sollte* in context. In English,
two buttons can precede a contraction while the stored subject and helper
retain separate offsets. Selecting a verb or helper can highlight the
other parts of its predicate within the same line, including parts that
also belong to the target.

## Research-informed design

- Lee and Huang's [2008 meta-analysis](https://www.cambridge.org/core/journals/studies-in-second-language-acquisition/article/abs/visual-input-enhancement-and-grammar-learning-a-metaanalytic-review/B9D0C50B09928C20C94548B37B29A042)
  examines visual input enhancement. Highlighting alone must not be presented as
  proof of acquisition. Our design uses restrained emphasis alongside the existing
  retrieval workflow; B2–C1 learning efficacy still requires a learner study.
- Boers et al.'s [2006 experiment](https://journals.sagepub.com/doi/10.1191/1362168806lr195oa)
  investigates noticing formulaic sequences and perceived oral proficiency.
  Design inference: emphasize the reusable lexical/constructional frame, leave its
  variable slots readable, and preserve the whole sentence for meaning.
- IDS describes [Satzklammer](https://grammis.ids-mannheim.de/terms/view/542) and
  [Infinitkomplexe](https://grammis.ids-mannheim.de/systematische-grammatik/811).
  A German predicate may be discontinuous. Preserve word order and group its
  components by metadata; never highlight the entire intervening field as a verb.

Visual priority: target frame (strongest), predicate unit (secondary), existing
grammar marks (subtle). No extra badges, syntax rainbow or replacement renderer.
Parser analysis supports the editorial formula and never substitutes a new target.
Ambiguous matches must produce review items, not confident emphasis.

## Initial inspection

The original environment contained spaCy 3.8.7 with `en_core_web_sm` 3.8.0 and
`de_core_news_sm` 3.8.0. Its interpreter symlink pointed to a removed Xcode path.
The refresh uses a private Python 3.11 environment, spaCy 3.8.7,
`en_core_web_trf` 3.8.0 and `de_dep_news_trf` 3.8.0. Both models have trained
dependency parsers; generation rejects tokenizer-only fallback. The stronger
models were installed after the small models missed ordinary finite predicates.
The private service is under the sibling Metkagram repository's
`research_core/source/annotation_service/`; keep linguistic implementation there.

The old service maps all EN `aux` to `Hf` despite that label meaning future helper,
and maps DE objects to `p2`, absent from the German vocabulary. It also assumes
Python character offsets are UTF-16 offsets. These are annotation errors, not
reasons to rewrite correct source sentences.

One pre-existing vocabulary inconsistency also needed alignment: the English
legacy engine (`enSpanBuilder.enVerbAuxilary` / `enVerbModal`) and the public
Method page already use `M` for English modals, but the English allowed-label
list and rule catalogue omitted it. The refresh retains that existing `M` meaning
and adds its missing catalogue entry. It does not invent a modal tag or label
English modals as main lexical verbs. Do-support receives predicate emphasis
without inventing the legacy engine's unlisted generic `H` label.

`reports/annotation-refresh-baseline.json` records the original state at
`f16953f1b`: 948 Patterns, 109 study sets, 5,688 Practice records per language,
573 EN and 396 DE showcase sentences. The earlier redesign branch predates the
cleansing and is not the source of this refresh.

`node scripts/annotation-refresh-audit.mjs` validates the complete refreshed corpus
and exports current work into ignored `.tmp/annotation-refresh/work.json`.
Source SHA-256 covers the
language, exact clean sentence and formula, so formula-only changes invalidate
target emphasis. Missing old hashes are recorded separately from stale text.

## Reproduction and boundaries

In the private service directory, install `requirements-refresh.txt` into a
Python 3.11 `.venv`. The refresh command looks in
`../metkagram/research_core/source/annotation_service` by default. Set
`METKAGRAM_ANNOTATION_DIR` for a different location. To reuse a running
service, set `METKAGRAM_ANNOTATION_URL` to its base URL. The lower-level
`npm run annotations:practice` expects a running service on port 8080 by
default and only runs the generator.
Model overrides are `METKAGRAM_SPACY_EN_MODEL` and `METKAGRAM_SPACY_DE_MODEL`.
The private `tests/test_learning_emphasis.py` exercises complex predicates,
discontinuous German frames, inflection, ambiguous matches and UTF-16 offsets.

In the public site checkout:

```sh
npm run annotations:refresh
npm run verify
npm run test:e2e
```

The generator batches current source sentences, validates the entire result before
replacing files, refreshes the existing Practice sidecar, and attaches a canonical
annotation to each public showcase sentence. It retains the legacy showcase data,
IDs, source text and translations. Canonical exports and page rendering consume
the same refreshed records. Successfully rebuilt records clear the pending ledger.

The optional `emphasis` field groups exact UTF-16 segments as `target` or
`predicate`; it does not add grammatical tags. Multiple segments retain sentence
order. Target emphasis wins where layers overlap. The original renderer still
renders grammar Marks and their existing tooltips.

The private implementation distinguishes formula variables from literal anchors,
matches inflected lemmas, recognizes editorial alternatives, and uses dependency
relations for German verb movement, auxiliary chains, particles and reflexives.
It abstains when multiple targets compete or the editorial target cannot be
located. This is bounded automated annotation, not independent linguistic review.
Unresolved cases remain inspectable in `reports/annotation-refresh-review.json`.

The German imperative repairs are bound to exact source sentences
(`LEX346:de:6`, `LEX383:de:6`, `GFI005:de:primary` and “Schau nach oben!”). They correct the parser's
noun analysis of the initial imperative and its separable particle where present.
They do not rewrite valid German or generalize to unrelated noun uses.

The final corpus audit is `reports/annotation-refresh-validation.json`.
Build and browser completion must be checked separately from corpus generation.
