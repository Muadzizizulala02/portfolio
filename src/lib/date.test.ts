import { describe, expect, it } from "vitest";
import { formatDate, toDateInputValue } from "./date";

describe("date helpers", () => {
  const lateEvening = new Date("2024-03-09T23:30:00.000Z");

  it("formats in UTC regardless of the machine timezone", () => {
    expect(formatDate(lateEvening)).toBe("9 Mar 2024");
    expect(formatDate(new Date("2024-01-01T00:00:00.000Z"))).toBe("1 Jan 2024");
  });

  it("produces the YYYY-MM-DD value a date input expects, in UTC", () => {
    expect(toDateInputValue(lateEvening)).toBe("2024-03-09");
    expect(toDateInputValue(new Date("2024-03-09T12:00:00.000Z"))).toBe("2024-03-09");
  });
});
