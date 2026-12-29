import { test } from "node:test";
import assert from "node:assert/strict";
import { studentImportRow } from "./student-import.js";

test("student import accepts common spreadsheet headings and preserves text identifiers", () => {
  assert.deepEqual(studentImportRow({
    "Register No.": "00123", "Student Name": "  Sample Student ", "Phone Number": "0987654321", Department: "CSE"
  }), {
    registerNumber: "00123", name: "Sample Student", phone: "0987654321", department: "CSE", college: "", email: undefined
  });
});
test("student import accepts existing column names", () => {
  const row = studentImportRow({ registerNumber: "A01", name: "Example", phone: 1234567890, department: "HR",
    college: "Example College", email: "example@example.test" });
  assert.equal(row.registerNumber, "A01");
  assert.equal(row.phone, "1234567890");
  assert.equal(row.email, "example@example.test");
});
