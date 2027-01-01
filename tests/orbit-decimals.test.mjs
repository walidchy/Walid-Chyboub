import assert from "node:assert/strict";
import test from "node:test";
import { readSum } from "../demos/orbit/requests.mjs";

test("Parse leading fractions and Arabic decimal separators in Orbit", async () => {
  assert.equal(readSum(".25 + .75").value, 1);
  assert.equal(readSum("٢٫٥ + ١").value, 3.5);
  assert.equal(readSum(",5 + 1").value, 1.5);
});
