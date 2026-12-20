import { deriveProductionAreaGraph } from "./area-diagram-layout";
import { majorAreasOf } from "./major-areas";
import type {
  CertaintyCategory,
  EntityId,
  EntryPoint,
  Evidence,
  Gap,
  Lore,
  SourceLocation,
} from "./model";

/** How many Start Here items the Overview shows before the full path. */
export const FIRST_STOPS = 3;

/** One Start Here item as the Overview presents it (GitHub issue #85). */
export interface OverviewStop {
  id: EntityId;
  location: SourceLocation;
  /** A structural area (a directory) rather than a file. */
  isArea: boolean;
  /** What the location appears to be, e.g. "Command-line entry point". */
  represents: string;
  /** The one reason to open it, never a sentence its evidence repeats. */
  reason: string;
  certainty: CertaintyCategory;
  evidence: Evidence[];
}

/**
 * Start Here with one reason per item. The stored rationale is used unless
 * the page would then say the same thing twice:
 *
 * - A dependency or test step's rationale is copied from its first evidence
 *   entry (GitHub issue #52), which the inspector shows, so the reason is
 *   what the step represents.
 * - Every area's rationale repeats the same directory-grouping caveat
 *   (GitHub issue #10), so the reason is how the area connects, counted from
 *   the same production imports the map draws.
 */
export function overviewStops(lore: Lore): OverviewStop[] {
  const { productionRelationships } = deriveProductionAreaGraph(
    majorAreasOf(lore.structuralAreas),
    lore.relationships
  );

  // Analyses stored before `productionFilePaths` existed have no production
  // graph, so they can't say whether an area connects: no counts are given.
  const countsKnown = lore.structuralAreas.every(
    (area) => area.productionFilePaths
  );

  const areaReason = (areaId: EntityId, name: string, fallback: string) => {
    if (name === ".") {
      return "Source files at the repository root, outside any directory.";
    }
    if (!countsKnown) return fallback;
    const imports = productionRelationships.filter(
      (rel) => rel.fromAreaId === areaId
    ).length;
    const importers = productionRelationships.filter(
      (rel) => rel.toAreaId === areaId
    ).length;
    return imports + importers === 0
      ? "No production imports to or from other major areas were detected."
      : `Production code imports ${imports} other major ${imports === 1 ? "area" : "areas"}; imported by ${importers}.`;
  };

  return lore.startHere.map((item) => {
    // A mixed-language repository can have one area per language at the same
    // path (ADR-0007), and the item doesn't say whose it is. Its rationale is
    // copied from its area; if that's still ambiguous, no counts are given.
    const atPath = lore.structuralAreas.filter(
      (area) => area.location.filePath === item.location.filePath
    );
    const matches =
      atPath.length > 1
        ? atPath.filter((area) => area.rationale === item.rationale)
        : atPath;
    const area = matches.length === 1 ? matches[0] : undefined;
    const repeatsEvidence = item.evidence.some(
      (evidence) => evidence.description === item.rationale
    );
    return {
      id: item.id,
      location: item.location,
      isArea: atPath.length > 0,
      represents: item.whatItRepresents,
      reason: area
        ? areaReason(area.id, area.name, item.whatItRepresents)
        : atPath.length > 0 || repeatsEvidence
          ? item.whatItRepresents
          : item.rationale,
      certainty: item.certainty,
      evidence: item.evidence,
    };
  });
}

/** A file several entry points directly import. */
export interface SharedDependency {
  filePath: string;
  /** At least two, sorted by path. */
  entryFilePaths: string[];
  /** The imports themselves, in `entryFilePaths` order. */
  evidence: Evidence[];
}

/**
 * Not ways into the system: a test exercises it from outside, and a UI event
 * is a handler inside a component file, whose imports aren't the handler's.
 */
const NOT_A_WAY_IN: ReadonlyArray<EntryPoint["kind"]> = ["test", "ui-event"];

/**
 * The file the most entry points directly import (ties by path), or `null`
 * when no two share one. Only detected entry points and imports count, so
 * the Overview can state it without hedging.
 */
export function findSharedDependency(lore: Lore): SharedDependency | null {
  const entryFiles = new Set(
    lore.entryPoints
      .filter(
        (ep) => ep.certainty === "detected" && !NOT_A_WAY_IN.includes(ep.kind)
      )
      .map((ep) => ep.location.filePath)
  );
  const importsByTarget = new Map<string, Map<string, Evidence[]>>();
  for (const { fromId, toId, certainty, evidence } of lore.relationships) {
    if (certainty !== "detected") continue;
    if (!entryFiles.has(fromId) || entryFiles.has(toId)) continue;
    const importers = importsByTarget.get(toId) ?? new Map();
    importers.set(fromId, [...(importers.get(fromId) ?? []), ...evidence]);
    importsByTarget.set(toId, importers);
  }

  const [top] = [...importsByTarget]
    .filter(([, importers]) => importers.size > 1)
    .sort(
      ([a, aImporters], [b, bImporters]) =>
        bImporters.size - aImporters.size || a.localeCompare(b, "en")
    );
  if (!top) return null;
  const [filePath, importers] = top;
  const sorted = [...importers].sort(([a], [b]) => a.localeCompare(b, "en"));
  return {
    filePath,
    entryFilePaths: sorted.map(([entryFile]) => entryFile),
    evidence: sorted.flatMap(([, evidence]) => evidence),
  };
}

/** The extensions source discovery covers; any other located gap is in a config file. */
const SOURCE_FILE = /\.(?:[jt]sx?|py)$/;

/**
 * The gaps that can hide a connection or a starting point on the Overview:
 * every gap except those in a test file (e.g. which file it covers), which
 * don't change what this page shows. The Analysis dialog lists them all.
 * Analyses stored before `productionFilePaths` existed can't tell the two
 * apart, so they keep every gap.
 */
export function overviewGaps(lore: Lore): Gap[] {
  if (lore.structuralAreas.some((area) => !area.productionFilePaths)) {
    return lore.gaps;
  }
  const productionFiles = new Set(
    lore.structuralAreas.flatMap((area) => area.productionFilePaths)
  );
  return lore.gaps.filter(
    ({ location }) =>
      !location ||
      productionFiles.has(location.filePath) ||
      !SOURCE_FILE.test(location.filePath)
  );
}
