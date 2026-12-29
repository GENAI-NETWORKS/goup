import { test } from "node:test";
import assert from "node:assert/strict";
import { choiceScore, generateStudentPassword, shuffled } from "./logic.js";

const question = { marks: 3, options: [
  { id: "a", correct: true }, { id: "b", correct: false }, { id: "c", correct: true }
] };
test("multiple choice awards marks for the complete selection", () => {
  assert.equal(choiceScore(question, { selected: ["c", "a"] }, 0.5), 3);
  assert.equal(choiceScore(question, { selected: ["a"] }, 0.5), -0.5);
});
test("unanswered questions receive zero marks", () => {
  assert.equal(choiceScore(question, { selected: [] }, 1), 0);
});
test("repeated selections do not change a score", () => {
  assert.equal(choiceScore(question, { selected: ["a", "a", "c"] }, 1), 3);
});
test("shuffle preserves the input and its elements", () => {
  const input = [1, 2, 3, 4, 5];
  assert.deepEqual(shuffled(input).sort(), input);
  assert.deepEqual(input, [1, 2, 3, 4, 5]);
});
test("generated student password has 8 alphanumeric characters", () => {
  const password = generateStudentPassword();
  assert.equal(password.length, 8);
  assert.match(password, /^[A-Za-z0-9]{8}$/);
});
