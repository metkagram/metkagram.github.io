// Editorial decisions for the existing reading collection, applied after
// parsing so they survive a refresh. Do not apply to new Practice examples.
const roles = {
  S: ["subject", "subject"], V: ["verb", "main verb"], vI: ["verb", "infinitive"],
  M: ["helper", "modal verb"], Hf: ["helper", "future helper"],
  Hr: ["helper", "result helper"], Hst: ["helper", "state helper"],
  p2: ["function", "predicate complement"], vP: ["verb", "participle"]
};

function relabel(span, label) {
  const [type, role] = roles[label];
  Object.assign(span, { label, type, role });
}

function addMark(record, text, label) {
  const start = record.text.indexOf(text);
  if (start < 0 || record.spans.some(s => s.start === start)) return;
  const span = { id: `edit-${start}`, start, end: start + text.length, gender: null, tense: null };
  relabel(span, label);
  record.spans.push(span);
}

// These forms in the reviewed dialogues and hypothetical examples express
// advice, wishes or conditions. Genuine narrative past forms keep their star.
const subjunctives = new Set([
  "sollte", "sollten", "wäre", "würde", "würden", "könnte", "könnten", "hätte",
  "wüssten", "müsste", "gingen", "machten", "übernähme"
]);

function german(record) {
  const { text } = record;
  if (text === "Wie wäre es, wenn ihr eine andere Route nehmen würdet?") addMark(record, "würdet", "Hf");
  for (const mark of record.spans) {
    const word = text.slice(mark.start, mark.end);
    if (mark.tense === "past" && subjunctives.has(word)) {
      const ambiguous = ["machten", "gingen", "sollte", "sollten"].includes(word);
      if (!ambiguous || text.startsWith("Wie wäre es, wenn") || /^(Wir sollten |Ich denke, |Ich verstehe deinen Punkt, aber wir sollten |Womit sollten |Bei der Arbeit sollte )/.test(text)) mark.tense = null;
    }
    if (word === "könntest") relabel(mark, "M");
    if (word === "wirst" && text.endsWith("haben sollen.")) relabel(mark, "Hf");
    if (text === "Von Anfang an war klar, dass er erfolgreich sein wird.") {
      if (word === "war") relabel(mark, "V");
      if (word === "wird") relabel(mark, "Hf");
    }
    if (text === "Bei ihm zu sein, macht mich glücklich." && word === "sein") {
      mark.start = 0;
      relabel(mark, "S");
    }
    if (text === "Wie wäre es, wenn ihr eine andere Route nehmen würdet?" && word === "ihr") relabel(mark, "S");
    if (text === "Wenn er das wollen würde, würde er es sagen." && word === "wollen") relabel(mark, "vI");
    if (["würde", "würden", "würdet"].includes(word)) {
      relabel(mark, "Hf");
      mark.role = "conditional helper";
    }
  }
  if (text === "Schau nach oben!") addMark(record, "Schau", "V");
  if (text === "Ihr werdet den Vertrag unterschrieben haben sollen.") addMark(record, "werdet", "Hf");
}

function english(record) {
  const { text } = record;
  if (text.startsWith("According to ")) {
    // The preposition introducing a source is not the predicate.
    record.spans = record.spans.filter(s => s.start !== 0);
    record.emphasis.groups = record.emphasis.groups.filter(g => !g.segments.every(s => s.text === "According"));
  }
  if (text === "Out of nowhere, a kind lady noticed me and asked if I was lost.") {
    // Lost describes the child's state here.
    for (const mark of record.spans) {
      const word = text.slice(mark.start, mark.end);
      if (word === "was") relabel(mark, "V");
      if (word === "lost") relabel(mark, "p2");
    }
  }
  if (text === "Do you have an elevator pitch ready?") {
    record.spans = record.spans.filter(s => text.slice(s.start, s.end) !== "an elevator pitch");
  }
  if (text.startsWith("I’m ")) addMark(record, "I", "S");
  if (text === "I enjoy writing and drawing.") addMark(record, "enjoy", "V");
  // These -ing clauses express the activity the speaker wishes someone luck in.
  if (text === "Good luck improving your conflict resolution skills!") addMark(record, "improving", "vP");
  if (text === "Good luck developing your leadership skills!") addMark(record, "developing", "vP");
  if (text === "Once, when I was a kid, I got lost in a mall.") addMark(record, "got", "V");
  for (const mark of record.spans) {
    const word = text.slice(mark.start, mark.end);
    if (word === "’ll") relabel(mark, "Hf");
    if (word === "what" && text.includes("what’s the best thing")) relabel(mark, "p2");
    if (word === "was" && text.startsWith("It was a huge, crowded place")) relabel(mark, "V");
    if (word === "is" && text.startsWith("According to ") && !text.includes("is linked")) relabel(mark, "V");
  }
  // Only auxiliaries in the reviewed readings, never possessive ’s.
  for (const [phrase, label] of [
    ["you’re listening", "Hst"], ["you’ve placed", "Hr"], ["you’ve read", "Hr"],
    ["I’m looking", "Hst"], ["It’s raining", "Hst"], ["I’ve been", "Hr"], ["He’s been", "Hr"]
  ]) {
    if (text.includes(phrase)) addMark(record, phrase.match(/’\w+/)[0], label);
  }
}

export function applyReadingEdits(record) {
  if (record.language === "de") german(record);
  if (record.language === "en") english(record);
  record.spans.sort((a, b) => a.start - b.start);
}
