// Group by the lesson a learner opens. A highlighted primary example can
// otherwise hide the absence of highlights on every numbered example.
export function numberedTargetCoverage(practice, records) {
  const groups = new Map();
  for (const source of practice) {
    const { key, language, set_id, pattern_id, formula } = source;
    if (key.endsWith(":primary")) continue;
    const id = `${pattern_id}:${language}`;
    if (!groups.has(id)) groups.set(id, {
      language, set_id, pattern_id, formula, total: 0, highlighted: 0, review: []
    });
    const group = groups.get(id);
    group.total++;
    const record = records.get(key);
    if (record?.emphasis.groups.some(g => g.kind === "target")) group.highlighted++;
    else group.review.push({ key, text: source.text, reasons: record?.emphasis.review ?? ["invalid-record"] });
  }
  const summary = {};
  const bySet = {};
  const queue = [];
  function tally(bucket, outcome) {
    bucket[outcome] = (bucket[outcome] || 0) + 1;
  }
  for (const group of groups.values()) {
    const { language, set_id, total, highlighted } = group;
    const outcome = highlighted === 0 ? "none" : highlighted === total ? "all" : "partial";
    const empty = () => ({ all: 0, partial: 0, none: 0 });
    tally(summary[language] ??= empty(), outcome);
    const set = bySet[set_id] ??= {};
    tally(set[language] ??= empty(), outcome);
    if (highlighted < total) queue.push(group);
  }
  queue.sort((a, b) => Number(a.highlighted > 0) - Number(b.highlighted > 0) || b.review.length - a.review.length);
  return { summary, bySet, queue };
}
