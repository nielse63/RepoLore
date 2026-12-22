"use client";

import { useAreaMapInspector } from "@/components/lore-shell/AreaMapFrame";
import { MAJOR_AREAS_PAGE_SIZE } from "@/components/lore-shell/major-areas-page-size";
import { PaginatedList } from "@/components/lore-shell/PaginatedList";
import { CertaintyBadge } from "@/components/ui/CertaintyBadge";
import { cn } from "@/lib/cn";
import { formatAreaLabel, formatPath } from "@/lib/format-path";
import type { StructuralArea } from "@/lore/model";
import { classifySystem } from "@/lore/system-classification";

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="flex gap-1">
      <dt>{label}</dt>
      <dd className="font-medium text-foreground">{value}</dd>
    </div>
  );
}

/**
 * Architecture's "Explore an area" inventory (GitHub issue #86): every
 * Major Area, in `rankMajorAreas` order, below the map. Selecting a row
 * opens the same inspector a map node does. Each row shows the area's
 * probable responsibility when evidence supports one — never a label made up from
 * its name — its path, the `classifySystem` role marked Inferred, and the
 * counts its rank comes from, so the order stays explainable from the page
 * (GitHub issue #48).
 */
export function AreaInventory({
  areas,
  projectNames,
  storageKey,
}: {
  /** Already ranked with `rankMajorAreas`. */
  areas: StructuralArea[];
  /** Each area's project name, only when there's more than one project. */
  projectNames?: Record<string, string>;
  storageKey: string;
}) {
  const { inspector } = useAreaMapInspector();
  const selectedId = inspector.open ? inspector.selectedId : undefined;

  return (
    <PaginatedList
      items={areas.map((area) => {
        const selected = area.id === selectedId;
        return (
          <li
            key={area.id}
            className={cn(
              "flex flex-col gap-2 px-6 py-4 sm:flex-row sm:items-start",
              selected && "bg-wash"
            )}
          >
            <div className="min-w-0 flex-1">
              <button
                type="button"
                aria-current={selected ? "true" : undefined}
                onClick={(event) =>
                  inspector.select(area.id, event.currentTarget)
                }
                className="flex flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span className="text-sm font-semibold text-primary hover:underline">
                  {formatAreaLabel(area.name)}
                </span>
                <span className="font-mono text-xs text-muted [overflow-wrap:anywhere]">
                  {formatPath(area.name)}
                </span>
              </button>
              {projectNames?.[area.projectId] && (
                <p className="mt-1 text-xs text-muted">
                  In {projectNames[area.projectId]}
                </p>
              )}
              {area.responsibility && (
                <p className="mt-1 text-sm text-foreground">
                  {area.responsibility}
                </p>
              )}
              <dl className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                <Count
                  label="Depends on"
                  value={area.directDependencyIds.length}
                />
                <Count
                  label="Imported by"
                  value={area.directDependentIds.length}
                />
                <Count label="Entry points" value={area.entryPointIds.length} />
              </dl>
            </div>
            <span className="flex shrink-0 items-center gap-1.5 text-xs text-muted">
              {classifySystem(area)}
              <CertaintyBadge certainty="inferred" />
            </span>
          </li>
        );
      })}
      pageSize={MAJOR_AREAS_PAGE_SIZE}
      storageKey={storageKey}
      emptyState={
        <li className="px-6 py-4 text-sm text-muted">
          No structural areas were detected.
        </li>
      }
    />
  );
}
