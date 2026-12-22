import { AreaDependencyDiagram } from "@/components/lore-shell/AreaDependencyDiagram";
import { LoreStatusLine } from "@/components/lore-shell/LoreStatusLine";
import {
  AnalysisLimitsBlock,
  OverviewStops,
  SharedDependencyBlock,
} from "@/components/lore-shell/OverviewFindings";
import { PartialUnderstandingCard } from "@/components/lore-shell/PartialUnderstandingCard";
import { StaleAnalysisCard } from "@/components/lore-shell/StaleAnalysisCard";
import { CertaintyBadge } from "@/components/ui/CertaintyBadge";
import { SourceLink } from "@/components/ui/SourceLink";
import { githubBlobUrl } from "@/github/urls";
import { isAnalysisStale } from "@/helpers";
import { listItemKey } from "@/lib/list-item-key";
import { deriveProductionAreaDiagramLayout } from "@/lore/area-diagram-layout";
import { type AtAGlancePart, buildAtAGlance } from "@/lore/at-a-glance";
import { noMapMessage } from "@/lore/area-inspection";
import { majorAreasOf } from "@/lore/major-areas";
import type { Lore, SourceLocation } from "@/lore/model";
import {
  findSharedDependency,
  overviewGaps,
  overviewStops,
} from "@/lore/overview";
import { ArrowUpRight } from "lucide-react";
import Link from "next/link";

/** Gaps quoted in "What this view cannot tell you"; the rest are counted. */
const MAX_QUOTED_GAPS = 2;

function AtAGlancePartView({
  part,
  sourceUrl,
}: {
  part: AtAGlancePart;
  sourceUrl: (location: SourceLocation) => string;
}) {
  switch (part.type) {
    case "text":
      return <span>{part.text}</span>;
    case "strong":
      return <strong className="font-semibold">{part.text}</strong>;
    case "certainty":
      return <CertaintyBadge certainty={part.certainty} />;
    case "location":
      return (
        <span className="inline-flex max-w-full align-middle">
          <SourceLink location={part.location} sourceUrl={sourceUrl} />
        </span>
      );
    case "group":
      return (
        <span data-project-clause className="block">
          {part.parts.map((child, i) => (
            <AtAGlancePartView
              key={listItemKey(i)}
              part={child}
              sourceUrl={sourceUrl}
            />
          ))}
        </span>
      );
    case "anchor":
      // Not `Link`: a client-side navigation scrolls to the section before
      // Architecture's fit-to-screen lists above it shrink, and so lands past
      // it. A page load keeps the section in place.
      return (
        <a
          href={part.href}
          className="font-medium text-primary hover:underline"
        >
          {part.text}
        </a>
      );
  }
}

/**
 * The Overview as a short orientation (GitHub issue #85): what the
 * repository is, how its areas connect, and three places to start. The full
 * inventories (Major Areas, Entry Points) live on Architecture and every gap
 * in the Analysis dialog; the last two blocks render only when the Lore has
 * a finding for them.
 */
export function OverviewContent({ lore }: { lore: Lore }) {
  const { repository, commitSha, status, analyzedAt } = lore.snapshot;
  const { owner, name: repo } = repository;
  const snapshot = { owner, repo, commitSha };
  const sourceUrl = (location: SourceLocation) =>
    githubBlobUrl(owner, repo, commitSha, location);

  const majorAreas = majorAreasOf(lore.structuralAreas);
  const hasMap =
    deriveProductionAreaDiagramLayout(majorAreas, lore.relationships) !== null;
  const shared = findSharedDependency(lore);
  const gaps = overviewGaps(lore);
  const unquotedGaps = gaps.length - MAX_QUOTED_GAPS;

  return (
    <div className="flex max-w-4xl flex-col gap-8">
      <section id="overview-header">
        <p className="text-2xs font-medium uppercase tracking-widest text-primary [overflow-wrap:anywhere]">
          {repo}, oriented
        </p>
        <h1 className="mt-1.5 font-serif text-4xl font-semibold text-foreground">
          Start with the big picture.
        </h1>
        {repository.description && (
          <p className="mt-2 text-base text-muted">{repository.description}</p>
        )}
        {/* A partial run's warning comes before the summary it qualifies. */}
        {status !== "completed" && (
          <div className="mt-4">
            <PartialUnderstandingCard gapsCount={lore.gaps.length} />
          </div>
        )}
        <section
          id="at-a-glance"
          aria-label="At a glance"
          className="mt-3 space-y-1 text-sm leading-7 text-foreground"
        >
          {buildAtAGlance(lore).map((line) => (
            <p key={line.id} data-line={line.id}>
              {line.parts.map((part, i) => (
                <AtAGlancePartView
                  key={listItemKey(i)}
                  part={part}
                  sourceUrl={sourceUrl}
                />
              ))}
            </p>
          ))}
        </section>
        <LoreStatusLine />
      </section>

      {isAnalysisStale(analyzedAt) && (
        <StaleAnalysisCard analyzedAt={analyzedAt} />
      )}

      <section id="how-areas-connect">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-2xl text-foreground">
            How the pieces connect
          </h2>
          <Link
            href={`/lore/${owner}/${repo}/architecture`}
            className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-1.5 text-sm font-medium text-foreground hover:bg-border/30"
          >
            Explore the architecture
            <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        {hasMap ? (
          <AreaDependencyDiagram
            areas={majorAreas}
            relationships={lore.relationships}
            owner={owner}
            repo={repo}
            commitSha={commitSha}
          />
        ) : (
          <p className="text-sm text-muted">{noMapMessage(majorAreas)}</p>
        )}
        {majorAreas.length > 0 && (
          <details className="mt-3 text-xs text-muted">
            <summary className="cursor-pointer text-primary">
              How areas are grouped
            </summary>
            <p className="mt-2">
              Each area is a directory of source files. Repo Lore doesn&apos;t
              read workspace or package boundaries.
            </p>
          </details>
        )}
      </section>

      <OverviewStops stops={overviewStops(lore)} snapshot={snapshot} />

      {(shared || gaps.length > 0) && (
        <div className="grid gap-x-7 gap-y-5 sm:grid-cols-2">
          {shared && (
            <SharedDependencyBlock shared={shared} snapshot={snapshot} />
          )}
          {gaps.length > 0 && (
            <AnalysisLimitsBlock>
              <ul className="mt-2 space-y-2">
                {gaps.slice(0, MAX_QUOTED_GAPS).map((gap, i) => (
                  <li key={listItemKey(i)}>
                    <CertaintyBadge certainty={gap.certainty} />{" "}
                    {gap.description}
                  </li>
                ))}
              </ul>
              {unquotedGaps > 0 && (
                <p className="mt-2">
                  {unquotedGaps} more{" "}
                  {unquotedGaps === 1 ? "gap limits" : "gaps limit"} what this
                  view shows.
                </p>
              )}
            </AnalysisLimitsBlock>
          )}
        </div>
      )}

      <p className="border-t border-border pt-4 text-xs text-muted">
        Source-backed relationships. Area groupings and the choice of starting
        points are inferred.
      </p>
    </div>
  );
}
