# My lessons

The two interface routes are `/ru/study/` and `/en/study/`. A fragment such as
`#take-care` opens a particular lesson. A language fragment such as `#de`
opens that language's oldest due lesson, then the first untried lesson.
Learning language and interface locale are independent.

## Editorial workflow

1. Choose a useful act of communication in a public reading. Inspect the
   sentence in its full context and check the rendered Marks. If the source
   needs a correction, fix it upstream. Keep the 72-document publication
   boundary intact unless explicitly releasing additional material.
2. Append a record to `data/study-lessons.json`. Use a permanent lowercase slug
   as `id` and the public annotation ID as `source`. The build resolves the
   document, language, sentence number and markup. Links into the reading
   and back to the lesson are generated together.
3. Write a short goal and one actionable observation in both interface
   languages. Supply at least two situations with plausible target-language
   responses. Change the setting and communicative context. Keep the same
   construction useful in both. Check register, grammar, idiom, and whether
   another natural answer would also fit. The example is for self-comparison.
4. Run `node --test tests/study.test.mjs`, `npm run verify` and
   `npm run test:e2e`. Inspect the exercise on a narrow screen and open its
   exact source link. After an authorized deployment the new lesson will be
   available in the plan and at `/{locale}/study/{learningLanguage}.xml`.
   The four lesson feeds are separate from the project release feed.

## What progress means

Completion counts distinct self-rated lessons in one learning language.
A learner who needed help returns after one day. A successful first attempt
returns after three days, then successful scheduled reviews double the
interval up to 30 days. Early successful practice leaves the due date intact.
Intervals are product defaults. There is no automated grading. Progress is
stored per lesson in local browser storage, shared across UI locales on the
same origin. Clearing site data clears the schedule. No response text is
stored in that progress. Pattern completion is displayed separately.

## First evaluation

Invite volunteers who read comfortably but hesitate when speaking. At baseline
and after a week, ask for a spoken reply to a fresh situation without showing
the sentence. Use comparable tasks and counterbalance which constructions
receive reading alone or reading plus practice. Keep practice time comparable.
Have a reviewer who does not know the condition judge whether each reply
communicates the intended meaning naturally and uses the target construction.
Record natural alternatives separately. Track returns separately from learning.
Get consent before collecting responses and keep individual data private.
A small pilot can reveal usability problems and inform a larger test.

## Personal plan and saved phrases

The goal is 1, 3 or 5 distinct activities per local calendar day, separately
for each learning language. The plan flags due reviews before new bookmarks
and lessons. It resumes an unfinished activity when nothing is overdue. A
bookmark makes a separate recall exercise from a public sentence. The gap
uses the surface word at the first verb offset or a long word as fallback.
The learner compares the result with the original. Removing a bookmark
removes it from future plans but keeps past activity on the device.

The transfer file includes the goals, saved phrase identifiers, and review
records for the lessons and current bookmarks. Import combines bookmarks,
takes the later review, and applies imported goals. It never imports HTML or
links. The library resolves each identifier to the current public source.
Page bookmarks and the separate Pattern completion store stay on the device.
