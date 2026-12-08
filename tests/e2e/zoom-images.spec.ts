import { expect, test } from "@playwright/test";

// A 1.25 device scale at these CSS widths reproduces common browser/display
// zoom combinations without depending on a particular operating system.
test.use({ deviceScaleFactor: 1.25 });

test.beforeEach(async ({ page }, testInfo) => {
  if (testInfo.project.name !== "webkit") return;
  // WebKit upgrades localhost assets to HTTPS when this production CSP is present.
  await page.route("**/*", async (route) => {
    if (!route.request().isNavigationRequest()) return route.continue();
    const response = await route.fetch();
    const headers = response.headers();
    headers["content-security-policy"] = headers["content-security-policy"]?.replace(/;?\s*upgrade-insecure-requests\s*;?/i, ";") ?? "";
    await route.fulfill({ response, headers });
  });
});

const cases = [
  { route: "/leadership", width: 754, alt: "Govinda Prem Prabhu" },
  { route: "/leadership", width: 960, alt: "Umapati Prabhu" },
  { route: "/", width: 754, alt: "HKTC Nairobi" },
  { route: "/", width: 960, alt: "Srila Prabhupada" },
  { route: "/media", width: 1152, alt: "Archival group photograph of Srila Prabhupada seated among devotees outside a Nairobi building" },
  { route: "/projects/thika-farm", width: 1152, alt: "A cow standing beside her calf in the goshala" },
  { route: "/srila-prabhupada", width: 1536, alt: "Srila Prabhupada leading public kirtan" },
  { route: "/", width: 1152, alt: "Ratha Yatra devotees in Nairobi carrying a Hare Krishna sign" },
  { route: "/projects/food-for-life", width: 960, alt: "Food distribution" },
] as const;

for (const { route, width, alt } of cases) {
  test(`${route} selects a sharp ${alt} image at ${width}px`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop" && (testInfo.project.name !== "webkit" || route !== "/leadership"), "Run the full matrix in Chromium and Leadership on WebKit.");
    await page.setViewportSize({ width, height: 900 });
    await page.goto(route);
    const image = page.getByAltText(alt, { exact: true }).first();
    await image.scrollIntoViewIfNeeded();
    await expect(image).toBeVisible();
    await expect.poll(async () => image.evaluate((element: HTMLImageElement) => {
      if (!element.complete || !element.naturalWidth) return 0;
      const selectedWidth = Number(new URL(element.currentSrc).searchParams.get("w"));
      return selectedWidth / (element.getBoundingClientRect().width * devicePixelRatio);
    })).toBeGreaterThanOrEqual(0.8);
    const horizontalOverflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(horizontalOverflow).toBeLessThanOrEqual(1);
  });
}

test("Leadership heading stays within a zoomed MacBook viewport", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "webkit", "MacBook rendering check.");
  await page.setViewportSize({ width: 1152, height: 720 });
  await page.goto("/leadership");
  const heading = page.getByRole("heading", { name: /departments led by devotee leadership/i });
  await heading.scrollIntoViewIfNeeded();
  const box = await heading.boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(1152);
});
