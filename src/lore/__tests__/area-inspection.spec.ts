import {
  areaNeighbors,
  areaReadingReason,
  noMapMessage,
} from "../area-inspection";
import type { AreaRelationship } from "../area-relationships";
import type { StructuralArea } from "../model";

const area = (
  id: string,
  {
    entryPoints = 0,
    productionFiles = 1,
  }: { entryPoints?: number; productionFiles?: number } = {}
) =>
  ({
    id,
    name: id,
    location: { filePath: id },
    entryPointIds: Array.from({ length: entryPoints }, (_, i) => `e${i}`),
    productionFilePaths: Array.from(
      { length: productionFiles },
      (_, i) => `${id}/f${i}.ts`
    ),
  }) as StructuralArea;

const edge = (from: string, to: string) =>
  ({ fromAreaId: from, toAreaId: to }) as AreaRelationship;

const neighbors = (imports: number, importers: number) => ({
  imports: Array.from({ length: imports }, (_, i) => area(`i${i}`)),
  importers: Array.from({ length: importers }, (_, i) => area(`r${i}`)),
});

describe("areaNeighbors", () => {
  const src = area("src");
  const utils = area("src/utils");
  const components = area("src/components");
  const areas = [src, utils, components];

  it("splits relationships into what the area imports and what imports it", () => {
    const result = areaNeighbors(utils, areas, [
      edge("src", "src/components"),
      edge("src/components", "src/utils"),
      edge("src/utils", "src"),
    ]);
    expect(result.imports).toEqual([src]);
    expect(result.importers).toEqual([components]);
  });

  it("drops a relationship to an area that isn't in the list", () => {
    expect(areaNeighbors(src, areas, [edge("src", "gone")]).imports).toEqual(
      []
    );
  });

  it("is empty for an area with no relationships", () => {
    expect(areaNeighbors(src, areas, [])).toEqual({
      imports: [],
      importers: [],
    });
  });
});

describe("areaReadingReason", () => {
  it("states each detected count, importers first", () => {
    expect(
      areaReadingReason(area("lib", { entryPoints: 2 }), neighbors(1, 4))
    ).toBe(
      "Imported by 4 other areas, holds 2 entry points and imports from 1 other area."
    );
  });

  it("states a single fact on its own", () => {
    expect(areaReadingReason(area("lib"), neighbors(0, 1))).toBe(
      "Imported by 1 other area."
    );
    expect(
      areaReadingReason(area("bin", { entryPoints: 1 }), neighbors(0, 0))
    ).toBe("Holds 1 entry point.");
  });

  it("says nothing was detected rather than implying the area doesn't matter", () => {
    const reason = areaReadingReason(area("lib"), neighbors(0, 0));
    expect(reason).toMatch(
      /^No reading reason could be derived: no entry points/
    );
    expect(reason).toContain("couldn't resolve");
  });

  it("explains why an area with no production files has no imports", () => {
    expect(
      areaReadingReason(area("tests", { productionFiles: 0 }), neighbors(0, 0))
    ).toBe(
      "All of its files match test-file conventions, so production imports leave it out."
    );
    expect(
      areaReadingReason(
        area("tests", { productionFiles: 0, entryPoints: 1 }),
        neighbors(0, 0)
      )
    ).toMatch(/^Holds 1 entry point\. All of its files/);
  });

  it("calls a persisted area without productionFilePaths unknown, not test-only", () => {
    const legacy = { ...area("lib"), productionFilePaths: undefined };
    expect(
      areaReadingReason(legacy as unknown as StructuralArea, neighbors(0, 0))
    ).toBe(
      "This analysis predates the production/test file split, so its production imports are unknown; re-analyze to see them."
    );
  });
});

describe("noMapMessage", () => {
  it("says not enough connected areas were detected", () => {
    expect(noMapMessage([area("src"), area("lib")])).toBe(
      "Not enough connected areas were detected to draw a map."
    );
  });

  it("calls the imports unknown for a run without productionFilePaths", () => {
    const legacy = {
      ...area("lib"),
      productionFilePaths: undefined,
    } as unknown as StructuralArea;
    expect(noMapMessage([area("src"), legacy])).toMatch(
      /^This analysis predates the production\/test file split/
    );
  });
});
