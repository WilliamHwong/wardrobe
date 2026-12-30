"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const { shiftYearMonth, buildCalendarCells, filterRecordsByDate } = require("../../miniprogram/utils/calendar-grid");

test("buildCalendarCells handles leap-year February and empty record lists safely", () => {
  const febLeap = buildCalendarCells(2024, 2, null, "");
  const nonEmpty = febLeap.cells.filter((c) => !c.isEmpty);
  assert.equal(nonEmpty.length, 29);
  assert.equal(febLeap.loggedDays, 0);
  assert.equal(febLeap.cells.length % 7, 0);

  const febCommon = buildCalendarCells(2026, 2, [], "2026-02-14");
  assert.equal(febCommon.cells.filter((c) => !c.isEmpty).length, 28);
  assert.equal(febCommon.cells.filter((c) => c.isToday).length, 1);

  assert.throws(() => shiftYearMonth(2026, 13, 1), /INVALID_YEAR_MONTH/);
  assert.deepEqual(filterRecordsByDate([], "bad-date"), []);
});
