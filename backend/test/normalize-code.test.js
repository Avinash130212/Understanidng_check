import test from "node:test";
import assert from "node:assert/strict";
import { normalizePastedCode } from "../../shared/normalize-code.js";

test("turns literal newline escapes from a single-line paste into real lines", () => {
  const escaped = "int main() {\\n  printf(\"hi\");\\n  return 0;\\n}";
  assert.equal(normalizePastedCode(escaped), "int main() {\n  printf(\"hi\");\n  return 0;\n}");
});

test("leaves escape sequences inside string literals alone", () => {
  const code = "printf(\"a\\nb\"); printf(\"c\\nd\");";
  assert.equal(normalizePastedCode(code), code);
});

test("leaves code that already has real newlines alone", () => {
  const code = "line one\nprintf(\"a\\nb\");\nline three";
  assert.equal(normalizePastedCode(code), code);
});

test("converts literal tabs outside strings", () => {
  assert.equal(normalizePastedCode("if (ok) {\\n\\treturn 1;\\n}"), "if (ok) {\n  return 1;\n}");
});
