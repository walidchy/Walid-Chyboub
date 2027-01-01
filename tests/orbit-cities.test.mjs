import assert from "node:assert/strict";
import test from "node:test";
import { readPlace } from "../demos/orbit/requests.mjs";

test("Give Moroccan city clock requests their own location labels", async () => {
  assert.deepEqual(readPlace("What time is it in Marrakech?"), {zone:"Africa/Casablanca",place:"Marrakech"});
  assert.equal(readPlace("Quelle heure à Essaouira ?").place, "Essaouira");
  assert.equal(readPlace("شحال الساعة فمراكش").place, "Marrakech");
});
