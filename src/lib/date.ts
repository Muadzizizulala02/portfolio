const displayFormat = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const monthYearFormat = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function formatDate(date: Date): string {
  return displayFormat.format(date);
}

export function formatMonthYear(calendarDate: string): string {
  return monthYearFormat.format(new Date(`${calendarDate}T00:00:00Z`));
}

export function toDateInputValue(date: Date): string {
  return date.toISOString().slice(0, 10);
}

// The Owner's own calendar day: toDateInputValue would give yesterday east of UTC after midnight.
export function toLocalDateValue(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}
