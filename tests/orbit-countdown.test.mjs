import assert from "node:assert/strict";
import test from "node:test";
import { readFeast } from "../demos/orbit/requests.mjs";

test("Distinguish New Year’s Eve from New Year’s Day", async () => {
  assert.deepEqual(readFeast("Days until New Year's Eve?"), [12,31]);
  assert.deepEqual(readFeast("Days until New Year’s Day?"), [1,1]);
  assert.deepEqual(readFeast("Combien de jours avant le réveillon du nouvel an ?"), [12,31]);
});
