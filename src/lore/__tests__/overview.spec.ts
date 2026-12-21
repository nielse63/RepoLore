import type {
  EntryPoint,
  Evidence,
  Gap,
  Lore,
  Recommendation,
  Relationship,
  StructuralArea,
} from "../model";
import { findSharedDependency, overviewGaps, overviewStops } from "../overview";

const evidence = (description: string): Evidence => ({
  kind: "import-statement",
  certainty: "detected",
  description,
});

const item = (overrides: Partial<Recommendation> = {}): Recommendation => ({
  id: "start-here-1",
  order: 1,
  location: { filePath: "src/index.ts" },
  whatItRepresents: "Application bootstrap entry point",
  rationale: "This is likely where the system starts executing.",
  certainty: "detected",
  evidence: [evidence("calls createRoot")],
  ...overrides,
});

const area = (name: string, files: string[]): StructuralArea => ({
  id: `area:${name}`,
  projectId: "js-ts",
  name,
  location: { filePath: name },
  rationale: `Groups files under '${name}'; no declared workspace, package, or source-root boundary was found, so files are grouped by directory.`,
  importantLocations: [],
  entryPointIds: [],
  directDependencyIds: [],
  directDependentIds: [],
  testRelationshipIds: [],
  evidence: [],
  gaps: [],
  productionFilePaths: files,
});

const imports = (
  fromId: string,
  toId: string,
  certainty: Relationship["certainty"] = "detected"
): Relationship => ({
  id: `${fromId}->${toId}`,
  kind: "depends-on",
  fromId,
  toId,
  certainty,
  evidence: [evidence(`'${fromId}' imports '${toId}'`)],
});

const entry = (
  filePath: string,
  kind: EntryPoint["kind"] = "route",
  certainty: EntryPoint["certainty"] = "detected"
): EntryPoint => ({
  id: `${kind}:${filePath}`,
  kind,
  location: { filePath },
  certainty,
  evidence: [],
});

const lore = (overrides: Partial<Lore>) =>
  ({
    structuralAreas: [],
    entryPoints: [],
    relationships: [],
    startHere: [],
    gaps: [],
    ...overrides,
  }) as Lore;

describe("overviewStops", () => {
  it("gives the rationale as the reason when the evidence doesn't repeat it", () => {
    const [stop] = overviewStops(lore({ startHere: [item()] }));
    expect(stop).toMatchObject({
      id: "start-here-1",
      isArea: false,
      reason: "This is likely where the system starts executing.",
      evidence: [{ description: "calls createRoot" }],
    });
  });

  it("gives what the stop represents when its rationale is its evidence (issue #52)", () => {
    const sentence = "'index.js' imports from './lib/axios.js'.";
    const [stop] = overviewStops(
      lore({
        startHere: [
          item({
            whatItRepresents: "A module directly depended on by 'index.js'",
            rationale: sentence,
            evidence: [evidence(sentence)],
          }),
        ],
      })
    );
    expect(stop.reason).toBe("A module directly depended on by 'index.js'");
    expect(stop.evidence).toHaveLength(1);
  });

  it("gives an area's production imports and importers instead of the grouping caveat (issue #10)", () => {
    const structuralAreas = [
      area("src/app", ["src/app/a.ts"]),
      area("src/lib", ["src/lib/b.ts"]),
      area("src/db", ["src/db/c.ts"]),
      area("docs", ["docs/d.ts"]),
    ];
    const stops = overviewStops(
      lore({
        structuralAreas,
        relationships: [
          imports("src/app/a.ts", "src/lib/b.ts"),
          imports("src/app/a.ts", "src/db/c.ts"),
          imports("src/lib/b.ts", "src/db/c.ts"),
          // A test file isn't in productionFilePaths, so it doesn't count.
          imports("src/lib/__tests__/b.test.ts", "src/app/a.ts"),
        ],
        startHere: structuralAreas.map((a, i) =>
          item({
            id: `start-here-${i + 1}`,
            location: a.location,
            rationale: a.rationale,
          })
        ),
      })
    );
    expect(stops.map((stop) => [stop.isArea, stop.reason])).toEqual([
      [true, "Production code imports 2 other major areas; imported by 0."],
      [true, "Production code imports 1 other major area; imported by 1."],
      [true, "Production code imports 0 other major areas; imported by 2."],
      [
        true,
        "No production imports to or from other major areas were detected.",
      ],
    ]);
  });

  it("doesn't give one language's area counts for another's at the same path (ADR-0007)", () => {
    const js = area("src", ["src/a.ts"]);
    const python = {
      ...area("src", ["src/a.py"]),
      id: "area:python:src",
      projectId: "python",
      rationale: "Groups 9 source file(s) under 'src'.",
    };
    const stopFor = (structuralAreas: StructuralArea[]) =>
      overviewStops(
        lore({
          structuralAreas: [...structuralAreas, area("lib", ["lib/b.ts"])],
          relationships: [imports("src/a.ts", "lib/b.ts")],
          startHere: [
            item({
              location: js.location,
              whatItRepresents: "Primary structural area: 'src'",
              rationale: js.rationale,
            }),
          ],
        })
      )[0];
    expect(stopFor([js, python]).reason).toBe(
      "Production code imports 1 other major area; imported by 0."
    );
    expect(stopFor([js, { ...python, rationale: js.rationale }])).toMatchObject(
      { isArea: true, reason: "Primary structural area: 'src'" }
    );
  });

  it("gives no counts for an analysis stored before productionFilePaths existed", () => {
    const old = (name: string) =>
      ({
        ...area(name, []),
        productionFilePaths: undefined,
      }) as unknown as StructuralArea;
    const [stop] = overviewStops(
      lore({
        structuralAreas: [old("src"), old("lib")],
        relationships: [imports("src/a.ts", "lib/b.ts")],
        startHere: [
          item({
            location: { filePath: "src" },
            whatItRepresents: "Primary structural area: 'src'",
            rationale: area("src", []).rationale,
          }),
        ],
      })
    );
    expect(stop).toMatchObject({
      isArea: true,
      reason: "Primary structural area: 'src'",
    });
  });

  it("describes the root area, which no map or list includes, as root files", () => {
    const [stop] = overviewStops(
      lore({
        structuralAreas: [area(".", ["index.js"])],
        startHere: [item({ location: { filePath: "." } })],
      })
    );
    expect(stop).toMatchObject({
      isArea: true,
      reason: "Source files at the repository root, outside any directory.",
    });
  });
});

describe("findSharedDependency", () => {
  it("picks the file most entry points import, with those imports as evidence", () => {
    const shared = findSharedDependency(
      lore({
        entryPoints: [entry("a.ts"), entry("b.ts"), entry("c.ts")],
        relationships: [
          imports("a.ts", "few.ts"),
          imports("b.ts", "few.ts"),
          imports("c.ts", "most.ts"),
          imports("b.ts", "most.ts"),
          imports("a.ts", "most.ts"),
        ],
      })
    );
    expect(shared).toEqual({
      filePath: "most.ts",
      entryFilePaths: ["a.ts", "b.ts", "c.ts"],
      evidence: ["a.ts", "b.ts", "c.ts"].map((file) =>
        evidence(`'${file}' imports 'most.ts'`)
      ),
    });
  });

  it("breaks ties by path, whatever order relationships are stored in", () => {
    const shared = findSharedDependency(
      lore({
        entryPoints: [entry("a.ts"), entry("b.ts")],
        relationships: ["z.ts", "m.ts"].flatMap((to) => [
          imports("a.ts", to),
          imports("b.ts", to),
        ]),
      })
    );
    expect(shared?.filePath).toBe("m.ts");
  });

  it.each<[string, Partial<Lore>]>([
    [
      "only one entry point imports it",
      {
        entryPoints: [entry("a.ts"), entry("b.ts")],
        relationships: [imports("a.ts", "x.ts"), imports("other.ts", "x.ts")],
      },
    ],
    [
      "one file is two kinds of entry point",
      {
        entryPoints: [entry("a.ts", "library"), entry("a.ts", "public-export")],
        relationships: [imports("a.ts", "x.ts")],
      },
    ],
    [
      "the second importer is a test or a UI event handler",
      {
        entryPoints: [
          entry("a.ts"),
          entry("a.test.ts", "test"),
          entry("Button.tsx", "ui-event"),
        ],
        relationships: ["a.ts", "a.test.ts", "Button.tsx"].map((from) =>
          imports(from, "x.ts")
        ),
      },
    ],
    [
      "an entry point or an import isn't detected",
      {
        entryPoints: [
          entry("a.ts"),
          entry("b.ts", "runtime", "inferred"),
          entry("c.ts"),
        ],
        relationships: [
          imports("a.ts", "x.ts"),
          imports("b.ts", "x.ts"),
          imports("c.ts", "x.ts", "inferred"),
        ],
      },
    ],
    [
      "the shared file is itself an entry point",
      {
        entryPoints: [entry("a.ts"), entry("b.ts"), entry("c.ts")],
        relationships: [imports("a.ts", "c.ts"), imports("b.ts", "c.ts")],
      },
    ],
  ])("reports nothing when %s", (_, overrides) => {
    expect(findSharedDependency(lore(overrides))).toBeNull();
  });
});

describe("overviewGaps", () => {
  const gap = (description: string, filePath?: string): Gap => ({
    certainty: "unknown",
    description,
    location: filePath ? { filePath } : undefined,
  });

  it("keeps gaps that can hide imports or source, and drops those in test files", () => {
    const gaps = [
      gap("unresolved import", "src/a.ts"),
      gap("unresolved root import", "index.js"),
      gap("unparseable config", "packages/web/tsconfig.json"),
      gap("unparseable config", "packages/web/.babelrc"),
      gap("computed alias", "webpack.config.cjs"),
      gap("skipped tarball entries"),
      gap("no test subject", "src/__tests__/a.test.ts"),
    ];
    const result = overviewGaps(
      lore({
        gaps,
        structuralAreas: [area("src", ["src/a.ts"]), area(".", ["index.js"])],
      })
    );
    expect(result).toEqual(gaps.slice(0, 6));
  });

  it("keeps every gap of an analysis stored before productionFilePaths existed", () => {
    const old = { ...area("src", []), productionFilePaths: undefined };
    expect(
      overviewGaps(
        lore({
          gaps: [gap("unresolved import", "src/a.ts")],
          structuralAreas: [old as unknown as StructuralArea],
        })
      )
    ).toHaveLength(1);
  });
});
