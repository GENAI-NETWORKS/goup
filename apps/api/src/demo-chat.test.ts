import test from "node:test";
import assert from "node:assert/strict";
import { demoFallback } from "./demo-chat.js";

test("requests missing demo details", () => {
  const reply = demoFallback([{ role: "user", content: "Book a free demo session" }]);
  assert.match(reply ?? "", /preferred course or domain/);
});

test("builds a confirmation from the conversation", () => {
  const reply = demoFallback([
    { role: "user", content: "Book a demo session" },
    { role: "assistant", content: "Please share your preferred course or domain, date, and time." },
    { role: "user", content: "Data Science on 2027-01-04 at 10:30 AM" }
  ]);
  assert.match(reply ?? "", /"domain":"Data Science","date":"2027-01-04","time":"10:30"/);
});

test("leaves unrelated follow-ups alone after confirmation", () => {
  assert.equal(demoFallback([
    { role: "user", content: "Book a demo session" },
    { role: "assistant", content: "Please review your requested demo details and confirm your booking." },
    { role: "user", content: "What are the fees?" }
  ]), null);
});
