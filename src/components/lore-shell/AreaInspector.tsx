"use client";

import { useAreaMapInspector } from "@/components/lore-shell/AreaMapFrame";
import {
  InspectorEvidence,
  ViewOnGitHubLink,
} from "@/components/lore-shell/InspectorEvidence";
import {
  LoreInspector,
  type Inspector,
} from "@/components/lore-shell/LoreInspector";
import { CertaintyBadge } from "@/components/ui/CertaintyBadge";
import { githubBlobUrl, githubTreeUrl } from "@/github/urls";
import { formatPath } from "@/lib/format-path";
import { deriveProductionAreaGraph } from "@/lore/area-diagram-layout";
import { areaNeighbors, areaReadingReason } from "@/lore/area-inspection";
import type { AreaRelationship } from "@/lore/area-relationships";
import type {
  EntityId,
  Relationship,
  SourceLocation,
  StructuralArea,
} from "@/lore/model";
import { classifySystem } from "@/lore/system-classification";
import { useMemo } from "react";
import { createPortal } from "react-dom";

function RelatedAreas({
  heading,
  areas,
  shownIds,
  onSelect,
}: {
  heading: string;
  areas: StructuralArea[];
  shownIds: Set<EntityId>;
  onSelect: (id: EntityId, trigger: HTMLElement) => void;
}) {
  return (
    <section className="mt-5">
      <h3 className="text-sm font-semibold text-foreground">
        {heading}{" "}
        <span className="font-normal text-muted">({areas.length})</span>
      </h3>
      {areas.length > 0 ? (
        <ul aria-label={heading} className="mt-2 space-y-1 text-sm">
          {areas.map((area) => (
            <li key={area.id}>
              <button
                type="button"
                onClick={(event) => onSelect(area.id, event.currentTarget)}
                className="text-left font-mono text-primary [overflow-wrap:anywhere] hover:underline"
              >
                {formatPath(area.name)}
              </button>
              {!shownIds.has(area.id) && (
                <span className="text-xs text-muted"> · not on the map</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted">None detected.</p>
      )}
    </section>
  );
}

/**
 * The inspector for a selected area (GitHub issues #79 and #86): its
 * detected responsibility and inferred role, a reason to read it built only
 * from detected counts (`areaReadingReason`), its GitHub location, what it
 * imports and what imports it — each one selects that area in turn — and
 * its evidence. The import lists come from the same production-only area
 * relationships the map's arrows do, over every area rather than just the
 * drawn subset, so a neighbor the map leaves out is listed and marked
 * rather than silently dropped.
 */
export function AreaInspector({
  inspector,
  area,
  areas,
  relationships,
  shownIds,
  owner,
  repo,
  commitSha,
}: {
  inspector: Inspector<EntityId>;
  area: StructuralArea;
  areas: StructuralArea[];
  relationships: AreaRelationship[];
  shownIds: Set<EntityId>;
  owner: string;
  repo: string;
  commitSha: string;
}) {
  const neighbors = areaNeighbors(area, areas, relationships);
  const sourceUrl = (location: SourceLocation) =>
    githubBlobUrl(owner, repo, commitSha, location);

  return (
    <LoreInspector
      inspector={inspector}
      kind="Area evidence"
      title={formatPath(area.name)}
    >
      {/* Not `area.rationale`: it restates the grouping evidence below
          (GitHub issues #10 and #52). */}
      <p className="text-sm text-foreground">
        {area.responsibility ?? "No specific responsibility detected."}
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
        <span>Role: {classifySystem(area)}</span>
        <CertaintyBadge certainty="inferred" />
        {classifySystem(area) === "Implementation area" && (
          <span>No test or tooling file convention matched.</span>
        )}
      </p>
      <section className="mt-4">
        <h3 className="text-sm font-semibold text-foreground">Why read it</h3>
        <p className="mt-1 text-sm text-muted">
          {areaReadingReason(area, neighbors)}
        </p>
        {area.gaps.length > 0 && (
          <p className="mt-1 text-sm text-muted">
            {area.gaps.length}{" "}
            {area.gaps.length === 1 ? "gap was" : "gaps were"} recorded in this
            area; the Analysis dialog lists every gap.
          </p>
        )}
      </section>
      <ViewOnGitHubLink
        href={githubTreeUrl(owner, repo, commitSha, area.location)}
      />

      <RelatedAreas
        heading="Imports"
        areas={neighbors.imports}
        shownIds={shownIds}
        onSelect={inspector.select}
      />
      <RelatedAreas
        heading="Imported by"
        areas={neighbors.importers}
        shownIds={shownIds}
        onSelect={inspector.select}
      />
      <p className="mt-3 text-xs text-muted">
        Imports between production source files resolved to a file in this
        repository; unresolved or dynamic imports are Unknown.
      </p>

      <InspectorEvidence evidence={area.evidence} sourceUrl={sourceUrl} />
    </LoreInspector>
  );
}

const NO_AREAS = new Set<EntityId>();

/**
 * Renders `AreaInspector` into the enclosing `AreaMapFrame`'s slot while
 * one of `areas` is the page's selection — whether a map node, an
 * Architecture inventory row, or an inspector's own Imports/Imported by
 * link selected it. `shownIds` are the areas the map draws; with no map,
 * there are none.
 */
export function SelectedAreaInspector({
  areas,
  relationships,
  shownIds = NO_AREAS,
  owner,
  repo,
  commitSha,
}: {
  areas: StructuralArea[];
  relationships: Relationship[];
  shownIds?: Set<EntityId>;
  owner: string;
  repo: string;
  commitSha: string;
}) {
  const { inspector, slot } = useAreaMapInspector();
  const graph = useMemo(
    () => deriveProductionAreaGraph(areas, relationships),
    [areas, relationships]
  );
  const area = inspector.open
    ? areas.find((candidate) => candidate.id === inspector.selectedId)
    : undefined;
  if (!slot || !area) return null;

  return createPortal(
    <AreaInspector
      inspector={inspector}
      area={area}
      areas={graph.productionAreas}
      relationships={graph.productionRelationships}
      shownIds={shownIds}
      owner={owner}
      repo={repo}
      commitSha={commitSha}
    />,
    slot
  );
}
