import { expect, test } from "./coverage";

/**
 * The home page, `/explore`, and the sitemap list each repository's latest
 * run, and must not read the stored results of the runs it superseded
 * (GitHub issue #107). `npm run seed:e2e` gives `nielse63/RepoLore` 200 older
 * runs, each with a result as large as the latest one's but with no entry
 * points and the description "Superseded run".
 */

const loreUrl = "/lore/nielse63/RepoLore";

/**
 * Reading all 200 superseded results takes well over a second; the latest
 * runs' facts alone take milliseconds. The fastest of several requests is
 * compared, so a busy machine doesn't fail the test.
 */
const MAX_RESPONSE_MS = 500;

for (const path of ["/", "/explore", "/sitemap.xml"]) {
  test(`${path} stays fast when a repository has many superseded runs`, async ({
    request,
  }) => {
    const durations: number[] = [];
    for (let i = 0; i < 5; i++) {
      const start = performance.now();
      const response = await request.get(path);
      expect(await response.text()).toContain(loreUrl);
      durations.push(performance.now() - start);
    }
    expect(Math.min(...durations)).toBeLessThan(MAX_RESPONSE_MS);
  });
}

test("/explore shows the latest run's entry points and description, not a superseded run's", async ({
  page,
}) => {
  await page.goto("/explore");
  const card = page
    .getByRole("main")
    .getByRole("link", { name: /nielse63\/RepoLore/ });
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("evidence-backed mental model");
  await expect(card).not.toContainText("Superseded run");
  const listed = (await card.textContent())?.match(/(\d+) entry points?/)?.[1];
  expect(Number(listed)).toBeGreaterThan(0);

  // The Overview counts entry points from the run's full result.
  await page.goto(loreUrl);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute(
    "content",
    new RegExp(`: ${listed} probable entry points?`)
  );
});
