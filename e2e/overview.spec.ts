import type { Page } from "@playwright/test";
import { expect, test } from "./coverage";

/**
 * The Overview as a short orientation (GitHub issue #85): a map, the first
 * three Start Here items with their evidence in the shared inspector, and
 * contextual blocks that render only for a real finding. Reads the runs `npm
 * run seed:e2e` persists (needs `DATABASE_URL`, not `GITHUB_TOKEN`): the
 * pinned `ts-react-app` fixture (a six-step path of files), this
 * repository's own tree (a seven-step path of areas, then a test), and the
 * local-only `python-only` (two entry points importing one module) and
 * `js-partial` (one unresolved import) fixtures.
 */

const fixtureUrl = "/lore/nielse63/repo-lore-ts-react-app-fixture";
const repoLoreUrl = "/lore/nielse63/RepoLore";
const pythonUrl = "/lore/nielse63/repo-lore-python-only-fixture";
const partialUrl = "/lore/nielse63/repo-lore-js-partial-fixture";

const startHere = (page: Page) => page.locator("#start-here");
const stops = (page: Page) =>
  startHere(page).getByRole("listitem").getByRole("button");
const inspector = (page: Page) => page.locator("#lore-inspector");

test("shows the map, then three stops, and none of the inventories that live on other pages", async ({
  page,
}) => {
  await page.goto(fixtureUrl);

  await expect(page.getByRole("main").getByRole("heading")).toHaveText([
    "Start with the big picture.",
    "How the pieces connect",
    "Your first three stops",
  ]);
  await expect(page.locator(".react-flow__node")).toHaveCount(3);
  await expect(stops(page)).toHaveCount(3);

  for (const id of ["major-areas", "entry-points", "gaps"]) {
    await expect(page.locator(`#${id}`)).toHaveCount(0);
  }

  await page.getByRole("link", { name: "Explore the architecture" }).click();
  await expect(page).toHaveURL(`${fixtureUrl}/architecture`);
});

test("each stop gives its path and one reason, without the evidence behind it", async ({
  page,
}) => {
  await page.goto(fixtureUrl);

  await expect(stops(page)).toHaveText([
    /\/src\/index\.tsx.*This is likely where the system starts executing/,
    /\/src\/App\.tsx.*A module directly depended on by 'src\/index\.tsx'/,
    /\/src\/components\/Header\.tsx.*A module directly depended on by 'src\/App\.tsx'/,
  ]);
  await expect(page.getByRole("main")).not.toContainText("imports from");
  // Detected is the norm and goes unmarked; weaker certainty is shown.
  await expect(startHere(page)).not.toContainText("Detected");
});

test("selecting a stop opens the inspector with its evidence, once, and returns focus on close", async ({
  page,
}) => {
  await page.goto(fixtureUrl);
  await expect(inspector(page)).toHaveCount(0);

  const stop = stops(page).nth(1);
  await stop.click();
  const panel = inspector(page);
  await expect(panel.getByRole("heading", { level: 2 })).toHaveText(
    "/src/App.tsx"
  );
  await expect(
    panel.getByRole("link", { name: /View on GitHub/ })
  ).toHaveAttribute(
    "href",
    "https://github.com/nielse63/repo-lore-ts-react-app-fixture/blob/50857b9860ee568f54a6707098761857932ab02f/src/App.tsx"
  );
  // The evidence sentence is on the page exactly once (issue #52).
  await expect(page.getByText(/'src\/index\.tsx' imports from/)).toHaveCount(1);
  await expect(panel).toContainText("'src/index.tsx' imports from '@/App'");

  // A file isn't an area on the map, so the map neither selects nor dims.
  await expect(
    page.locator('#area-dependency-diagram button[aria-pressed="true"]')
  ).toHaveCount(0);
  for (const edge of await page.locator(".react-flow__edge-path").all()) {
    await expect(edge).toHaveCSS("opacity", "1");
  }

  // One inspector: selecting an area replaces the stop.
  await page
    .locator("#area-dependency-diagram")
    .getByRole("button", { name: "utils /src/utils", exact: true })
    .click();
  await expect(panel).toHaveCount(1);
  await expect(panel.getByRole("heading", { level: 2 })).toHaveText(
    "/src/utils"
  );
  await stop.click();
  await expect(panel.getByRole("heading", { level: 2 })).toHaveText(
    "/src/App.tsx"
  );

  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(stop).toBeFocused();
});

test("the rest of the reading path stays reachable", async ({ page }) => {
  await page.goto(fixtureUrl);

  await startHere(page)
    .getByRole("button", { name: "See the full reading path (6 stops)" })
    .click();
  await expect(stops(page)).toHaveCount(6);
  await expect(stops(page).nth(5)).toContainText("/src/utils/format.ts");
  await stops(page).nth(5).click();
  await expect(inspector(page).getByRole("heading", { level: 2 })).toHaveText(
    "/src/utils/format.ts"
  );

  await startHere(page)
    .getByRole("button", { name: "Show only the first three" })
    .click();
  await expect(stops(page)).toHaveCount(3);
});

test("a path of three or fewer says how many stops it has and offers no full path", async ({
  page,
}) => {
  await page.goto(pythonUrl);
  await expect(
    page.getByRole("heading", { name: "Your first two stops" })
  ).toBeVisible();
  await expect(stops(page)).toHaveCount(2);
  await expect(
    page.getByRole("button", { name: /full reading path/ })
  ).toHaveCount(0);
});

test("area stops say how the area connects, and the grouping caveat is stated once", async ({
  page,
}) => {
  await page.goto(repoLoreUrl);

  await expect(stops(page)).toHaveCount(3);
  for (const stop of await stops(page).all()) {
    await expect(stop).toContainText("Inferred");
    await expect(stop).toContainText(
      /Production code imports \d+ other major areas?; imported by \d+\./
    );
  }
  // Every area's stored rationale repeats the caveat (issue #10).
  await expect(page.getByText(/no declared workspace/)).toHaveCount(0);
  const caveat = /Each area is a directory of source files/;
  await expect(page.getByText(caveat)).toHaveCount(1);
  await page.getByText("How areas are grouped").click();
  await expect(page.getByText(caveat)).toBeVisible();

  // The counts are the ones the map's own inspector lists.
  const stop = stops(page).first();
  const [, path] = (await stop.innerText()).match(/(\/src\S*)/)!;
  const [, imports, importers] = (await stop.innerText()).match(
    /imports (\d+) other major areas?; imported by (\d+)\./
  )!;
  await page.getByRole("button", { name: "Show all areas" }).click();
  await page
    .locator(`#area-dependency-diagram button[title="${path}"]`)
    .click();
  for (const [name, count] of [
    ["Imports", imports],
    ["Imported by", importers],
  ]) {
    await expect(
      inspector(page)
        .getByRole("list", { name, exact: true })
        .getByRole("listitem")
    ).toHaveCount(Number(count));
  }
  // The area inspector states the caveat in its evidence only.
  await expect(inspector(page).getByText(/no declared workspace/)).toHaveCount(
    1
  );
});

test("names a module that two entry points share, with both imports as evidence", async ({
  page,
}) => {
  await page.goto(pythonUrl);

  const block = page.getByRole("region", {
    name: "Two ways into the same logic",
  });
  await expect(block).toContainText(
    "/pyonly/__init__.py and /pyonly/cli.py both import /pyonly/core.py."
  );
  await block.getByRole("button", { name: /^Inspect/ }).click();
  await expect(inspector(page).getByRole("heading", { level: 2 })).toHaveText(
    "/pyonly/core.py"
  );
  await expect(inspector(page)).toContainText(
    "Imported directly by 2 detected entry files."
  );
  await expect(
    inspector(page)
      .getByRole("list", { name: "Evidence" })
      .getByRole("listitem")
  ).toHaveCount(2);
});

test("shows the gaps that limit this view, and opens the analysis limits", async ({
  page,
}) => {
  await page.goto(partialUrl);

  const block = page.getByRole("region", {
    name: "What this view cannot tell you",
  });
  await expect(block).toContainText(
    "Could not resolve relative import './greeting' in 'index.js'"
  );
  await expect(block).toContainText("Unknown");
  const open = block.getByRole("button", { name: "View analysis limits" });
  await open.click();
  const dialog = page.getByRole("dialog", { name: "Analysis details" });
  await expect(
    dialog.getByRole("list", { name: "Recorded gaps" })
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();

  // The partial warning leads to the same gaps.
  await page
    .locator("#partial-understanding-card")
    .getByRole("button", { name: "View gaps" })
    .click();
  await expect(dialog).toBeVisible();
});

test("says so when there are too few connected areas to draw a map", async ({
  page,
}) => {
  await page.goto(partialUrl);
  await expect(page.locator("#how-areas-connect")).toContainText(
    "Not enough connected areas were detected to draw a map."
  );
  await expect(page.locator(".react-flow")).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Explore the architecture" })
  ).toBeVisible();
});

test("the contextual blocks are left out when there's nothing to report", async ({
  page,
}) => {
  // No entry points share a module, and no gaps were recorded.
  await page.goto(fixtureUrl);
  await expect(startHere(page)).toBeVisible();
  await expect(page.getByText(/ways into the same logic/)).toHaveCount(0);
  await expect(page.getByText("What this view cannot tell you")).toHaveCount(0);

  // Every recorded gap is about which file a test covers.
  await page.goto(repoLoreUrl);
  await expect(startHere(page)).toBeVisible();
  await expect(page.getByText("What this view cannot tell you")).toHaveCount(0);
});

test("one note says what's detected and what's inferred", async ({ page }) => {
  await page.goto(fixtureUrl);
  await expect(
    page.getByText(
      "Source-backed relationships. Area groupings and the choice of starting points are inferred."
    )
  ).toHaveCount(1);
});

test("on a phone, a stop opens as a sheet and the page doesn't scroll sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto(repoLoreUrl);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth
    )
  ).toBe(true);

  const stop = stops(page).first();
  await stop.click();
  await expect(inspector(page)).toHaveRole("dialog");
  await inspector(page)
    .getByRole("button", { name: "Close inspector" })
    .click();
  await expect(stop).toBeFocused();
});
