import test from "node:test";
import assert from "node:assert/strict";
import { addDaysToIso, releaseWindow } from "../src/lib/dates.js";

test("addDaysToIso traversează corect sfârșitul lunii", () => {
  assert.equal(addDaysToIso("2026-08-31", 1), "2026-09-01");
});

test("releaseWindow include exact șapte zile calendaristice", () => {
  const window = releaseWindow({
    now: new Date("2026-08-08T04:00:00Z"),
    timeZone: "Europe/Bucharest",
    days: 7
  });
  assert.deepEqual(window, { startDate: "2026-08-08", endDate: "2026-08-14" });
});
