"use client";

import { useAreaMapInspector } from "@/components/lore-shell/AreaMapFrame";
import {
  InspectorEvidence,
  ViewOnGitHubLink,
} from "@/components/lore-shell/InspectorEvidence";
import { LoreInspector } from "@/components/lore-shell/LoreInspector";
import { useLoreShell } from "@/components/lore-shell/LoreShellContext";
import { CertaintyBadge } from "@/components/ui/CertaintyBadge";
import { githubBlobUrl, githubTreeUrl } from "@/github/urls";
import { cn } from "@/lib/cn";
import { formatPath } from "@/lib/format-path";
import type { Evidence, SourceLocation } from "@/lore/model";
import {
  FIRST_STOPS,
  type OverviewStop,
  type SharedDependency,
} from "@/lore/overview";
import { ArrowUpRight } from "lucide-react";
import { useId, useState } from "react";
import { createPortal } from "react-dom";

/** The analyzed commit that source links point at. */
interface Snapshot {
  owner: string;
  repo: string;
  commitSha: string;
}

/**
 * The inspector for a finding that isn't an area on the map, rendered into
 * the page's `AreaMapFrame` slot while it's the current selection.
 */
function FindingInspector({
  kind,
  location,
  isArea = false,
  evidence,
  snapshot: { owner, repo, commitSha },
  children,
}: {
  kind: string;
  location: SourceLocation;
  isArea?: boolean;
  evidence: Evidence[];
  snapshot: Snapshot;
  children: React.ReactNode;
}) {
  const { inspector, slot } = useAreaMapInspector();
  if (!slot) return null;
  return createPortal(
    <LoreInspector
      inspector={inspector}
      kind={kind}
      title={formatPath(location.filePath)}
    >
      {children}
      <ViewOnGitHubLink
        href={(isArea ? githubTreeUrl : githubBlobUrl)(
          owner,
          repo,
          commitSha,
          location
        )}
      />
      <InspectorEvidence
        evidence={evidence}
        sourceUrl={(source) =>
          // An area's evidence points at the directory itself.
          (source.filePath === location.filePath && isArea
            ? githubTreeUrl
            : githubBlobUrl)(owner, repo, commitSha, source)
        }
      />
    </LoreInspector>,
    slot
  );
}

const COUNT_WORDS = ["", "", "two ", "three "];

/**
 * Start Here as the Overview's first three stops (GitHub issue #85), with
 * the rest of the path one click away. Selecting a stop opens its evidence
 * in the page's inspector.
 */
export function OverviewStops({
  stops,
  snapshot,
}: {
  stops: OverviewStop[];
  snapshot: Snapshot;
}) {
  const { inspector } = useAreaMapInspector();
  const [showAll, setShowAll] = useState(false);
  const listId = useId();
  const firstCount = Math.min(stops.length, FIRST_STOPS);
  const selected = inspector.open
    ? stops.find((stop) => stop.id === inspector.selectedId)
    : undefined;

  return (
    <section id="start-here">
      <h2 className="font-serif text-2xl text-foreground">
        {firstCount === 0
          ? "Where to start"
          : `Your first ${COUNT_WORDS[firstCount]}${firstCount === 1 ? "stop" : "stops"}`}
      </h2>
      {stops.length === 0 && (
        <p className="mt-3 text-sm text-muted">
          No Start Here path could be established.
        </p>
      )}
      <ol id={listId} className="mt-1">
        {(showAll ? stops : stops.slice(0, FIRST_STOPS)).map((stop, i) => (
          <li key={stop.id} className="border-b border-border">
            <button
              type="button"
              aria-current={stop === selected ? "true" : undefined}
              onClick={(event) =>
                inspector.select(stop.id, event.currentTarget)
              }
              className={cn(
                "group grid w-full grid-cols-[1.75rem_minmax(0,1fr)_1rem] items-start gap-3 py-4 text-left focus-visible:outline-2 focus-visible:outline-primary",
                stop === selected && "bg-wash"
              )}
            >
              <span
                aria-hidden="true"
                className="grid h-7 w-7 place-items-center rounded-full bg-wash text-xs font-medium text-primary"
              >
                {i + 1}
              </span>
              <span>
                <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-mono text-sm font-semibold text-foreground [overflow-wrap:anywhere] group-hover:text-primary">
                    {formatPath(stop.location.filePath)}
                  </span>{" "}
                  {/* Detected is the norm, so only weaker certainty is
                      marked here; the inspector always shows it. */}
                  {stop.certainty !== "detected" && (
                    <CertaintyBadge certainty={stop.certainty} />
                  )}
                </span>{" "}
                <span className="mt-1 block text-sm text-muted [overflow-wrap:anywhere]">
                  {stop.reason}
                </span>
              </span>
              <ArrowUpRight
                aria-hidden="true"
                className="mt-1 h-4 w-4 text-muted group-hover:text-primary"
              />
            </button>
          </li>
        ))}
      </ol>
      {stops.length > FIRST_STOPS && (
        <button
          type="button"
          aria-expanded={showAll}
          aria-controls={listId}
          onClick={() => setShowAll(!showAll)}
          className="mt-2 py-2 text-sm font-medium text-primary hover:underline"
        >
          {showAll
            ? "Show only the first three"
            : `See the full reading path (${stops.length} stops)`}
        </button>
      )}
      {selected && (
        <FindingInspector
          kind="Starting point"
          location={selected.location}
          isArea={selected.isArea}
          evidence={selected.evidence}
          snapshot={snapshot}
        >
          <div className="flex flex-wrap items-center gap-2 text-sm text-foreground">
            <span className="min-w-0 [overflow-wrap:anywhere]">
              {selected.represents}
            </span>
            <CertaintyBadge certainty={selected.certainty} />
          </div>
        </FindingInspector>
      )}
    </section>
  );
}

function QuietBlock({
  heading,
  children,
}: {
  heading: string;
  children: React.ReactNode;
}) {
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      className="min-w-0 border-t border-border pt-4 text-sm text-muted [overflow-wrap:anywhere]"
    >
      <h2 id={headingId} className="text-sm font-semibold text-foreground">
        {heading}
      </h2>
      {children}
    </section>
  );
}

const SHARED_DEPENDENCY_ID = "shared-dependency";

/** "Two ways into the same logic": a file several entry points import. */
export function SharedDependencyBlock({
  shared,
  snapshot,
}: {
  shared: SharedDependency;
  snapshot: Snapshot;
}) {
  const { inspector } = useAreaMapInspector();
  const path = formatPath(shared.filePath);
  const count = shared.entryFilePaths.length;
  const [first, second] = shared.entryFilePaths.map(formatPath);

  return (
    <QuietBlock
      heading={`${count === 2 ? "Two" : count} ways into the same logic`}
    >
      <p className="mt-2">
        {count === 2
          ? `${first} and ${second} both import ${path}.`
          : `${first}, ${second} and ${count - 2} more detected ${count === 3 ? "entry file" : "entry files"} import ${path}.`}
      </p>
      <button
        type="button"
        onClick={(event) =>
          inspector.select(SHARED_DEPENDENCY_ID, event.currentTarget)
        }
        className="mt-2 text-left font-medium text-primary hover:underline"
      >
        Inspect {path} <span aria-hidden="true">→</span>
      </button>
      {inspector.open && inspector.selectedId === SHARED_DEPENDENCY_ID && (
        <FindingInspector
          kind="Shared dependency"
          location={{ filePath: shared.filePath }}
          evidence={shared.evidence}
          snapshot={snapshot}
        >
          <p className="text-sm text-foreground">
            Imported directly by {count} detected entry files.
          </p>
        </FindingInspector>
      )}
    </QuietBlock>
  );
}

/** Opens the Analysis dialog, which lists every recorded gap. */
export function AnalysisLimitsBlock({
  children,
}: {
  children: React.ReactNode;
}) {
  const { openDialog } = useLoreShell();
  return (
    <QuietBlock heading="What this view cannot tell you">
      {children}
      <button
        type="button"
        onClick={(event) => openDialog("analysis", event.currentTarget)}
        className="mt-2 font-medium text-primary hover:underline"
      >
        View analysis limits <span aria-hidden="true">→</span>
      </button>
    </QuietBlock>
  );
}
