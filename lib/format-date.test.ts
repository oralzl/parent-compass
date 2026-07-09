import assert from "node:assert/strict";
import test from "node:test";

import { formatLogDate } from "./format-date";

test("formatLogDate includes the year for recorded raw log timestamps", () => {
  const formatted = formatLogDate(Date.parse("2026-03-26T12:00:00+08:00"));

  assert.match(formatted, /2026/);
});

test("formatLogDate keeps the empty timestamp fallback", () => {
  assert.equal(formatLogDate(null), "未记录时间");
});
