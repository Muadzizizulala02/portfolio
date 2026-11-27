const CELL = 10;
const STEP = 13;
const WEEKS = 30;
const LEVELS = [0, 1, 2, 3, 4] as const;

function mockLevel(week: number, day: number): number {
  const wave = (week * 7 + day * 3 + ((week * day) % 5)) % 11;
  return wave < 4 ? 0 : Math.min(4, wave - 4);
}

function LevelCell({ level, x = 0 }: { level: number; x?: number }) {
  return <rect className="contribution-cell" data-level={level} x={x} width={CELL} height={CELL} rx={2} />;
}

export function ContributionSample() {
  return (
    <div className="flex flex-col gap-3">
      <svg
        role="img"
        aria-label="Mock contribution graph"
        viewBox={`0 0 ${WEEKS * STEP - (STEP - CELL)} ${7 * STEP - (STEP - CELL)}`}
        className="contribution-graph h-auto w-full"
      >
        {Array.from({ length: WEEKS }, (_, week) =>
          Array.from({ length: 7 }, (_, day) => (
            <g key={`${week}-${day}`} transform={`translate(${week * STEP} ${day * STEP})`}>
              <LevelCell level={mockLevel(week, day)} />
            </g>
          )),
        )}
      </svg>
      <div className="flex items-center gap-2 text-xs text-muted">
        <span>Less</span>
        <svg viewBox={`0 0 ${LEVELS.length * STEP} ${CELL}`} className="h-3" aria-hidden="true">
          {LEVELS.map((level) => (
            <LevelCell key={level} level={level} x={level * STEP} />
          ))}
        </svg>
        <span>More</span>
      </div>
      <ul className="flex flex-wrap gap-4 font-mono text-xs text-muted">
        {LEVELS.map((level) => (
          <li key={level} className="flex items-center gap-1.5">
            <svg viewBox={`0 0 ${CELL} ${CELL}`} className="size-4" aria-hidden="true">
              <LevelCell level={level} />
            </svg>
            level {level}
          </li>
        ))}
      </ul>
    </div>
  );
}
