import { expect, test, type Page } from "@playwright/test";

const saveKey = "catacomb-cats2.progress.v1";

test.beforeEach(async ({ page }) => {
  // Battle pauses are covered by the "enemy phase" tests; the rest skip them.
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_FAST__: boolean }).__CATACOMB_FAST__ =
      true;
  });
  await page.addInitScript(() => {
    localStorage.setItem("catacomb-cats2.lang", "en");
    // The tutorial question has its own tests (tests/tutorial.spec.ts).
    localStorage.setItem("catacomb-cats2.tutorial-seen", "1");
  });
});

/** A save with the given overrides; only written when the browser has none yet. */
async function seedSave(page: Page, overrides: Record<string, unknown> = {}) {
  await page.addInitScript(
    ({ key, value }) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(value));
    },
    {
      key: saveKey,
      value: {
        version: 5,
        fishbones: 30,
        unlockedGear: ["Snack bag"],
        claimedRuns: [],
        expeditionWins: {},
        ...overrides,
      },
    },
  );
}

test("a saved choice of a locked Expedition falls back to the Catacombs", async ({
  page,
}) => {
  await seedSave(page, {
    fishbones: 5000,
    claimedRuns: ["a", "b", "c"],
    expeditionWins: { catacombs: 3 },
  });
  // Bone Vault is locked: no Warrens wins.
  await page.addInitScript(() =>
    localStorage.setItem("catacomb-cats2.expedition", "vault"),
  );
  await page.goto("/");
  await expect(page.locator(".expedition-gate > h2")).toHaveText(
    "The Catacombs",
  );
  await expect(
    page.getByRole("button", { name: "Choose expedition" }),
  ).toHaveCount(0);
  const removed = /Ascension|Threat \d|Recommended|\bPower\b|Rank cap/;
  await expect(page.locator("body")).not.toContainText(removed);
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".enemies .combatant")).toHaveCount(2);
  await expect(page.locator("body")).not.toContainText(removed);
});

// Relic offers have their own test; the rest start straight in the room.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __CATACOMB_RELICS__?: boolean;
      __CATACOMB_MAP__?: boolean;
    };
    w.__CATACOMB_RELICS__ ??= false;
    w.__CATACOMB_MAP__ ??= false;
  });
});
