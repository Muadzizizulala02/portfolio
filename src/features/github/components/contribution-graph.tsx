import { formatDate } from "@/lib/date";
import { getContributionCalendar } from "../contributions";

const CELL = 10;
const STEP = 13;
const ROWS = 7;

const plural = (count: number) =>
  `${count.toLocaleString("en-US")} contribution${count === 1 ? "" : "s"}`;

function cellTitle(date: string, count: number): string {
  const when = formatDate(new Date(`${date}T00:00:00Z`));
  return `${count === 0 ? "No contributions" : plural(count)} on ${when}`;
}

export async function ContributionGraph({ username }: { username: string }) {
  const calendar = await getContributionCalendar(username);
  if (!calendar) return null;

  return (
    <svg
      role="img"
      aria-label={`${plural(calendar.total)} in the last year`}
      viewBox={`0 0 ${calendar.weeks.length * STEP - (STEP - CELL)} ${ROWS * STEP - (STEP - CELL)}`}
      className="contribution-graph h-auto w-full"
    >
      {calendar.weeks.map((week, column) =>
        week.map(({ date, count, level }) => (
          <rect
            key={date}
            className="contribution-cell"
            data-level={level}
            x={column * STEP}
            y={new Date(`${date}T00:00:00Z`).getUTCDay() * STEP}
            width={CELL}
            height={CELL}
            rx={2}
          >
            <title>{cellTitle(date, count)}</title>
          </rect>
        )),
      )}
    </svg>
  );
}
