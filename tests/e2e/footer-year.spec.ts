import { expect, test } from "@playwright/test";

// /about is built once per release, so only the browser can correct its year.
for (const [moment, year] of [
  ["2027-12-31T23:59:00+03:00", "2027"],
  ["2028-01-01T00:01:00+03:00", "2028"],
]) {
  test(`footer shows ${year} at ${moment}`, async ({ page }) => {
    await page.clock.setFixedTime(new Date(moment));
    await page.goto("/about");
    await expect(page.locator("footer")).toContainText(`© ${year} ISKCON Nairobi`);
  });
}
