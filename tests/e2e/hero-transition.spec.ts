import { expect, test } from "@playwright/test";
import { blockApiWrites } from "./helpers";

for (const screen of [
  { name: "phone", width: 375, height: 812 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "phone-landscape", width: 812, height: 375 },
  { name: "short-laptop", width: 1366, height: 657 },
  { name: "desktop", width: 1440, height: 900 },
  { name: "owner-desktop", width: 1920, height: 1030 },
]) {
  test(`hero copy follows the dominant photo during transitions at ${screen.name}`, async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== "desktop");
    await page.setViewportSize({ width: screen.width, height: screen.height });
    await blockApiWrites(page);
    await page.goto("/", { waitUntil: "load" });
    await expect(page.locator(".home-hero [data-slide-index='0'] img")).toBeVisible();

    const dots = page.locator(".home-hero button[aria-label^='Show slide']");
    const count = await dots.count();
    expect(count).toBeGreaterThan(1);

    for (let target = 1; target <= count; target++) {
      await dots.nth(target % count).click();
      const mismatches: string[] = [];
      for (let elapsed = 200; elapsed <= 2000; elapsed += 200) {
        await page.waitForTimeout(200);
        const frame = await page.evaluate(() => {
          const slides = [...document.querySelectorAll<HTMLElement>(".home-hero [data-slide-index]")];
          const dominant = slides
            .map((slide) => ({ index: Number(slide.dataset.slideIndex), opacity: Number(getComputedStyle(slide).opacity) }))
            .sort((a, b) => b.opacity - a.opacity)[0];
          const copy = document.querySelector<HTMLElement>(".home-hero [data-copy-slide]");
          return { dominant, copyIndex: Number(copy?.dataset.copySlide) };
        });
        if (frame.dominant.opacity > 0.55 && frame.copyIndex !== frame.dominant.index) {
          mismatches.push(`${elapsed}ms: photo ${frame.dominant.index}, copy ${frame.copyIndex}`);
        }
      }
      expect(mismatches, `transition to slide ${target % count} at ${screen.name}`).toEqual([]);
    }
  });
}

test("reduced-motion slide change updates photo and copy together", async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await blockApiWrites(page);
  await page.goto("/", { waitUntil: "load" });
  await page.locator(".home-hero button[aria-label='Show slide 2']").click();
  await expect(page.locator(".home-hero [data-copy-slide='1']")).toBeVisible();
  await expect(page.locator(".home-hero [data-slide-index='1']")).toHaveCSS("opacity", "1");
});
