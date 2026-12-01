import { describe, expect, it } from "vitest";
import { formatDate, formatMonthYear, toDateInputValue, toLocalDateValue } from "./date";

describe("date helpers", () => {
  const lateEvening = new Date("2024-03-09T23:30:00.000Z");

  it("formats in UTC regardless of the machine timezone", () => {
    expect(formatDate(lateEvening)).toBe("9 Mar 2024");
    expect(formatDate(new Date("2024-01-01T00:00:00.000Z"))).toBe("1 Jan 2024");
  });

  it("formats a YYYY-MM-DD calendar date as month and year, independent of timezone", () => {
    expect(formatMonthYear("2024-03-01")).toBe("Mar 2024");
    expect(formatMonthYear("2021-12-31")).toBe("Dec 2021");
  });

  it("produces the YYYY-MM-DD value a date input expects, in UTC", () => {
    expect(toDateInputValue(lateEvening)).toBe("2024-03-09");
    expect(toDateInputValue(new Date("2024-03-09T12:00:00.000Z"))).toBe("2024-03-09");
  });

  it("produces the calendar date in the machine timezone", () => {
    expect(toLocalDateValue(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
  });
});
