import { expect, test, type Page } from "@playwright/test";

const progressKey = "catacomb-cats2.progress.v1";
const seenKey = "catacomb-cats2.tutorial-seen";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __CATACOMB_FAST__: boolean;
      __CATACOMB_SEED__: number;
      __CATACOMB_CRIT__: "off";
    };
    w.__CATACOMB_FAST__ = true;
    w.__CATACOMB_SEED__ = 1;
    w.__CATACOMB_CRIT__ = "off";
    localStorage.setItem("catacomb-cats2.lang", "en");
  });
});

// Only the first load of a test is a "first visit"; reloads keep the answer.
const freshVisit = (page: Page) =>
  page.addInitScript((key) => {
    if (sessionStorage.getItem("test-first-load")) return;
    sessionStorage.setItem("test-first-load", "1");
    localStorage.removeItem(key);
  }, seenKey);
const answered = (page: Page) =>
  page.addInitScript((key) => localStorage.setItem(key, "1"), seenKey);
const coach = (page: Page) =>
  page.getByRole("complementary", { name: "Tutorial" });
const next = (page: Page) =>
  page.getByRole("button", { name: "Next", exact: true });
const openTutorial = (page: Page) =>
  page.getByRole("button", { name: "Tutorial", exact: true }).click();

/** Fights the practice room: the first cat guards, then everyone attacks. */
async function winPracticeBattle(page: Page) {
  for (let i = 0; i < 80; i++) {
    if (await page.getByRole("heading", { name: "Choose a Boon" }).isVisible())
      break;
    const foe = page
      .locator(".enemies .combatant:not(.dead) .unit-target")
      .first();
    if (await foe.count()) await foe.click();
    const attack = page.getByRole("button", {
      name: /^(Guard|Claw strike|Moon bolt|Valiant slash)/,
    });
    await expect(page.getByTestId("end-turn")).toBeEnabled();
    if (await attack.first().isEnabled()) await attack.first().click();
    else await page.getByTestId("end-turn").click();
  }
}

/** The camp steps and the start of the practice battle. */
async function toBattle(page: Page) {
  await next(page).click();
  await next(page).click();
  await page.getByRole("button", { name: "Start practice battle" }).click();
  await expect(page.locator(".practice-badge")).toBeVisible();
}

test("everyone is offered the tutorial once, existing saves included", async ({
  page,
}) => {
  await freshVisit(page);
  // An existing save, and the old answer of the first tutorial, change nothing.
  await page.addInitScript((key) => {
    if (sessionStorage.getItem("seeded")) return;
    sessionStorage.setItem("seeded", "1");
    localStorage.setItem("catacomb-cats2.tutorial", "done");
    localStorage.setItem(
      key,
      JSON.stringify({ version: 5, fishbones: 77, claimedRuns: [] }),
    );
  }, progressKey);
  await page.goto("/");
  await expect(page.getByRole("dialog", { name: "New here?" })).toBeVisible();
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate((key) => localStorage.getItem(key), seenKey)).toBe(
    "1",
  );
  // The flag is a setting: progress does not carry it.
  expect(
    await page.evaluate((key) => localStorage.getItem(key), progressKey),
  ).not.toContain("tutorial");
});

test("it can be replayed from the top bar, and not during a real Run", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await openTutorial(page);
  await expect(coach(page)).toContainText("Welcome to the Burrow");
  await expect(coach(page)).toContainText("Step 1 of 12");
  await page.getByRole("button", { name: "Skip tutorial" }).click();
  await expect(coach(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".relic-cards button").first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Tutorial", exact: true }),
  ).toBeDisabled();
});

test("the camp steps highlight what they explain", async ({ page }) => {
  await freshVisit(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Start tutorial" }).click();
  await expect(page.locator(".roster.tutorial-spot")).toBeVisible();
  await next(page).click();
  await expect(coach(page)).toContainText("Skills");
  await expect(page.locator(".skill-pool.tutorial-spot")).toBeVisible();
  await next(page).click();
  await expect(coach(page)).toContainText("The Fishbones shop");
  await expect(page.locator(".camp-shop.tutorial-spot")).toBeVisible();
  await expect(coach(page)).toContainText("Step 3 of 12");
});

test("all 12 steps advance on the player's actions and nothing is saved", async ({
  page,
}) => {
  await freshVisit(page);
  const save = JSON.stringify({
    version: 5,
    fishbones: 77,
    unlockedGear: ["Snack bag"],
    claimedRuns: [],
    expeditionWins: {},
  });
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("seeded")) return;
      sessionStorage.setItem("seeded", "1");
      localStorage.setItem(key!, value!);
    },
    [progressKey, save],
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Start tutorial" }).click();
  await toBattle(page);
  // 4 energy
  await expect(coach(page)).toContainText("Energy");
  await expect(page.locator(".energy-pips").first()).toBeVisible();
  await next(page).click();
  // 5 attack: waits for the player.
  await expect(coach(page)).toContainText("Pick a target and attack");
  await expect(next(page)).toHaveCount(0);
  await expect(coach(page)).toContainText("Do it to continue");
  await page.locator('[data-unit="e0"] .unit-target').click();
  await page.getByRole("button", { name: /^Claw strike/ }).click();
  // 6 threat threads: explaining steps freeze the fight.
  await expect(coach(page)).toContainText("Threat threads");
  await expect(page.getByTestId("end-turn")).toBeDisabled();
  await next(page).click();
  // 7 shield or heal
  await expect(coach(page)).toContainText("Shield or heal");
  await expect(next(page)).toHaveCount(0);
  await winPracticeBattle(page);
  // 9 boon, after 8 (win) opened by itself
  await expect(coach(page)).toContainText("Pick a Boon");
  await expect(coach(page)).toContainText("Step 9 of 12");
  await expect(
    page.getByRole("button", { name: "Start practice map" }),
  ).toHaveCount(0);
  await page.locator(".boon-cards button").first().click();
  await expect(
    page.getByRole("button", { name: "Continue to practice map" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Start practice map" }).click();
  // 10 node: only the Vendor can be taken.
  await expect(coach(page)).toContainText("Choose a node");
  await expect(page.locator(".map-cards button").nth(1)).toBeDisabled();
  await page.locator(".map-cards button").first().click();
  // 11 vendor
  await expect(coach(page)).toContainText("The Vendor");
  await expect(page.getByText("Gold: 100")).toBeVisible();
  await page.locator(".vendor-item").first().click();
  // 12 gear
  await expect(coach(page)).toContainText("Equip Gear");
  await expect(coach(page)).toContainText("Step 12 of 12");
  await expect(
    page.getByRole("button", { name: "Finish tutorial" }),
  ).toHaveCount(0);
  await page.locator(".gear-bag button").first().click();
  await page.locator(".gear-cat").first().getByRole("button").first().click();
  await page.getByRole("button", { name: "Finish tutorial" }).click();
  await expect(coach(page)).toHaveCount(0);
  await expect(page.locator(".roster")).toBeVisible();
  // The practice Runs never touched the real save.
  await expect(page.locator(".currency")).toContainText("77 Fishbones");
  expect(
    await page.evaluate((key) => localStorage.getItem(key), progressKey),
  ).toBe(save);
  expect(
    await page.evaluate(() => localStorage.getItem("catacomb-cats2.runs")),
  ).toBeNull();
});

test("retreating from the practice battle ends the tutorial without saving", async ({
  page,
}) => {
  await answered(page);
  await page.goto("/");
  await openTutorial(page);
  await toBattle(page);
  await page.getByRole("button", { name: "Retreat to lobby" }).click();
  await expect(coach(page)).toHaveCount(0);
  await expect(page.locator(".roster")).toBeVisible();
});

test("the tutorial is available in Spanish", async ({ page }) => {
  await answered(page);
  await page.addInitScript(() =>
    localStorage.setItem("catacomb-cats2.lang", "es"),
  );
  await page.goto("/");
  await openTutorial(page);
  const guide = page.getByRole("complementary", { name: "Tutorial" });
  await expect(guide).toContainText("Bienvenido a la Madriguera");
  await expect(guide).toContainText("Paso 1 de 12");
  const siguiente = page.getByRole("button", {
    name: "Siguiente",
    exact: true,
  });
  await siguiente.click();
  await expect(guide).toContainText("Habilidades");
  await siguiente.click();
  await expect(guide).toContainText("La tienda de raspas");
  await page
    .getByRole("button", { name: "Empezar batalla de práctica" })
    .click();
  await expect(guide).toContainText("Energía");
  await page.getByRole("button", { name: "Saltar tutorial" }).click();
  await expect(guide).toHaveCount(0);
});

test("the offer and the coach are named, and the controls work by keyboard", async ({
  page,
}) => {
  await freshVisit(page);
  await page.goto("/");
  const offer = page.getByRole("dialog", { name: "New here?" });
  await expect(offer).toBeVisible();
  await page.getByRole("button", { name: "Start tutorial" }).focus();
  await page.keyboard.press("Enter");
  await expect(coach(page)).toBeVisible();
  const unnamed = await page.evaluate(() =>
    [...document.querySelectorAll("aside.tutorial-coach button")]
      .filter((b) => !(b.getAttribute("aria-label") || b.textContent?.trim()))
      .map((b) => b.outerHTML),
  );
  expect(unnamed).toEqual([]);
  await next(page).focus();
  await page.keyboard.press("Enter");
  await expect(coach(page)).toContainText("Step 2 of 12");
});
