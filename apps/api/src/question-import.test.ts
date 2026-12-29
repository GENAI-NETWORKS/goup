import { test } from "node:test";
import assert from "node:assert/strict";
import { questionImportRow } from "./question-import.js";

test("question import accepts spreadsheet headings with numbered options", () => {
  const parsed = questionImportRow({
    Domain: "AI Developer",
    "Question Type": "SINGLE",
    Question: "Which Python data structure stores key-value pairs?",
    Topic: "Python Fundamentals",
    Marks: 1,
    Difficulty: "EASY",
    "Option 1": "List",
    "Option 2": "Tuple",
    "Option 3": "Dictionary",
    "Option 4": "Set",
    "Correct Option(s)": 3,
    "Model Answer": "A dictionary stores key-value pairs.",
    Keywords: "Python, dictionary"
  });

  assert.equal(parsed.domain, "AI Developer");
  assert.equal(parsed.type, "SINGLE");
  assert.equal(parsed.prompt, "Which Python data structure stores key-value pairs?");
  assert.equal(parsed.marks, 1);
  assert.equal(parsed.difficulty, "EASY");
  assert.deepEqual(parsed.keywords, ["Python", "dictionary"]);
  assert.deepEqual(parsed.options, [
    { text: "List", correct: false },
    { text: "Tuple", correct: false },
    { text: "Dictionary", correct: true },
    { text: "Set", correct: false }
  ]);
});

test("question import accepts JSON options export format", () => {
  const parsed = questionImportRow({
    domain: "Python",
    type: "MULTIPLE",
    prompt: "Select iterators",
    topic: "Iteration",
    marks: 2,
    difficulty: "HARD",
    keywords: "iter|enumerate",
    options: JSON.stringify([{ text: "iter()", correct: true }, { text: "list()", correct: false }])
  });

  assert.equal(parsed.domain, "Python");
  assert.deepEqual(parsed.keywords, ["iter", "enumerate"]);
  assert.equal(parsed.options.length, 2);
  assert.equal(parsed.options[0].correct, true);
});
