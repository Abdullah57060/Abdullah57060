// Run with: node --test
const test = require("node:test");
const assert = require("node:assert");
globalThis.window = globalThis;
["exercises", "conditions", "glossary", "books"].forEach((f) => require("../js/data/" + f + ".js"));
const S = require("../js/summarizer.js");
const PT = globalThis.PT;

test("every condition references existing, visible symptoms and existing exercises", () => {
  const sym = Object.fromEntries(PT.SYMPTOMS.map((s) => [s.id, s]));
  const ex = new Set(PT.EXERCISES.map((e) => e.id));
  for (const c of PT.CONDITIONS) {
    for (const f of Object.keys(c.features)) {
      const s = sym[f];
      assert.ok(s, `${c.id}: unknown symptom ${f}`);
      assert.ok(s.region === "any" || s.region === c.region || (s.also || []).includes(c.region), `${c.id}: symptom ${f} not shown in region ${c.region}`);
    }
    c.exercises.forEach((e) => assert.ok(ex.has(e), `${c.id}: unknown exercise ${e}`));
  }
});

test("ids are unique", () => {
  for (const list of [PT.EXERCISES, PT.CONDITIONS, PT.SYMPTOMS]) {
    const ids = list.map((x) => x.id);
    assert.strictEqual(new Set(ids).size, ids.length);
  }
});

test("summary, key points and quiz are produced for every starter chapter", () => {
  for (const b of PT.STARTER_BOOKS) for (const ch of b.chapters) {
    const a = S.analyse(ch.text);
    assert.ok(a.summary.length >= 3, ch.title);
    assert.ok(a.keywords.length > 0, ch.title);
    assert.ok(a.quiz.length > 0, ch.title);
    a.summary.forEach((s) => assert.ok(ch.text.replace(/\s+/g, " ").includes(s), "summary sentence comes from text"));
  }
});

test("chapter detection splits on headings and falls back to chunks", () => {
  const body = "Some sentence about rehabilitation and exercise. ".repeat(60);
  const book = `Chapter 1 Start\n\n${body}\n\nChapter 2 Middle\n\n${body}\n\nChapter 3 End\n\n${body}`;
  assert.deepStrictEqual(S.splitChapters(book).map((c) => c.title), ["Chapter 1 Start", "Chapter 2 Middle", "Chapter 3 End"]);
  const long = ("Paragraph text about knee pain and quadriceps strength. ".repeat(40) + "\n\n").repeat(10);
  assert.ok(S.splitChapters(long, 1500).length > 1);
});

test("cross-links find exercises and conditions named in text", () => {
  const { exercises, conditions } = S.crossLinks("Use the glute bridge and bird dog. Rule out cauda equina and consider patellofemoral pain.");
  assert.ok(exercises.some((e) => e.id === "glute-bridge"));
  assert.ok(exercises.some((e) => e.id === "bird-dog"));
  assert.ok(conditions.some((c) => c.id === "cauda-equina"));
  assert.ok(conditions.some((c) => c.id === "pfps"));
});
