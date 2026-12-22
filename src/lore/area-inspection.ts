import type { AreaRelationship } from "./area-relationships";
import type { StructuralArea } from "./model";

export interface AreaNeighbors {
  /** Areas this area imports, in `relationships` order. */
  imports: StructuralArea[];
  /** Areas that import this area, in `relationships` order. */
  importers: StructuralArea[];
}

/**
 * What a selected area imports and what imports it (GitHub issues #79 and
 * #86), from the same production-only area relationships the map's arrows
 * use, over every area rather than only the drawn subset.
 */
export function areaNeighbors(
  area: StructuralArea,
  areas: StructuralArea[],
  relationships: AreaRelationship[]
): AreaNeighbors {
  const areaById = new Map(areas.map((candidate) => [candidate.id, candidate]));
  const resolve = (ids: string[]) =>
    ids.flatMap((id) => areaById.get(id) ?? []);
  return {
    imports: resolve(
      relationships
        .filter((rel) => rel.fromAreaId === area.id)
        .map((rel) => rel.toAreaId)
    ),
    importers: resolve(
      relationships
        .filter((rel) => rel.toAreaId === area.id)
        .map((rel) => rel.fromAreaId)
    ),
  };
}

const counted = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/**
 * The inspector's "Why read it" line (GitHub issue #86): a sentence built
 * only from counts the analysis detected — the area's entry points and its
 * production imports to and from other areas — so it never names a role or
 * importance the evidence doesn't support. Until a role-labels capability
 * exists, this is the whole reason; with nothing detected, it says so
 * rather than suggesting the area doesn't matter. Entry points are counted
 * without a certainty, since some are only Inferred (the Entry Points list
 * shows each one's). A run persisted before `productionFilePaths` existed
 * has no production imports to report, which is Unknown, not "none".
 */
export function areaReadingReason(
  area: StructuralArea,
  { imports, importers }: AreaNeighbors
): string {
  const entryPoints = area.entryPointIds.length;
  const heldEntryPoints =
    entryPoints > 0
      ? `Holds ${counted(entryPoints, "entry point", "entry points")}. `
      : "";
  if (area.productionFilePaths === undefined) {
    return `${heldEntryPoints}This analysis predates the production/test file split, so its production imports are unknown; re-analyze to see them.`;
  }
  if (area.productionFilePaths.length === 0) {
    return `${heldEntryPoints}All of its files match test-file conventions, so production imports leave it out.`;
  }

  const facts = [
    importers.length > 0 &&
      `imported by ${counted(importers.length, "other area", "other areas")}`,
    entryPoints > 0 &&
      `holds ${counted(entryPoints, "entry point", "entry points")}`,
    imports.length > 0 &&
      `imports from ${counted(imports.length, "other area", "other areas")}`,
  ].filter((fact): fact is string => !!fact);

  if (facts.length === 0) {
    return "No reading reason could be derived: no entry points or production imports to or from other areas were detected here, and imports the analysis couldn't resolve wouldn't appear.";
  }
  const sentence =
    facts.length === 1
      ? facts[0]
      : `${facts.slice(0, -1).join(", ")} and ${facts.at(-1)}`;
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}.`;
}

/**
 * What a page says in place of the area map when there's none to draw. A
 * run persisted before `productionFilePaths` existed has no production
 * imports to draw at all, which is Unknown, not "not enough detected".
 */
export function noMapMessage(areas: StructuralArea[]): string {
  return areas.some((area) => area.productionFilePaths === undefined)
    ? "This analysis predates the production/test file split, so the imports between areas are unknown; re-analyze to draw the map."
    : "Not enough connected areas were detected to draw a map.";
}
