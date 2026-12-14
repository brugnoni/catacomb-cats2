import { expect, test, type Page } from "@playwright/test";

const saveKey = "catacomb-cats2.progress.v1";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__CATACOMB_FAST__ = true;
    w.__CATACOMB_SEED__ = 1;
    w.__CATACOMB_CRIT__ = "off";
    w.__CATACOMB_RELICS__ = false;
    w.__CATACOMB_PATHS__ = false;
    localStorage.setItem("catacomb-cats2.lang", "en");
    localStorage.setItem("catacomb-cats2.tutorial", "skipped");
  });
});

/** A save with the given difficulty unlocked; only written when the browser has none yet. */
async function seedSave(page: Page, unlockedDifficulty?: number) {
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(value));
    },
    {
      key: saveKey,
      value: {
        version: 2,
        gold: 30,
        equipment: {},
        inventory: [],
        claimedRuns: [],
        expeditionWins: {},
        ...(unlockedDifficulty === undefined ? {} : { unlockedDifficulty }),
      },
    },
  );
}

const radio = (page: Page, name: string) =>
  page.getByRole("radio", { name: new RegExp(`^${name}`) });

test("a new save can only choose Normal, and the other two say what opens them", async ({
  page,
}) => {
  await seedSave(page);
  await page.goto("/");
  await expect(radio(page, "Normal")).toBeChecked();
  await expect(radio(page, "Hard")).toBeDisabled();
  await expect(radio(page, "Nightmare")).toBeDisabled();
  await expect(radio(page, "Hard")).toHaveAccessibleName(
    /Locked: win Normal first/,
  );
  await expect(radio(page, "Nightmare")).toHaveAccessibleName(
    /Locked: win Hard first/,
  );
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".enemies .combatant")).toHaveCount(2);
});

test("an unlocked difficulty survives a reload and changes the Room", async ({
  page,
}) => {
  await seedSave(page, 2);
  await page.goto("/");
  await expect(radio(page, "Nightmare")).toBeEnabled();
  await expect(radio(page, "Nightmare")).toHaveAccessibleName(/Gold x1.5/);
  await page.reload();
  await radio(page, "Nightmare").check();
  await expect(page.getByText(/changes phase at 75% HP/)).toBeVisible();
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  // Hard puts a Bone caller in Room 1 and Nightmare adds a third enemy.
  await expect(page.locator(".enemies .combatant")).toHaveCount(3);
  await expect(page.locator(".enemies")).toContainText("Bone caller");
});

test("the difficulty is named in Spanish", async ({ page }) => {
  await seedSave(page, 1);
  await page.addInitScript(() =>
    localStorage.setItem("catacomb-cats2.lang", "es"),
  );
  await page.goto("/");
  await expect(page.getByRole("group", { name: "Dificultad" })).toBeVisible();
  await expect(radio(page, "Difícil")).toBeEnabled();
  await expect(radio(page, "Pesadilla")).toBeDisabled();
  await expect(radio(page, "Pesadilla")).toHaveAccessibleName(
    /Bloqueada: gana antes en Difícil/,
  );
});

// Balance-dependent: Nightmare is out of reach for this party until ticket 13 retunes for energy.
test.fixme("with four enemies every Threats label stays inside the field and apart from the others", async ({
  page,
}) => {
  test.slow();
  await seedSave(page, 2);
  await page.addInitScript(() =>
    localStorage.setItem(
      "catacomb-cats2.party",
      JSON.stringify(["ember", "miso", "clover"]),
    ),
  );
  await page.goto("/");
  await radio(page, "Nightmare").check();
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  // Room 2 of Nightmare holds four enemies; play Room 1 until it is cleared.
  // Tuntun clears groups with Sweeping embers, so this party can get there.
  const next = page.getByRole("button", { name: "Continue to next room" });
  for (let action = 0; action < 120 && !(await next.isVisible()); action++) {
    await expect(next.or(page.getByTestId("end-turn"))).toBeVisible();
    if (await next.isVisible()) break;
    await page
      .locator(".enemies .combatant:not(.dead) .unit-target")
      .first()
      .click();
    for (const name of [
      /^Sweeping embers/,
      /^Flame paw/,
      /^Cinder jab/,
      /^Valiant slash/,
    ]) {
      const skill = page.getByRole("button", { name });
      if ((await skill.count()) && (await skill.isEnabled())) {
        await skill.click();
        break;
      }
    }
    if (await next.isVisible()) break;
    if (await page.getByTestId("end-turn").isVisible())
      await page.getByTestId("end-turn").click();
  }
  await next.click();
  await expect(page.locator(".enemies .combatant")).toHaveCount(4);
  await expect(
    page.locator('.battlefield[data-previewing="false"]'),
  ).toBeVisible({ timeout: 10000 });
  await page.getByTestId("threats-button").hover();
  const tags = page.locator(".next-target");
  expect(await tags.count()).toBeGreaterThanOrEqual(3);
  const field = (await page.locator(".battlefield").boundingBox())!;
  const boxes = await tags.evaluateAll((els) =>
    els.map((el) => el.getBoundingClientRect().toJSON()),
  );
  for (const b of boxes) {
    expect(b.left).toBeGreaterThanOrEqual(field.x);
    expect(b.right).toBeLessThanOrEqual(field.x + field.width);
    expect(b.top).toBeGreaterThanOrEqual(field.y);
  }
  for (const [i, a] of boxes.entries())
    for (const b of boxes.slice(i + 1))
      expect(
        a.right <= b.left ||
          b.right <= a.left ||
          a.bottom <= b.top ||
          b.bottom <= a.top,
      ).toBe(true);
  // The field never changes size when the threads appear.
  await page.mouse.move(0, 0);
  const after = (await page.locator(".battlefield").boundingBox())!;
  expect(after.height).toBe(field.height);
});
