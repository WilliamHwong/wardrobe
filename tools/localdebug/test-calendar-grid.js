"use strict";

const assert = require("node:assert/strict");
const test = require("node:test");
const {
  WEEKDAY_HEADERS,
  shiftYearMonth,
  formatMonthLabel,
  buildCalendarCells,
  filterRecordsByDate
} = require("../../miniprogram/utils/calendar-grid");

test("shiftYearMonth handles year boundaries forwards and backwards", () => {
  assert.deepEqual(shiftYearMonth(2026, 12, 1), { year: 2027, month: 1 });
  assert.deepEqual(shiftYearMonth(2026, 1, -1), { year: 2025, month: 12 });
  assert.deepEqual(shiftYearMonth(2026, 6, 0), { year: 2026, month: 6 });
  assert.equal(formatMonthLabel(2026, 5), "2026年05月");
  assert.equal(WEEKDAY_HEADERS.length, 7);
});

test("buildCalendarCells builds 7-column Monday-first grid with outfit markers", () => {
  const records = [
    { id: "r1", savedAt: "2026-12-01T08:30:00Z", lookName: "温柔通勤风" },
    { id: "r2", savedAt: "2026-12-01T19:00:00Z", lookName: "晚间约会装" },
    { id: "r3", date: "2026-12-27", lookName: "周末松弛感" }
  ];

  const grid = buildCalendarCells(2026, 12, records, "2026-12-27");
  assert.equal(grid.monthLabel, "2026年12月");
  assert.equal(grid.cells.length % 7, 0);
  assert.equal(grid.loggedDays, 2);

  const dec1 = grid.cells.find((c) => c.date === "2026-12-01");
  assert.ok(dec1 && dec1.hasOutfit && dec1.count === 2 && dec1.firstLookName === "温柔通勤风");

  const dec27 = grid.cells.find((c) => c.date === "2026-12-27");
  assert.ok(dec27 && dec27.isToday && dec27.hasOutfit && dec27.count === 1);

  assert.equal(filterRecordsByDate(records, "2026-12-01").length, 2);
  assert.equal(filterRecordsByDate(records, "2026-12-02").length, 0);
});
