// Only numbered examples of a single Pattern and language are comparable.
// A different ending can legitimately change the parse. Report differences
// for review without voting on them or writing anything into the records.
function sharedOpening(examples) {
  const first = examples[0].text;
  let end = first.length;
  for (const { text } of examples.slice(1)) {
    let i = 0;
    while (i < end && first[i] === text[i]) i++;
    end = i;
  }
  // Drop a partial last word, including incomplete contractions and compounds.
  if (examples.some(({ text }) => /[\p{L}\p{M}\p{N}'’-]/u.test(text.charAt(end)))) {
    while (end && /[\p{L}\p{M}\p{N}'’-]/u.test(first[end - 1])) end--;
  }
  return first.slice(0, end).trimEnd();
}

export function auditSharedOpenings(items) {
  const families = new Map();
  for (const [key, item] of items) {
    const match = /^([^:]+):(en|de):\d+$/.exec(key);
    if (!match || !item || item.language !== match[2]) continue;
    const family = match[1] + ":" + match[2];
    if (!families.has(family)) families.set(family, []);
    families.get(family).push({ key, text: item.text, spans: item.spans });
  }
  const checked = { en: 0, de: 0 };
  const flagged = { en: 0, de: 0 };
  const review = [];
  for (const [family, examples] of families) {
    if (examples.length < 3) continue;
    const opening = sharedOpening(examples);
    const words = [...opening.matchAll(/[\p{L}\p{N}][\p{L}\p{M}\p{N}]*(?:['’-][\p{L}\p{M}\p{N}]+)*/gu)];
    if (words.length < 3) continue;
    const language = family.split(":")[1];
    checked[language]++;
    const differences = [];
    for (const { 0: word, index } of words) {
      const marks = examples.map(({ spans }) => spans.filter(s => s.start < index + word.length && s.end > index));
      if (marks.some(set => set.some(s => s.end > opening.length))) continue;
      const readings = marks.map(set => set.map(s => [s.label, s.tense, s.gender, s.role].filter(Boolean).join(" ")).join(" + ") || "—");
      if (new Set(readings).size > 1) {
        differences.push({ word, start: index, readings: Object.fromEntries(examples.map(({ key }, i) => [key, readings[i]])) });
      }
    }
    if (differences.length) {
      flagged[language]++;
      const sentences = Object.fromEntries(examples.map(({ key, text }) => [key, text]));
      review.push({ family, opening, sentences, differences });
    }
  }
  return { checked, flagged, review };
}
