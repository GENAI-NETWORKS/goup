import { randomInt } from "node:crypto";

const PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";

export function generateStudentPassword(length = 8) {
  let password = "";
  for (let i = 0; i < length; i++) password += PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)];
  return password;
}

export function choiceScore(
  snapshot: { options: { id: string; correct: boolean }[]; marks: number },
  response: { selected: string[] }, negative: number
) {
  const expected = snapshot.options.filter(o => o.correct).map(o => o.id).sort();
  const actual = [...new Set(response.selected)].sort();
  if (!actual.length) return 0;
  return expected.length === actual.length && expected.every((v, i) => v === actual[i])
    ? snapshot.marks : -negative;
}
export function shuffled<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
