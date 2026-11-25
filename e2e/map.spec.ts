import { expect, test } from "@playwright/test";

test("loads the map and plays the timeline without errors", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await expect(page.locator("body[data-ready=true]")).toBeAttached({ timeout: 30_000 });
  await expect(page.locator("canvas")).toBeVisible();
  await expect(page.getByText("Image taken 26 January 1992")).toBeVisible();

  await page.getByLabel("Timeline").fill("17");
  await expect(page.getByRole("heading", { name: "Troops secure the airstrip" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Play" })).toBeVisible();
  await expect(page.locator(".marker.active")).toHaveText("Baidoa airstrip");

  await page.getByLabel("Timeline").fill("19");
  await expect(page.getByText("Image taken 20 January 1993")).toBeVisible();
  expect(errors).toEqual([]);
});
