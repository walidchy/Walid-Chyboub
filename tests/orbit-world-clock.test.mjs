import assert from "node:assert/strict";
import test from "node:test";
import { readPlace } from "../demos/orbit/requests.mjs";

test("Resolve Melbourne and Australian regional time zones before the country default", async () => {
  for (const city of ["Melbourne","Perth","Brisbane","Adelaide","Darwin","Sydney"]) {
    const query = readPlace("What time is it in " + city + ", Australia?");
    assert.equal(query.zone, "Australia/" + city);
    assert.equal(query.place, city);
    assert.doesNotThrow(() => new Intl.DateTimeFormat("en", {timeZone:query.zone}));
  }
});
