// Pure monthly calendar grid builder & outfit lookup helpers (zero wx dependency).
"use strict";

const { toDateKey, buildMonthCalendar } = require("./outfit-calendar");

const WEEKDAY_HEADERS = ["一", "二", "三", "四", "五", "六", "日"];

function shiftYearMonth(year, month, deltaMonths) {
  const y = Number(year);
  const m = Number(month);
  const delta = Number(deltaMonths) || 0;
  if (!Number.isInteger(y) || !Number.isInteger(m) || m < 1 || m > 12) {
    throw new Error("INVALID_YEAR_MONTH");
  }
  const total = y * 12 + (m - 1) + delta;
  const nextYear = Math.floor(total / 12);
  const nextMonth = ((total % 12) + 12) % 12 + 1;
  return { year: nextYear, month: nextMonth };
}

function formatMonthLabel(year, month) {
  return `${Number(year)}年${String(Number(month)).padStart(2, "0")}月`;
}

function normalizeRecordDateKey(record) {
  if (!record || typeof record !== "object") return "";
  return toDateKey(record.date || record.savedAt || record.wornAt || record.createdAt);
}

/**
 * Builds a Monday-first 7-column calendar grid for the given month with outfit summaries per cell.
 */
function buildCalendarCells(year, month, records, todayKey) {
  const normalizedRecords = (Array.isArray(records) ? records : [])
    .filter(Boolean)
    .map((rec) => Object.assign({}, rec, { _dateKey: normalizeRecordDateKey(rec) }));

  const byDate = {};
  normalizedRecords.forEach((rec) => {
    if (!rec._dateKey) return;
    if (!byDate[rec._dateKey]) byDate[rec._dateKey] = [];
    byDate[rec._dateKey].push(rec);
  });

  const base = buildMonthCalendar(year, month, normalizedRecords.map((r) => ({ date: r._dateKey })));
  const firstWeekdaySun0 = base.days.length ? base.days[0].weekday : 0;
  // Convert Sunday=0..Saturday=6 into Monday-first leading empty count (0..6)
  const leadingEmpty = (firstWeekdaySun0 + 6) % 7;
  const todayNorm = toDateKey(todayKey);

  const cells = [];
  for (let i = 0; i < leadingEmpty; i += 1) {
    cells.push({
      key: `empty-pre-${i}`,
      isEmpty: true,
      day: "",
      date: "",
      hasOutfit: false,
      count: 0,
      isToday: false,
      firstLookName: ""
    });
  }

  base.days.forEach((dayInfo) => {
    const dayRecords = byDate[dayInfo.date] || [];
    const first = dayRecords[0] || null;
    cells.push({
      key: dayInfo.date,
      isEmpty: false,
      day: dayInfo.day,
      date: dayInfo.date,
      hasOutfit: dayRecords.length > 0,
      count: dayRecords.length,
      isToday: Boolean(todayNorm && dayInfo.date === todayNorm),
      firstLookName: first ? String(first.lookName || "").trim() : ""
    });
  });

  const remainder = cells.length % 7;
  if (remainder !== 0) {
    for (let i = 0; i < 7 - remainder; i += 1) {
      cells.push({
        key: `empty-post-${i}`,
        isEmpty: true,
        day: "",
        date: "",
        hasOutfit: false,
        count: 0,
        isToday: false,
        firstLookName: ""
      });
    }
  }

  return {
    year: base.year,
    month: base.month,
    monthLabel: formatMonthLabel(base.year, base.month),
    weekdays: WEEKDAY_HEADERS,
    cells,
    loggedDays: base.days.filter((d) => (byDate[d.date] || []).length > 0).length
  };
}

function filterRecordsByDate(records, dateKey) {
  const target = toDateKey(dateKey);
  if (!target) return [];
  return (Array.isArray(records) ? records : []).filter((rec) => normalizeRecordDateKey(rec) === target);
}

module.exports = {
  WEEKDAY_HEADERS,
  shiftYearMonth,
  formatMonthLabel,
  normalizeRecordDateKey,
  buildCalendarCells,
  filterRecordsByDate
};
