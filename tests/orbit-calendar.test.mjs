import assert from "node:assert/strict";
import test from "node:test";
import { readDay } from "../demos/orbit/requests.mjs";

test("Interpret hyphenated French relative dates correctly", async () => {
  assert.equal(readDay("après-demain"), 2);
  assert.equal(readDay("avant-hier"), -2);
  assert.equal(readDay("après demain"), 2);
  assert.equal(readDay("demain"), 1);
});
