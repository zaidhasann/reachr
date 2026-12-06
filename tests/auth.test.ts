import assert from "node:assert/strict";
import { test } from "node:test";
import { safeNextPath } from "../src/lib/safe-next-path";

test("keeps sign-in redirects on the application origin", () => {
  assert.equal(safeNextPath("/tracker?status=sent"), "/tracker?status=sent");
  assert.equal(safeNextPath("//example.com"), "/");
  assert.equal(safeNextPath("/\\example.com"), "/");
  assert.equal(safeNextPath("https://example.com"), "/");
});
