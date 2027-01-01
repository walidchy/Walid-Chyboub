import assert from "node:assert/strict";
import test from "node:test";
import { readSum } from "../demos/orbit/requests.mjs";

test("Recognize negative factors and exponents without spaces", async () => {
  assert.equal(readSum("2×-3").value, -6);
  assert.equal(readSum("2^-3").value, 0.125);
  assert.equal(readSum("8/-2").value, -4);
  assert.equal(readSum("9-2").value, 7);
});
