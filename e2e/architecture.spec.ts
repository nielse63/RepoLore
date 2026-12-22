import type { Page } from "@playwright/test";
import { expect, test } from "./coverage";

/**
 * The Architecture page, map first (GitHub issue #86): the repository map,
 * then the "Explore an area" inventory whose rows open the same area
 * inspector as the map's nodes, then the Entry Points and Test
 * Relationships lists. Reads the persisted runs for the pinned fixture
 * `nielse63/repo-lore-ts-react-app-fixture` — three areas in one chain,
 * `/src` -> `/src/components` -> `/src/utils`, with `/src` holding the
 * fixture's one bootstrap entry point — and `nielse63/RepoLore` (this
 * repository's own tree) for a multi-page inventory and a tests-only area.
 * Both are written by `npm run seed:e2e`; needs `DATABASE_URL`, not
 * `GITHUB_TOKEN`.
 */

const fixtureUrl = "/lore/nielse63/repo-lore-ts-react-app-fixture";
const repoLoreUrl = "/lore/nielse63/RepoLore";

const inspector = (page: Page) => page.locator("#lore-inspector");
const inventory = (page: Page) => page.locator("#explore-areas");

/** The inventory's area rows, not its pagination controls. */
const inventoryRows = (page: Page) => inventory(page).locator("li:has(dl)");

/** An area's accessible name, as its row and map node give it. */
const areaName = (path: string) => ({
  name: `${path.split("/").at(-1)} ${path}`,
  exact: true,
});

const inventoryButton = (page: Page, path: string) =>
  inventory(page).getByRole("button", areaName(path));

const inventoryRow = (page: Page, path: string) =>
  inventoryRows(page).filter({
    has: page.getByRole("button", areaName(path)),
  });

const mapNode = (page: Page, path: string) =>
  page
    .locator("#area-dependency-diagram .react-flow")
    .getByRole("button", areaName(path));

test("puts the map above the inventory and drops the sections that moved elsewhere", async ({
  page,
}) => {
  await page.goto(`${fixtureUrl}/architecture`);

  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Follow the connections."
  );
  await expect(
    page.getByRole("main").getByRole("heading", { level: 2 })
  ).toHaveText([
    "Repository map",
    "Explore an area",
    "Entry Points",
    "Test Relationships",
  ]);
  await expect(
    page.locator("#repository-map #area-dependency-diagram .react-flow")
  ).toBeVisible();

  // The connection table, the inline Gaps list and the per-project card
  // are gone: the inspector, the Analysis dialog and its evidence sources
  // cover them.
  for (const removed of ["#component-connections", "#gaps"]) {
    await expect(page.locator(removed)).toHaveCount(0);
  }
  await expect(page.getByRole("heading", { name: "Major Areas" })).toHaveCount(
    0
  );
});

test("each inventory row shows its path, detected responsibility, inferred role and ranking counts", async ({
  page,
}) => {
  await page.goto(`${fixtureUrl}/architecture`);
  await expect(inventory(page)).toContainText(
    "Role labels are inferred from file conventions"
  );
  await expect(inventory(page)).toContainText(
    "Row counts include imports from test and root-level files"
  );

  // Ranked by relationships, then entry points (issue #48).
  await expect(inventoryRows(page).getByRole("button")).toHaveText([
    "components/src/components",
    "src/src",
    "utils/src/utils",
  ]);

  const components = inventoryRow(page, "/src/components");
  await expect(components).toContainText("Presentational React components");
  await expect(components).toContainText("Implementation area");
  await expect(components).toContainText("Inferred");
  await expect(components).toContainText("Depends on1");
  await expect(components).toContainText("Imported by1");

  // No responsibility was detected, so none is shown — not one guessed
  // from the name.
  const utils = inventoryRow(page, "/src/utils");
  await expect(utils.locator("p")).toHaveCount(0);
  await expect(utils).toContainText("Entry points0");
});

test("selecting an inventory row opens the area inspector and marks the map node", async ({
  page,
}) => {
  await page.goto(`${fixtureUrl}/architecture`);
  const row = inventoryButton(page, "/src");
  await expect(inspector(page)).toHaveCount(0);

  await row.click();

  await expect(row).toHaveAttribute("aria-current", "true");
  await expect(mapNode(page, "/src")).toHaveAttribute("aria-pressed", "true");
  await expect(inspector(page).getByRole("heading", { level: 2 })).toHaveText(
    "/src"
  );
  await expect(inspector(page)).toContainText("Role: Implementation area");
  await expect(inspector(page)).toContainText(
    "No test or tooling file convention matched."
  );
  await expect(inspector(page)).toContainText(
    "Holds 1 entry point and imports from 1 other area."
  );
  await expect(
    inspector(page).getByRole("link", { name: /View on GitHub/ })
  ).toHaveAttribute(
    "href",
    /github\.com\/nielse63\/repo-lore-ts-react-app-fixture\/tree\/[0-9a-f]{40}\/src$/
  );
  // Evidence links are pinned to the analyzed commit too.
  const sha = await page.locator("#status-line code").getAttribute("title");
  const evidenceLinks = inspector(page)
    .getByRole("list", { name: "Evidence" })
    .getByRole("link");
  await expect(evidenceLinks.first()).toHaveAttribute(
    "href",
    new RegExp(`/(blob|tree)/${sha}/`)
  );

  // Closing restores focus to the row that opened it.
  await page.keyboard.press("Escape");
  await expect(inspector(page)).toHaveCount(0);
  await expect(row).toBeFocused();
  await expect(row).not.toHaveAttribute("aria-current");
});

test("Imports and Imported by select that area in turn", async ({ page }) => {
  await page.goto(`${fixtureUrl}/architecture`);
  await inventoryButton(page, "/src/utils").click();

  const heading = inspector(page).getByRole("heading", { level: 2 });
  await expect(heading).toHaveText("/src/utils");
  await expect(inspector(page)).toContainText("Imported by 1 other area.");
  await expect(inspector(page)).toContainText("Imports (0)");

  await inspector(page)
    .getByRole("list", { name: "Imported by" })
    .getByRole("button", { name: "/src/components" })
    .click();

  await expect(heading).toHaveText("/src/components");
  await expect(inspector(page)).toContainText(
    "Imported by 1 other area and imports from 1 other area."
  );
  await expect(inventoryButton(page, "/src/components")).toHaveAttribute(
    "aria-current",
    "true"
  );
  await expect(mapNode(page, "/src/components")).toHaveAttribute(
    "aria-pressed",
    "true"
  );

  await inspector(page)
    .getByRole("list", { name: "Imports" })
    .getByRole("button", { name: "/src/utils" })
    .click();
  await expect(heading).toHaveText("/src/utils");
});

test("the anchors other pages link to still resolve", async ({ page }) => {
  await page.goto(`${fixtureUrl}/architecture`);
  for (const anchor of [
    "#area-dependency-diagram",
    "#explore-areas",
    "#entry-points",
    "#test-relationships",
  ]) {
    await expect(page.locator(anchor)).toHaveCount(1);
  }
  await expect(
    page.locator("#entry-points").getByRole("listitem")
  ).toContainText([/Bootstrap \/src\/index\.tsx/]);
});

test("the inventory is paginated and remembers its page", async ({ page }) => {
  await page.goto(`${repoLoreUrl}/architecture`);
  const nav = inventory(page).getByRole("navigation", { name: "Pagination" });
  const firstPage = await inventoryRows(page)
    .getByRole("button")
    .allTextContents();
  expect(firstPage).toHaveLength(6);

  await nav.getByRole("button", { name: "Go to next page" }).click();
  await expect(nav.locator('[aria-current="page"]')).toHaveText("2");
  const secondPage = await inventoryRows(page)
    .getByRole("button")
    .allTextContents();
  expect(secondPage.some((name) => firstPage.includes(name))).toBe(false);

  await page.reload();
  await expect(nav.locator('[aria-current="page"]')).toHaveText("2");
});

test("a tests-only area opens its inspector and says why it has no imports", async ({
  page,
}) => {
  await page.goto(`${repoLoreUrl}/architecture`);
  const nav = inventory(page).getByRole("navigation", { name: "Pagination" });
  const e2e = inventoryButton(page, "/e2e");
  // Tests are ranked last, so walk forward to its page.
  while (!(await e2e.isVisible())) {
    await nav.getByRole("button", { name: "Go to next page" }).click();
  }
  await expect(inventoryRow(page, "/e2e")).toContainText(
    "Tests / test support"
  );

  await e2e.click();

  await expect(inspector(page).getByRole("heading", { level: 2 })).toHaveText(
    "/e2e"
  );
  await expect(inspector(page)).toContainText("Role: Tests / test support");
  await expect(inspector(page)).toContainText(
    "All of its files match test-file conventions, so production imports leave it out."
  );
});
