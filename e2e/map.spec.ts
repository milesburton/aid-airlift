import { expect, test } from "@playwright/test";
import events from "../data/events.json" with { type: "json" };

const entry = (id: string) => String(events.findIndex((e) => e.id === id));

test("loads, flies the reconstructed aircraft and labels it", async ({ page }) => {
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  await page.goto("/");
  await expect(page.locator("body[data-ready=true]")).toBeAttached({ timeout: 60_000 });
  await expect(page.locator("#stage-baidoa canvas")).toBeVisible();
  await expect(page.getByText("Image taken 26 January 1992")).toBeVisible();
  await expect(page.getByText("No flights are shown on this date.")).toBeVisible();

  await page.getByLabel("Timeline").fill(entry("flights-cut"));
  await expect(page.getByText("1 a day, 9 t each. Rate: reported.")).toBeVisible();
  await expect(page.getByText("Flight 1 of 1: approach.")).toBeVisible({ timeout: 20_000 });
  await expect(page.getByText("C-130, close view. Movement reconstructed.")).toBeVisible();
  await expect(page.getByText(/Local time 0[67]:\d\d \(reconstructed\)/)).toBeVisible();

  await page.getByLabel("Speed").selectOption("120");
  await expect(page.getByText(/Unloaded so far: 9 t/)).toBeVisible({ timeout: 60_000 });

  const arrived = (name: string) => page.getByRole("row", { name }).getByRole("cell");
  // The finished state is held for a few seconds, then playback moves on.
  await expect(arrived("Reached villages")).toHaveText("4.5 t", { timeout: 60_000 });
  await expect(arrived("Reached town kitchens")).toHaveText("4.5 t", { timeout: 1000 });
  await expect(page.getByText(/only 1\.8 to 6\.3 t/)).toBeVisible();

  await page.getByLabel("Timeline").fill(entry("flights-suspended"));
  await expect(page.getByText("No aircraft in view.")).toBeVisible();
  await expect(page.locator(".marker.active")).toHaveText("Baidoa airstrip");

  await page.getByLabel("Timeline").fill(entry("convoy-ambush"));
  await expect(page.getByRole("heading", { name: "Convoy ambushed", exact: true })).toBeVisible();
  await expect(page.getByText(/Local time 1[78]:\d\d \(reconstructed\)/)).toBeVisible();
  await expect(page.getByText("Taken: 8 of about 30 trucks. Reached town: 22.")).toBeVisible({
    timeout: 60_000,
  });

  await page.getByLabel("Timeline").fill(entry("battle-mogadishu"));
  await expect(page.getByText("Part 2: escalation, combat and withdrawal")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Mogadishu, Somalia" })).toBeVisible();
  await expect(page.getByText("Image taken 17 August 1993")).toBeVisible();
  await expect(page.locator(".marker.active")).toHaveText("Raid target");
  await expect(page.getByText("This did not happen within the area shown.")).toBeHidden();
  await expect(page.getByLabel("Follow the aircraft")).toBeHidden();
  await expect(page.getByLabel("Airfield (present day)")).toBeVisible();

  await expect(page.getByText("Key moment 1 of 10")).toBeVisible();
  await expect(page.locator(".marker.craft", { hasText: "Super 61" })).toBeVisible();
  const closeView = page.locator("#stage-mogadishu .close-up");
  await expect(closeView).toBeVisible();
  await expect(closeView).toContainText("Super 61, Black Hawk, close view");
  expect((await closeView.boundingBox())?.height).toBeGreaterThan(150);
  await expect(page.getByText(/3 October, 15:\d\d \(reconstructed\)/)).toBeVisible();
  const crash = page.locator("#stage-mogadishu .marker", { hasText: "First crash" });
  await expect(crash).toBeHidden();
  await page.getByLabel("Speed").selectOption("120");
  await expect(page.getByRole("heading", { name: "Super 61 is shot down" })).toBeVisible({
    timeout: 60_000,
  });
  await expect(crash).toBeVisible();

  await page.getByLabel("Timeline").fill(entry("flights-cut"));
  await expect(page.getByRole("heading", { name: "Baidoa, Somalia" })).toBeVisible();
  await expect(page.getByLabel("Follow the aircraft")).toBeVisible();
  expect(errors).toEqual([]);
});
