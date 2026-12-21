import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { expect, test } from "./coverage";

/**
 * Automated accessibility coverage: an axe-core scan of every public page
 * against WCAG 2.0/2.1/2.2 Level A and AA rules, once per color scheme since
 * `globals.css` has a `prefers-color-scheme: dark` palette (contrast differs
 * between them). Automated rules catch only a subset of WCAG failures —
 * keyboard flows and screen-reader wording still need manual review.
 *
 * The Lore pages read the already-persisted `completed` run for the pinned
 * fixture `nielse63/repo-lore-ts-react-app-fixture` (needs `DATABASE_URL`,
 * not `GITHUB_TOKEN`), like `systems.spec.ts`; `src` is one of its Major
 * Area slugs there.
 */

const WCAG_TAGS = [
  "wcag2a",
  "wcag2aa",
  "wcag21a",
  "wcag21aa",
  "wcag22a",
  "wcag22aa",
];

const repoUrl = "/lore/nielse63/repo-lore-ts-react-app-fixture";

const PAGES = [
  { name: "home", path: "/" },
  { name: "explore", path: "/explore" },
  { name: "manifesto", path: "/manifesto" },
  { name: "not found", path: "/this-page-does-not-exist" },
  {
    name: "not-analyzed Lore",
    path: "/lore/nielse63/repo-lore-a11y-never-analyzed",
  },
  { name: "Lore Overview", path: repoUrl },
  { name: "Lore Architecture", path: `${repoUrl}/architecture` },
  { name: "Lore Dependencies", path: `${repoUrl}/dependencies` },
  { name: "Lore Data Flow", path: `${repoUrl}/data-flow` },
  { name: "Lore History", path: `${repoUrl}/history` },
  { name: "Lore Systems", path: `${repoUrl}/systems` },
  { name: "Lore System detail", path: `${repoUrl}/systems/src` },
];

/** The shell's on-demand surfaces (issue #84), scanned while open. */
const OPEN_STATES: {
  name: string;
  path: string;
  open: (page: Page) => Promise<void>;
}[] = [
  {
    name: "Analysis dialog",
    path: repoUrl,
    open: (page) =>
      page.getByRole("button", { name: "Analysis", exact: true }).click(),
  },
  {
    name: "Share dialog",
    path: repoUrl,
    open: (page) =>
      page.getByRole("button", { name: "Share", exact: true }).click(),
  },
  {
    name: "Overview stop inspector, full reading path",
    path: repoUrl,
    open: async (page) => {
      const startHere = page.locator("#start-here");
      await startHere
        .getByRole("button", { name: /^See the full reading path/ })
        .click();
      await startHere.getByRole("listitem").getByRole("button").first().click();
    },
  },
  {
    name: "Dependencies inspector",
    path: `${repoUrl}/dependencies`,
    open: (page) =>
      page
        .getByRole("button", { name: /^View .+ dependency details$/ })
        .first()
        .click(),
  },
  {
    // Also scans the map's dimmed nodes (issue #79) for contrast.
    name: "Area map inspector, focused",
    path: `${repoUrl}/architecture`,
    open: async (page) => {
      await page
        .locator("#area-dependency-diagram")
        .getByRole("button", { name: "utils /src/utils", exact: true })
        .click();
      await page
        .getByRole("checkbox", { name: "Focus on selected area" })
        .check();
    },
  },
];

/**
 * axe's WCAG A/AA violations, mapped to the fields that locate a failure, so
 * an assertion diff names each rule and offending selector rather than
 * dumping axe's full result objects.
 */
async function wcagViolations(page: Page) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(WCAG_TAGS)
    .analyze();
  return violations.map(({ id, impact, help, nodes }) => ({
    id,
    impact,
    help,
    targets: nodes.map((node) => node.target.join(" ")),
  }));
}

for (const colorScheme of ["light", "dark"] as const) {
  test.describe(`${colorScheme} color scheme`, () => {
    test.use({ colorScheme });

    for (const { name, path } of PAGES) {
      test(`${name} (${path}) has no detectable WCAG A/AA violations`, async ({
        page,
      }) => {
        await page.goto(path);
        expect(await wcagViolations(page)).toEqual([]);
      });
    }

    for (const { name, path, open } of OPEN_STATES) {
      test(`${name} has no detectable WCAG A/AA violations while open`, async ({
        page,
      }) => {
        await page.goto(path);
        await open(page);
        await expect(
          page.locator('[role="dialog"], #lore-inspector').first()
        ).toBeVisible();
        expect(await wcagViolations(page)).toEqual([]);
      });
    }
  });
}
