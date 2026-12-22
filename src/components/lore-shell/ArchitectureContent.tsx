import { AreaDependencyDiagram } from "@/components/lore-shell/AreaDependencyDiagram";
import { SelectedAreaInspector } from "@/components/lore-shell/AreaInspector";
import { AreaInventory } from "@/components/lore-shell/AreaInventory";
import { LoreStatusLine } from "@/components/lore-shell/LoreStatusLine";
import { PaginatedList } from "@/components/lore-shell/PaginatedList";
import { CertaintyBadge } from "@/components/ui/CertaintyBadge";
import { SourceLink } from "@/components/ui/SourceLink";
import { deriveProductionAreaDiagramLayout } from "@/lore/area-diagram-layout";
import {
  majorAreasOf,
  majorAreasOrderNote,
  rankMajorAreas,
} from "@/lore/major-areas";
import { countEvidence, type Lore, type SourceLocation } from "@/lore/model";
import startCase from "lodash.startcase";

export interface ArchitectureContentProps {
  lore: Lore;
  repo: string;
  sourceUrl?: (location: SourceLocation) => string;
}

/**
 * Real Architecture view (ADR-0008), map first (GitHub issue #86): the area
 * map, then the "Explore an area" inventory, whose rows open the same area
 * inspector a map node does, then the full Entry Points list the Overview
 * links to and Test Relationships. The connection table this page used to
 * carry is gone: the inspector's Imports/Imported by lists cover every
 * edge. Gaps live in the Analysis dialog, and languages/frameworks in its
 * evidence sources. Deliberately no infrastructure/data-store detection,
 * expanded framework detection, or "architectural boundaries" narrative
 * claims — see the ADR for why each was rejected for this version. The
 * map is a narrowly scoped exception to that ADR's "no diagram" decision —
 * see ADR-0009, amended by ADR-0016 and GitHub issue #79.
 */
export function ArchitectureContent({
  lore,
  repo,
  sourceUrl,
}: ArchitectureContentProps) {
  const { owner } = lore.snapshot.repository;
  const { commitSha } = lore.snapshot;
  const majorAreas = majorAreasOf(lore.structuralAreas);
  const rankedAreas = rankMajorAreas(majorAreas);
  const hasMap =
    deriveProductionAreaDiagramLayout(majorAreas, lore.relationships) !== null;
  const evidenceCount = countEvidence(lore);
  // A single-project repo's name falls back to the internal extraction
  // directory ("source") when `package.json` has none, so project names
  // only label rows when there's more than one project to distinguish.
  const projectNames =
    lore.projects.length > 1
      ? Object.fromEntries(lore.projects.map((p) => [p.id, p.name]))
      : undefined;

  return (
    <div className="flex max-w-4xl flex-col gap-10">
      <div>
        <p className="text-2xs font-medium uppercase tracking-widest text-primary">
          Architecture
        </p>
        <h1 className="mt-1.5 font-serif text-4xl font-semibold text-foreground">
          Follow the connections.
        </h1>
        <p className="mt-2 text-base text-muted">
          Explore how this repository&apos;s areas import one another. Select an
          area to see its role, imports, importers, and supporting evidence.
        </p>
        <LoreStatusLine />
        <details className="mt-4 border-t border-border pt-3 text-sm text-muted">
          <summary className="cursor-pointer text-primary">
            About this view
          </summary>
          <p className="mt-3">
            This view shows the repository&apos;s major structural areas, how
            they directly import one another, and its probable entry points, as
            analyzed on the default branch.
          </p>
          <p className="mt-2">
            It reflects only what the analyzer directly detected — it does not
            infer runtime topology, infrastructure, or system-wide behavioral
            guarantees.
          </p>
          <p className="mt-2">
            {evidenceCount.toLocaleString()}{" "}
            {evidenceCount === 1
              ? "evidence reference supports"
              : "evidence references support"}{" "}
            the areas, relationships, and entry points shown.
          </p>
        </details>
      </div>

      <section id="repository-map">
        <h2 className="mb-3 font-serif text-2xl text-foreground">
          Repository map
        </h2>
        {hasMap ? (
          <AreaDependencyDiagram
            areas={majorAreas}
            relationships={lore.relationships}
            owner={owner}
            repo={repo}
            commitSha={commitSha}
          />
        ) : (
          <>
            <p className="text-sm text-muted">
              Not enough connected areas were detected to draw a map.
            </p>
            <SelectedAreaInspector
              areas={majorAreas}
              relationships={lore.relationships}
              owner={owner}
              repo={repo}
              commitSha={commitSha}
            />
          </>
        )}
      </section>

      <section id="explore-areas">
        <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="font-serif text-2xl text-foreground">
            Explore an area
          </h2>
          <span className="text-xs text-muted">
            Role labels are inferred from file conventions
          </span>
        </div>
        {rankedAreas.length > 1 && (
          <p className="mb-3 text-sm text-muted">
            {majorAreasOrderNote(rankedAreas)}{" "}
            {/* The inspector's lists are production-only (GitHub issue #86
                integrity review), so its numbers can be lower. */}
            Row counts include imports from test and root-level files; an
            area&apos;s inspector lists imports between production files only.
          </p>
        )}
        <AreaInventory
          areas={rankedAreas}
          projectNames={projectNames}
          storageKey={`major-areas-page:${owner}/${repo}:architecture`}
        />
      </section>

      {!!lore.entryPoints.length && (
        <section id="entry-points">
          <h2 className="mb-3 font-serif text-2xl text-foreground">
            Entry Points
          </h2>
          <PaginatedList
            items={lore.entryPoints.map((ep) => (
              <li key={ep.id} className="flex items-center gap-3 px-6 py-3">
                <span className="flex-1 text-sm text-foreground">
                  <span className="font-medium">{startCase(ep.kind)}</span>{" "}
                  <SourceLink location={ep.location} sourceUrl={sourceUrl} />
                </span>
                <CertaintyBadge certainty={ep.certainty} />
              </li>
            ))}
            storageKey={`entry-points-page:${lore.snapshot.repository.owner}/${lore.snapshot.repository.name}:architecture`}
            emptyState={
              <li className="px-6 py-3 text-sm text-muted">
                No entry points detected.
              </li>
            }
          />
        </section>
      )}

      <section id="test-relationships">
        <h2 className="mb-3 font-serif text-2xl text-foreground">
          Test Relationships
        </h2>
        <PaginatedList
          items={lore.testRelationships.map((tr) => (
            <li
              key={tr.id}
              className="flex flex-wrap items-center gap-2 px-6 py-3 text-sm"
            >
              <CertaintyBadge certainty={tr.certainty} />
              <SourceLink location={tr.testLocation} sourceUrl={sourceUrl} />
              <span className="text-muted">tests</span>
              <SourceLink
                location={tr.implementationLocation}
                sourceUrl={sourceUrl}
              />
            </li>
          ))}
          storageKey={`test-relationships-page:${lore.snapshot.repository.owner}/${lore.snapshot.repository.name}:architecture`}
          emptyState={
            <li className="px-6 py-3 text-sm text-muted">
              No test relationships detected.
            </li>
          }
        />
      </section>
    </div>
  );
}
