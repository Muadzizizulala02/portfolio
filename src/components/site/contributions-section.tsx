import { ContributionGraph } from "@/features/github/components/contribution-graph";
import { getContributionCalendar } from "@/features/github/contributions";
import { Section } from "./section";

// Matches the graph's viewBox for 53 weeks (53 * 13 - 3 by 7 * 13 - 3) so nothing shifts on load.
const GRAPH_ASPECT = "aspect-[686/88]";

// The calendar is read here only to skip an empty heading; the graph's own read of the same
// request is served from the Next data cache, so GitHub is called once per revalidate window.
export async function ContributionsSection({ username }: { username: string }) {
  const calendar = await getContributionCalendar(username);
  if (!calendar) return null;
  return (
    <Section id="contributions" title="GitHub activity">
      <ContributionGraph username={username} />
    </Section>
  );
}

export function ContributionsFallback() {
  return (
    <div className="border-t pt-10">
      <div
        aria-hidden="true"
        className={`contribution-graph ${GRAPH_ASPECT} w-full rounded-md bg-surface`}
      />
    </div>
  );
}
