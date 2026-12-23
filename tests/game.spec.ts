import { expect, test, type Page } from "@playwright/test";

const saveKey = "catacomb-cats2.progress.v1";

// A fixed seed keeps the random enemy marks reproducible in every test.
test.beforeEach(async ({ page }) => {
  // Battle pauses are covered by the "enemy phase" tests; the rest skip them.
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_FAST__: boolean }).__CATACOMB_FAST__ =
      true;
  });
  // English by default so the game starts without the language screen.
  await page.addInitScript(() => {
    localStorage.setItem("catacomb-cats2.lang", "en");
    // The tutorial question has its own tests (tests/tutorial.spec.ts).
    localStorage.setItem("catacomb-cats2.tutorial-seen", "1");
  });
  await page.addInitScript(() => {
    const w = window as unknown as {
      __CATACOMB_SEED__: number;
      __CATACOMB_CRIT__: "off";
    };
    // No random critical hits, so damage numbers stay exact.
    w.__CATACOMB_CRIT__ = "off";
  });
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_SEED__: number }).__CATACOMB_SEED__ = 1;
  });
});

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
/** Mei has bought Circle of renewal and carries it with Return to the hearth. */
const meiWithRenewal = {
  boughtSkills: ["renewal"],
  skills: { clover: ["renewal", "revive"] },
};
async function advanceToCat(page: Page, name: string) {
  for (let i = 0; i < 12; i++) {
    if ((await page.locator(".command-deck h2").textContent()) === name) return;
    await page.getByTestId("end-turn").click();
  }
  throw new Error(`Could not reach ${name}'s turn`);
}

/** Waits for the opening hits and the threat preview to finish, when hovering works. */
async function previewDone(page: Page) {
  await expect(
    page.locator('.battlefield[data-previewing="false"]'),
  ).toBeVisible({ timeout: 10000 });
}

/** Runs the battle pauses at their real length (the default is the fast test timing). */
async function realTiming(page: Page) {
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_FAST__: boolean }).__CATACOMB_FAST__ =
      false;
  });
}

test("an enemy turn replaces your skills with what the enemy does", async ({
  page,
}) => {
  await realTiming(page);
  await page.goto("/");
  await enterDungeon(page);
  await previewDone(page);
  const panel = page.getByTestId("enemy-turn");
  const strike = page.getByRole("button", { name: /^Claw strike/ });
  await expect(panel).toBeHidden();
  // Pursian passes to Luna, and the rat plays after her.
  await page.getByTestId("end-turn").click();
  await expect(page.locator(".command-deck h2")).toHaveText("Luna");
  await page.getByTestId("end-turn").click();
  await expect(panel).toContainText("ENEMY TURN");
  await expect(panel).toContainText(/Hits Luna: \d+ damage\./);
  await expect(page.getByTestId("end-turn")).toBeHidden();
  await expect(strike).toBeHidden();
  await expect(panel).toBeHidden({ timeout: 10000 });
  await expect(page.getByTestId("end-turn")).toBeVisible();
});

/** Basic attacks alone do not win: spends the stronger skills first, else passes. */
async function playBestSkill(page: Page) {
  const end = page.getByTestId("end-turn");
  await expect(end).toBeEnabled();
  for (const name of [
    /^Moonwell/,
    /^Needle strike/,
    /^Dagger line/,
    /^Stand behind me/,
    /^Flame paw/,
    /^(Claw strike|Moon bolt|Valiant slash|Cinder jab)/,
  ]) {
    const skill = page.getByRole("button", { name });
    if ((await skill.count()) && (await skill.isEnabled()))
      return skill.click();
  }
  await end.click();
}

async function pickTarget(page: Page, id: string) {
  await page.locator(`[data-unit="${id}"] .unit-target`).click();
}

async function enterDungeon(page: Page) {
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".command-deck")).toBeVisible();
}

test("a party completes all three rooms and persists earned rewards", async ({
  page,
}) => {
  // Every action now pauses briefly, so a full expedition takes longer.
  test.slow();
  // The naive bot wins the tougher M1 Catacombs only with some seeds; this one is pinned.
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_SEED__: number }).__CATACOMB_SEED__ = 5;
  });
  await seedSave(page, {
    boughtSkills: ["surge"],
    skills: { luna: ["fury", "surge"] },
  });
  await page.setViewportSize({ width: 1400, height: 400 });
  await page.goto("/");
  const miso = page
    .locator(".cat-card")
    .filter({ has: page.getByRole("heading", { name: "Miso", exact: true }) });
  await miso.getByRole("button", { name: "Remove from party" }).click();
  await expect(
    page.getByRole("button", { name: "Enter the dungeon" }),
  ).toBeDisabled();
  await miso.getByRole("button", { name: "Add to party" }).click();
  // Tuntun's Boons replace the flat damage the rooms used to give.
  await page
    .locator(".cat-card")
    .filter({
      has: page.getByRole("heading", { name: "Pursian", exact: true }),
    })
    .getByRole("button", { name: "Remove from party" })
    .click();
  await page
    .locator(".cat-card")
    .filter({ has: page.getByRole("heading", { name: "Tuntun", exact: true }) })
    .getByRole("button", { name: "Add to party" })
    .click();
  await enterDungeon(page);
  const ratTarget = page.getByRole("button", {
    name: "Target Crypt rat",
    exact: true,
  });
  await ratTarget.click();
  await expect(ratTarget).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator('[data-unit="e0"] .unit-target')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  let roomsCleared = 0;
  for (let action = 0; action < 120; action++) {
    if (
      await page
        .getByRole("heading", { name: "The burrow has its heroes." })
        .isVisible()
    )
      break;
    const next = page.getByRole("button", { name: "Continue to next room" });
    if (await next.isVisible()) {
      roomsCleared++;
      await expect(page.locator(".reward-details")).toContainText(
        roomsCleared === 1
          ? "Room reward: +40 Fishbones."
          : "Room reward: +60 Fishbones.",
      );
      await expect(page.locator(".run-loot")).toContainText(
        "Unbanked expedition loot",
      );
      // A real click keeps the page scroll where the player left it.
      // Stop short of the very bottom (more so when a Gear drop line adds height), so a shorter next room cannot clamp the scroll.
      await next.evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.evaluate(() => scrollBy(0, -110));
      const box = (await next.boundingBox())!;
      const before = await page.evaluate(() => scrollY);
      await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
      await expect(next).toBeHidden();
      expect(await page.evaluate(() => scrollY)).toBe(before);
      continue;
    }
    const boon = page.locator(".boon-cards button").first();
    await expect(boon.or(page.getByTestId("end-turn"))).toBeVisible();
    if (await boon.isVisible()) {
      await boon.click();
      continue;
    }
    await page
      .locator(".enemies .combatant:not(.dead) .unit-target")
      .first()
      .click();
    await playBestSkill(page);
  }
  expect(roomsCleared).toBe(2);
  await expect(
    page.getByRole("heading", { name: "The burrow has its heroes." }),
  ).toBeVisible();
  await expect(
    page.getByText("All companions are fully healed", { exact: false }),
  ).toBeVisible();
  // Banked when the boss falls: closing the tab here loses nothing.
  await expect(page.locator(".currency")).toContainText("210 Fishbones");
  const stored = await page.evaluate((k) => localStorage.getItem(k), saveKey);
  expect(JSON.parse(stored!).fishbones).toBe(210);
  for (const health of await page.locator(".allies .health-value").all()) {
    const values = (await health.innerText()).match(/(\d+) \/ (\d+) HP/)!;
    expect(values[1]).toBe(values[2]);
  }
  await page
    .getByRole("button", { name: "Return to lobby", exact: true })
    .click();
  await expect(page.locator(".currency")).toContainText("210 Fishbones");
  await enterDungeon(page);
  for (const health of await page.locator(".allies .health-value").all()) {
    const values = (await health.innerText()).match(/(\d+) \/ (\d+) HP/)!;
    expect(values[1]).toBe(values[2]);
  }
  await page.reload();
  await expect(page.locator(".currency")).toContainText("210 Fishbones");
});

test("defeat resets the expedition while preserving the camp", async ({
  page,
}) => {
  await seedSave(page);
  await page.goto("/");
  await enterDungeon(page);
  const end = page.getByTestId("end-turn");
  const lost = page.getByRole("heading", {
    name: "Even brave cats need another try.",
  });
  for (let turn = 0; turn < 150; turn++) {
    // The button hides during enemy turns, so wait for it or for the defeat.
    await expect(end.or(lost)).toBeVisible({ timeout: 15000 });
    if (await lost.isVisible()) break;
    await end.click();
  }
  await expect(lost).toBeVisible();
  // The lost Run freed its Expedition's loot seed.
  expect(
    await page.evaluate(
      (key) => JSON.parse(localStorage.getItem(key)!).lootSeeds,
      saveKey,
    ),
  ).toEqual({});
  await page
    .getByRole("button", { name: "Return to lobby", exact: true })
    .click();
  await expect(page.getByRole("heading", { name: "The Burrow" })).toBeVisible();
  await page.reload();
  await expect(page.getByRole("heading", { name: "The Burrow" })).toBeVisible();
  await enterDungeon(page);
  await expect(
    page.getByRole("heading", { name: "Whispering entrance" }),
  ).toBeVisible();
});

test("a defeat in the second room shows and banks its share of Fishbones", async ({
  page,
}) => {
  test.slow();
  await page.addInitScript(() => {
    window.__CATACOMB_BOONS__ = false;
  });
  await page.goto("/");
  await enterDungeon(page);
  const next = page.getByRole("button", { name: "Continue to next room" });
  for (let action = 0; action < 80 && !(await next.isVisible()); action++) {
    await expect(page.getByTestId("end-turn")).toBeVisible();
    await page
      .locator(".enemies .combatant:not(.dead) .unit-target")
      .first()
      .click();
    await playBestSkill(page);
  }
  await next.click();
  const end = page.getByTestId("end-turn");
  const lost = page.getByRole("heading", {
    name: "Even brave cats need another try.",
  });
  for (let turn = 0; turn < 150; turn++) {
    await expect(end.or(lost)).toBeVisible({ timeout: 15000 });
    if (await lost.isVisible()) break;
    await end.click();
  }
  await expect(
    page.getByText("Fishbones paid for the rooms you cleared: 10."),
  ).toBeVisible();
  await expect(page.locator(".currency")).toContainText("40 Fishbones");
  await page
    .getByRole("button", { name: "Return to lobby", exact: true })
    .click();
  await page.reload();
  await expect(page.locator(".currency")).toContainText("40 Fishbones");
});

test("reloading abandons the active dungeon and keeps only lobby progress", async ({
  page,
}) => {
  await seedSave(page);
  await page.goto("/");
  await enterDungeon(page);
  await page.reload();
  await expect(page.getByRole("heading", { name: "The Burrow" })).toBeVisible();
});

test("malformed saved data recovers to a playable lobby", async ({ page }) => {
  await page.addInitScript(
    (key) => localStorage.setItem(key, "{broken json"),
    saveKey,
  );
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "The Burrow" })).toBeVisible();
  await expect(page.locator(".currency")).toContainText("30 Fishbones");
  await enterDungeon(page);
});

test("1 energy skills stop after three uses, which end the turn, and the next actor starts full", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e1");
  const strike = page.getByRole("button", { name: /^Claw strike/ });
  for (let use = 0; use < 3; use++) {
    await pickTarget(page, "e1");
    await strike.click();
    if (use < 2)
      await expect(
        page.locator('[data-unit="e1"] .unit-target'),
      ).toHaveAttribute("aria-pressed", "true");
  }
  // Three strikes spend all 3 energy: the turn ends by itself.
  await expect(page.locator(".command-deck h2")).not.toHaveText("Pursian");
  await expect(page.locator(".round-counter")).toContainText("3 / 3");
  await pickTarget(page, "e0");
  await expect(page.getByRole("button", { name: /^Moon bolt/ })).toBeEnabled();
});

test("the field guide can be opened during combat without losing the turn", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Claw strike/ }).click();
  const counter = (await page.locator(".round-counter").textContent()) ?? "";
  await page.getByRole("button", { name: "Field Guide", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Field Guide", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Back to game" }).click();
  await expect(page.locator(".round-counter")).toHaveText(counter);
  await expect(page.locator('[data-unit="e0"] .unit-target')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("1 energy support skills stop after three uses and end the turn", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await page.getByTestId("end-turn").click();
  await page.getByTestId("end-turn").click();
  await pickTarget(page, "miso");
  const guard = page.getByRole("button", { name: /^Nine lives/ });
  await guard.click();
  await pickTarget(page, "luna");
  await guard.click();
  await pickTarget(page, "pip");
  await guard.click();
  await expect(page.locator(".command-deck h2")).not.toHaveText("Miso");
});

test("the camp sells no stats and every skill is ready from the start", async ({
  page,
}) => {
  await page.goto("/");
  const removed =
    /Train|\bRank\b|Hearth blessing|[Mm]astery|\bXP\b|Second Wind/;
  await expect(page.locator("body")).not.toContainText(removed);
  await page.getByLabel("Language", { exact: true }).selectOption("es");
  await expect(page.locator("body")).not.toContainText(
    /Entrenar|Rango|Bendición del Hogar|[Mm]aestría|\bXP\b/,
  );
});

test("Moonwell lends an ally 2 energy, once a room", async ({ page }) => {
  await seedSave(page, {
    boughtSkills: ["surge"],
    skills: { luna: ["fury", "surge"] },
  });
  await page.goto("/");
  await enterDungeon(page);
  await advanceToCat(page, "Luna");
  const moonwell = page.getByRole("button", { name: /^Moonwell/ });
  await expect(page.locator('.unit-target[aria-pressed="true"]')).toHaveCount(
    0,
  );
  await pickTarget(page, "luna");
  await expect(moonwell).toBeEnabled();
  await moonwell.click();
  await expect(page.locator(".round-counter")).toContainText("4 / 4");
  await expect(moonwell).toBeDisabled();
  await expect(moonwell).toContainText("0/1 uses left this room");
  await page
    .getByRole("button", { name: "Retreat to lobby", exact: true })
    .click();
});

test("the tank taunts without choosing a target and fully applied Guard rejects duplicate casts", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await advanceToCat(page, "Miso");
  const taunt = page.getByRole("button", { name: /^Stand behind me/ });
  await expect(taunt).toBeEnabled();
  await taunt.click();
  await expect(
    page.locator(".allies").getByRole("button", { name: "Taunt: active" }),
  ).toBeVisible();
  await expect(taunt).toBeDisabled();
  await page
    .getByRole("button", { name: "Retreat to lobby", exact: true })
    .click();
  await enterDungeon(page);
  await advanceToCat(page, "Miso");
  await pickTarget(page, "miso");
  const guard = page.getByRole("button", { name: /^Nine lives/ });
  await guard.click();
  const before = await page
    .locator(".allies .combatant")
    .filter({ has: page.getByRole("heading", { name: "Miso", exact: true }) })
    .textContent();
  await expect(page.locator('.unit-target[aria-pressed="true"]')).toHaveCount(
    0,
  );
  await pickTarget(page, "miso");
  await expect(guard).toBeDisabled();
  await expect(guard).toHaveAttribute(
    "title",
    /already|duration|refresh|fully/i,
  );
  const after = await page
    .locator(".allies .combatant")
    .filter({ has: page.getByRole("heading", { name: "Miso", exact: true }) })
    .textContent();
  expect(after).toBe(before);
});

test("a save from the previous version is backed up and a new one starts", async ({
  page,
}) => {
  const old = { version: 1, gold: 500, xp: 300, catLevels: { luna: 3 } };
  await seedSave(page, old);
  await page.goto("/");
  await expect(page.locator(".currency")).toContainText("30 Fishbones");
  const backup = await page.evaluate(() =>
    localStorage.getItem("catacomb-cats2.progress.backup"),
  );
  expect(JSON.parse(backup!)).toMatchObject(old);
});

test("attacks retain a living enemy target while ending a turn clears it", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  const rat = page.getByRole("button", {
    name: "Target Crypt rat",
    exact: true,
  });
  await rat.click();
  const strike = page.getByRole("button", { name: /^Claw strike/ });
  await expect(strike.locator(".damage-preview")).toContainText(
    "Deals 4 · 43 HP left",
  );
  await strike.click();
  await expect(page.locator('[data-unit="e0"] .unit-target')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(rat).toHaveAttribute("aria-pressed", "true");
  await expect(strike).toBeEnabled();
  await expect(page.locator(".round-counter")).toContainText("2 / 3");
  await page.getByTestId("end-turn").click();
  await expect(page.locator('.unit-target[aria-pressed="true"]')).toHaveCount(
    0,
  );
  await expect(page.getByRole("button", { name: /^Moon bolt/ })).toBeDisabled();
});

test("Inspired improves healing and cannot be applied twice at full duration", async ({
  page,
}) => {
  await page.goto("/");
  const pip = page.locator(".cat-card").filter({
    has: page.getByRole("heading", { name: "Pursian", exact: true }),
  });
  await pip.getByRole("button", { name: "Remove from party" }).click();
  const clover = page.locator(".cat-card").filter({
    has: page.getByRole("heading", { name: "Mei", exact: true }),
  });
  await clover.getByRole("button", { name: "Add to party" }).click();
  await enterDungeon(page);
  await advanceToCat(page, "Luna");
  await pickTarget(page, "clover");
  const blessing = page.getByRole("button", { name: /^Moon blessing/i });
  await blessing.click();
  await expect(page.locator('.unit-target[aria-pressed="true"]')).toHaveCount(
    0,
  );
  await pickTarget(page, "clover");
  await expect(blessing).toBeDisabled();
  await expect(page.locator(".round-counter")).toContainText("1 / 3");
  await advanceToCat(page, "Mei");
  await pickTarget(page, "luna");
  const heal = page.getByRole("button", { name: /^Healing purr/ });
  await expect(heal).toContainText("Heal 1 ally for 9 HP");
  await heal.click();
  await expect(page.locator('.unit-target[aria-pressed="true"]')).toHaveCount(
    0,
  );
  await pickTarget(page, "luna");
  await expect(heal).toBeDisabled();
});

test("spending all energy ends the turn and the next Companion starts full", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e1");
  await page.getByRole("button", { name: /^Dagger line/ }).click();
  const strike = page.getByRole("button", { name: /^Claw strike/ });
  await strike.click();
  await expect(page.locator('[data-unit="e1"] .unit-target')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await strike.click();
  await expect(page.locator(".command-deck h2")).not.toHaveText("Pursian");
  await expect(page.locator(".round-counter")).toContainText("3 / 3");
  await expect(page.locator('.unit-target[aria-pressed="true"]')).toHaveCount(
    0,
  );
});

test("effect icons expose themed descriptions on hover and keyboard focus and Guard ticks only on Miso turn starts", async ({
  page,
}) => {
  // With this seed Miso's shield survives the round.
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_SEED__: number }).__CATACOMB_SEED__ = 5;
  });
  await page.goto("/");
  await enterDungeon(page);
  await advanceToCat(page, "Miso");
  await pickTarget(page, "miso");
  await page.getByRole("button", { name: /^Nine lives/ }).click();
  const guard = page
    .locator(".allies")
    .getByRole("button", { name: /^Guard:/ });
  await expect(guard).toBeVisible();
  await guard.hover();
  await expect(page.getByRole("tooltip")).toContainText("Guard");
  await expect(page.getByRole("tooltip")).toContainText("3");
  await expect(page.getByRole("tooltip")).toContainText("Lasts 3 turns");
  await page.getByTestId("end-turn").click();
  await expect(page.locator(".command-deck h2")).toHaveText("Pursian");
  await guard.focus();
  await expect(page.getByRole("tooltip")).toBeVisible();
  await expect(page.getByRole("tooltip")).toContainText("Lasts 3 turns");
  await page.getByTestId("end-turn").click();
  await expect(page.locator(".command-deck h2")).toHaveText("Luna");
  await guard.hover();
  await expect(page.getByRole("tooltip")).toContainText("Lasts 3 turns");
  await page.getByTestId("end-turn").click();
  await expect(page.locator(".command-deck h2")).toHaveText("Miso");
  await guard.hover();
  await expect(page.getByRole("tooltip")).toContainText("Lasts 2 turns");
});

test("an attack clears a defeated target even when the same cat still has energy", async ({
  page,
}) => {
  // Every hit critical, so Pursian leaves the rat for Luna's second bolt.
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_CRIT__: number }).__CATACOMB_CRIT__ =
      100;
  });
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Dagger line/ }).click();
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Claw strike/ }).click();
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Claw strike/ }).click();
  await pickTarget(page, "e0");
  const bolt = page.getByRole("button", { name: /^Moon bolt/ });
  await bolt.click();
  await expect(page.locator('[data-unit="e0"] .unit-target')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await bolt.click();
  await bolt.click();
  // The rat has 3 HP left; Miso's slash finishes it and Miso keeps energy.
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Valiant slash/ }).click();
  await expect(page.locator('.unit-target[aria-pressed="true"]')).toHaveCount(
    0,
  );
  await expect(
    page.getByRole("button", { name: "Target Crypt rat" }),
  ).toBeDisabled();
});

test("Mei can revive at 60 percent with a revive-only cooldown while party healing stays available", async ({
  page,
}) => {
  // With this seed Luna falls first and the other two last long enough.
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_SEED__: number }).__CATACOMB_SEED__ = 8;
  });
  await seedSave(page, meiWithRenewal);
  await page.goto("/");
  const card = (name: string) =>
    page
      .locator(".cat-card")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await card("Pursian")
    .getByRole("button", { name: "Remove from party" })
    .click();
  await card("Mei").getByRole("button", { name: "Add to party" }).click();
  await enterDungeon(page);
  const luna = page
    .locator(".allies .combatant")
    .filter({ has: page.getByRole("heading", { name: "Luna", exact: true }) });
  for (let turn = 0; turn < 50; turn++) {
    if ((await luna.locator(".health-value").innerText()).startsWith("0 /"))
      break;
    await page.getByTestId("end-turn").click();
  }
  await expect(luna.locator(".health-value")).toHaveText("0 / 30 HP");
  await advanceToCat(page, "Mei");
  await expect(
    page.getByRole("button", { name: "Target Luna", exact: true }),
  ).toBeEnabled();
  await page.getByRole("button", { name: "Target Luna", exact: true }).click();
  await expect(page.locator('[data-unit="luna"] .unit-target')).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  const revive = page.getByRole("button", { name: /^Return to the hearth/ });
  const renewal = page.getByRole("button", { name: /^Circle of renewal/ });
  await expect(revive).toContainText("60% max HP");
  await revive.click();
  await expect(luna).toHaveClass(/heal-[01]/);
  await expect(luna.locator(".health-value")).toHaveText("18 / 30 HP");
  await expect(page.locator('.unit-target[aria-pressed="true"]')).toHaveCount(
    0,
  );
  // Reviving costs all 3 energy, so the turn has already passed.
  let first = true;
  for (const remaining of [2, 1]) {
    if (!first) await page.getByTestId("end-turn").click();
    first = false;
    await advanceToCat(page, "Mei");
    await expect(revive).toBeDisabled();
    await expect(revive.locator(".ability-cooldown")).toContainText(
      `Ready in ${remaining} turn`,
    );
    await expect(renewal.locator(".ability-cooldown")).toHaveCount(0);
    const values = await page
      .locator(".allies .health-value")
      .allTextContents();
    if (
      values.some((value) => {
        const hp = value.match(/(\d+) \/ (\d+) HP/)!;
        return Number(hp[1]) > 0 && Number(hp[1]) < Number(hp[2]);
      })
    )
      await expect(renewal).toBeEnabled();
  }
  await page.getByTestId("end-turn").click();
  await advanceToCat(page, "Mei");
  await expect(revive.locator(".ability-cooldown")).toContainText(
    "Cooldown: 2 turns",
  );
});

test("skills are bought with Fishbones, equipped two at a time and remembered", async ({
  page,
}) => {
  await seedSave(page, { fishbones: 130 });
  await page.goto("/");
  const pool = page.getByRole("region", { name: "Skills" });
  await pool.getByRole("button", { name: "Mei" }).click();
  const buy = pool.getByRole("button", {
    name: "Buy Circle of renewal for 120 Fishbones",
  });
  await expect(buy).toBeEnabled();
  await buy.click();
  await expect(page.locator(".currency")).toHaveText("10 Fishbones");
  const swap = pool.getByRole("button", {
    name: "Equip Circle of renewal in place of Return to the hearth",
  });
  await swap.focus();
  await page.keyboard.press("Enter");
  await expect(
    pool.locator(".ability-card", { hasText: "Circle of renewal · 3 energy" }),
  ).toContainText("Equipped");
  await expect(
    pool.locator(".ability-card", {
      hasText: "Return to the hearth · 3 energy",
    }),
  ).toContainText("Owned");
  await page.reload();
  await expect(page.locator(".currency")).toHaveText("10 Fishbones");
  await chooseParty(page, ["Mei"], ["Pursian"]);
  await enterDungeon(page);
  await advanceToCat(page, "Mei");
  await expect(
    page.getByRole("button", { name: /^Circle of renewal/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /^Return to the hearth/ }),
  ).toHaveCount(0);
});

test("a locked skill cannot be bought without enough Fishbones", async ({
  page,
}) => {
  await page.goto("/");
  const pool = page.getByRole("region", { name: "Skills" });
  await pool.getByRole("button", { name: "Mei" }).click();
  await expect(
    pool.getByRole("button", {
      name: "Buy Circle of renewal for 120 Fishbones",
    }),
  ).toBeDisabled();
  await expect(pool).toContainText("90 more Fishbones needed");
});

test("Tuntun Flame paw has a one-turn cooldown while Cinder jab has none", async ({
  page,
}) => {
  await page.goto("/");
  const card = (name: string) =>
    page
      .locator(".cat-card")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await card("Pursian")
    .getByRole("button", { name: "Remove from party" })
    .click();
  await card("Tuntun").getByRole("button", { name: "Add to party" }).click();
  await enterDungeon(page);
  await advanceToCat(page, "Tuntun");
  await pickTarget(page, "e1");
  const flame = page.getByRole("button", { name: /^Flame paw/ });
  await flame.click();
  // Flame paw costs all 3 energy, so the turn passes by itself.
  const claw = page.getByRole("button", { name: /^Cinder jab/ });
  await advanceToCat(page, "Tuntun");
  await pickTarget(page, "e1");
  await expect(flame).toBeDisabled();
  await expect(flame.locator(".ability-cooldown")).toContainText(
    "Ready in 1 turn",
  );
  await expect(claw).toBeEnabled();
  await claw.click();
  await expect(claw).toBeEnabled();
  await expect(claw.locator(".ability-cooldown")).toHaveCount(0);
  await page.getByTestId("end-turn").click();
  await advanceToCat(page, "Tuntun");
  await pickTarget(page, "e1");
  await expect(flame).toBeEnabled();
  await expect(flame.locator(".ability-cooldown")).toContainText(
    "Cooldown: 1 turn",
  );
});

test("an eligible shield refresh restores consumed absorption as well as duration", async ({
  page,
}) => {
  // With this seed an enemy goes for Luna and eats her whole shield.
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_SEED__: number }).__CATACOMB_SEED__ = 8;
  });
  await page.goto("/");
  await enterDungeon(page);
  await advanceToCat(page, "Miso");
  await pickTarget(page, "luna");
  const guard = page.getByRole("button", { name: /^Nine lives/ });
  await expect(guard).toContainText("Shield 1 ally for 8");
  await guard.click();
  await page.getByTestId("end-turn").click();
  await advanceToCat(page, "Miso");
  const luna = page
    .locator(".allies .combatant")
    .filter({ has: page.getByRole("heading", { name: "Luna", exact: true }) });
  await expect(
    // The enemy hit consumed the whole 8 point shield.
    luna.getByRole("button", { name: /^Guard:/ }),
  ).toHaveCount(0);
  await pickTarget(page, "luna");
  await expect(guard).toBeEnabled();
  await guard.click();
  const shield = luna.getByRole("button", { name: "Guard: 8", exact: true });
  await expect(shield).toBeVisible();
  await shield.hover();
  await expect(page.getByRole("tooltip")).toContainText("Lasts 3 turns");
});

test("hovering an enemy shows its marked cat and what it will do next", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await previewDone(page);
  await page.getByRole("button", { name: "Target Crypt rat" }).hover();
  await expect(page.getByTestId("intent-note")).toContainText(
    "Crypt rat next turn: Attack →",
  );
  await expect(page.locator(".intent-line.hostile")).toHaveCount(1);
  await expect(page.locator(".combatant.marked")).toHaveCount(1);
  await page.mouse.move(0, 0);
  await page.getByRole("button", { name: "Target Moss slime" }).hover();
  await expect(page.getByTestId("intent-note")).toContainText(
    "Moss slime next turn: Inspire an ally → Crypt rat",
  );
  await expect(page.locator(".intent-line.friendly")).toHaveCount(1);
  await expect(page.locator(".intent-line.hostile")).toHaveCount(0);
  await expect(page.locator(".combatant.marked")).toHaveCount(0);
  await previewDone(page);
  await page.getByRole("button", { name: "Target Miso" }).hover();
  await expect(page.getByTestId("intent-arrows")).toHaveCount(0);
  await expect(page.locator(".combatant.marked")).toHaveCount(0);
});

test("hovering a cat or a helped enemy shows who will attack or help it", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  // Find which cat the Crypt rat marked, then hover that cat.
  await previewDone(page);
  await page.locator('[data-unit="e0"] .unit-target').hover();
  const markedCat = page.locator(".allies .combatant.marked");
  await expect(markedCat).toHaveCount(1);
  const markedId = (await markedCat.getAttribute("data-unit"))!;
  await page.mouse.move(0, 0);
  await expect(page.getByTestId("intent-arrows")).toHaveCount(0);
  await previewDone(page);
  await page.locator(`[data-unit="${markedId}"] .unit-target`).hover();
  await expect(page.locator(".intent-line.hostile")).toHaveCount(1);
  await expect(page.locator(`[data-unit="${markedId}"]`)).toHaveClass(/marked/);
  // The Moss slime will inspire the rat, so hovering the rat shows both threads.
  await previewDone(page);
  await page.locator('[data-unit="e0"] .unit-target').hover();
  await expect(page.locator(".intent-line.friendly")).toHaveCount(1);
  await expect(page.locator(".intent-line.hostile")).toHaveCount(1);
  // Moving the mouse away clears the threads once the opening preview is over.
  await page.mouse.move(0, 0);
  await expect(page.getByTestId("intent-arrows")).toHaveCount(0);
});

test("enemies do not always target the same cat", async ({ page }) => {
  await page.goto("/");
  await enterDungeon(page);
  const marked = new Set<string>();
  for (let i = 0; i < 8; i++) {
    await page.getByRole("button", { name: "Target Crypt rat" }).click();
    // An enemy that already acted declares nothing until the next round.
    const note = page.getByTestId("intent-note");
    if (await note.count())
      marked.add((await note.textContent())!.split("→")[1]!.trim());
    await page.getByTestId("end-turn").click();
    await previewDone(page);
    if (await page.getByText("Return to lobby").count()) break;
  }
  expect(marked.size).toBeGreaterThan(1);
});

test("a hit flashes the target's border, name, HP bar and HP numbers red", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await page.getByRole("button", { name: "Target Crypt rat" }).click();
  await page.getByRole("button", { name: /^Claw strike/ }).click();
  const rat = page
    .locator(".enemies .combatant")
    .filter({ has: page.getByRole("heading", { name: "Crypt rat" }) });
  await expect(rat).toHaveClass(/hit-[01]/);
  const animations = await rat.evaluate((card) =>
    ["h3", ".health", ".health span", ".health-value"].map(
      (selector) =>
        getComputedStyle(card.querySelector(selector)!).animationName,
    ),
  );
  expect(animations.every((name) => name.startsWith("hit-"))).toBe(true);
  expect(await rat.evaluate((c) => getComputedStyle(c).animationName)).toMatch(
    /^hit-card/,
  );
  const miso = page
    .locator(".allies .combatant")
    .filter({ has: page.getByRole("heading", { name: "Miso" }) });
  await expect(miso).not.toHaveClass(/hit-/);
});

test("threats are threads under the cards connecting an enemy to its mark", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await previewDone(page);
  await page.getByRole("button", { name: "Target Crypt rat" }).hover();
  const line = page.locator(".intent-line.hostile");
  await expect(line).toHaveCount(1);
  const thread = await line.evaluate((el) => {
    const box = (el as SVGGraphicsElement).getBoundingClientRect();
    const bottoms = [...document.querySelectorAll("[data-unit]")].map(
      (card) => card.getBoundingClientRect().bottom,
    );
    return { top: box.top, bottom: box.bottom, cards: Math.max(...bottoms) };
  });
  // The horizontal run sits below every card, joining the two units.
  expect(thread.bottom).toBeGreaterThan(thread.cards);
  expect(Math.abs(thread.top - thread.cards)).toBeLessThan(1);
});

test("targets are picked by clicking characters; there is no target dropdown", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await expect(page.getByLabel("Ability target")).toHaveCount(0);
  await expect(page.locator(".command-deck select")).toHaveCount(0);
  await page.getByRole("button", { name: "Target Crypt rat" }).click();
  await expect(page.locator(".command-heading")).toContainText(
    "Target: Crypt rat",
  );
});

test("the energy counter sits beside the abilities", async ({ page }) => {
  await page.goto("/");
  await enterDungeon(page);
  const counter = page.locator(".actions .round-counter");
  await expect(counter).toContainText("3 / 3");
  await expect(page.locator(".battle-header .round-counter")).toHaveCount(0);
  const counterBox = await counter.boundingBox();
  const abilityBox = await page
    .getByRole("button", { name: /^Claw strike/ })
    .boundingBox();
  expect(counterBox!.y).toBeLessThan(abilityBox!.y + abilityBox!.height);
  expect(
    Math.abs(counterBox!.x + counterBox!.width - abilityBox!.x),
  ).toBeLessThan(40);
});

test("ability tags are centered in their button", async ({ page }) => {
  await page.goto("/");
  await enterDungeon(page);
  const centered = await page
    .getByRole("button", { name: /^Claw strike/ })
    .locator(".ability-tags")
    .evaluate((el) => getComputedStyle(el).justifyContent);
  expect(centered).toBe("center");
});

test("lobby cat cards line up row by row", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".cat-card")).toHaveCount(5);
  const rows = await page
    .locator(".cat-card")
    .evaluateAll((cards) =>
      [".party-toggle", "label.equipment-label"].map((selector) =>
        cards.map((card) =>
          Math.round(card.querySelector(selector)!.getBoundingClientRect().top),
        ),
      ),
    );
  for (const tops of rows) expect(new Set(tops).size).toBe(1);
});

test("the field guide has two sections and shows skills as cards", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: /^(Field Guide|Guía de campo)$/ })
    .click();
  const faqTab = page.getByRole("tab", { name: /Frequently Asked Questions/ });
  const companionsTab = page.getByRole("tab", { name: /Companions/ });
  await expect(faqTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".faq-entries details").first()).toBeVisible();
  await expect(page.locator(".faq-entries details")).toHaveCount(17);
  await expect(page.locator(".guide-companions")).toHaveCount(0);
  await companionsTab.click();
  await expect(companionsTab).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".faq-entries")).toHaveCount(0);
  // One companion at a time, Miso first.
  const catTab = (cat: string) =>
    page.getByRole("tab", { name: cat, exact: true });
  await expect(catTab("Miso")).toHaveAttribute("aria-selected", "true");
  await expect(page.locator(".skill-cards")).toHaveCount(1);
  const skills = (cat: string) =>
    page.getByRole("list", { name: `${cat} skills`, exact: true });
  expect(
    await skills("Miso").getByRole("listitem").count(),
  ).toBeGreaterThanOrEqual(5);
  await expect(skills("Miso")).toContainText("Shield wall");
  await expect(skills("Miso")).toContainText("Counter stance");
  await expect(skills("Miso")).toContainText("Valiant slash");
  const basics = [await skills("Miso").locator("li span").first().innerText()];
  for (const [cat, count] of [
    ["Mei", 5],
    ["Tuntun", 5],
    ["Pursian", 5],
    ["Luna", 5],
  ] as const) {
    await catTab(cat).click();
    await expect(catTab(cat)).toHaveAttribute("aria-selected", "true");
    expect(
      await skills(cat).getByRole("listitem").count(),
    ).toBeGreaterThanOrEqual(count);
    basics.push(await skills(cat).locator("li span").first().innerText());
  }
  await catTab("Mei").click();
  await expect(skills("Mei")).toContainText("Thorn swipe");
  await expect(skills("Mei").getByRole("listitem").nth(3)).toContainText(
    "Revive a fallen ally",
  );
  await catTab("Tuntun").click();
  await expect(skills("Tuntun")).toContainText("Cinder jab");
  await expect(skills("Tuntun")).toContainText("Cooldown: 1 turn");
  await catTab("Pursian").click();
  await expect(skills("Pursian")).toContainText("Claw strike");
  await expect(skills("Pursian")).toContainText(
    "Only on an enemy below 40% HP.",
  );
  await expect(skills("Pursian")).toContainText(
    "The next attack against 1 ally misses.",
  );
  // Every companion's basic attack has its own name.
  expect(new Set(basics).size).toBe(5);
  await faqTab.click();
  await expect(page.locator(".faq-entries details").first()).toBeVisible();
});

test("the first visit shows only a language screen and remembers the choice", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.removeItem("catacomb-cats2.lang"),
  );
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Select Your Language" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "English" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Español" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Enter the dungeon/ }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Español" }).click();
  await expect(
    page.getByRole("button", { name: /Entrar en la mazmorra/ }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("catacomb-cats2.lang")),
  ).toBe("es");
  expect(await page.evaluate(() => document.documentElement.lang)).toBe("es");
});

test("the Language menu switches between English and Spanish at any time", async ({
  page,
}) => {
  await page.goto("/");
  const language = page.getByLabel("Language");
  await expect(language).toHaveValue("en");
  await language.selectOption("es");
  await expect(
    page.getByRole("heading", { name: "La Madriguera" }),
  ).toBeVisible();
  // Enemies, skills and the log are translated in the middle of an expedition.
  await page.getByRole("button", { name: /Entrar en la mazmorra/ }).click();
  await expect(page.getByRole("button", { name: /^Zarpazo/ })).toBeVisible();
  await expect(page.getByLabel("Registro de combate")).toContainText(
    "El descenso comienza",
  );
  await pickTarget(page, "e0");
  await expect(page.locator(".command-heading")).toContainText(
    "Objetivo: Rata de cripta",
  );
  await page.getByRole("button", { name: /^Zarpazo/ }).click();
  await expect(page.getByLabel("Registro de combate")).toContainText(
    "Pursian usa Zarpazo.",
  );
  await expect(page.getByLabel("Registro de combate")).toContainText(
    "golpea a Rata de cripta",
  );
  await page.getByLabel("Idioma").selectOption("en");
  await expect(page.getByLabel("Combat log")).toContainText(
    "Pursian uses Claw strike.",
  );
  await expect(page.getByLabel("Combat log")).toContainText("hits Crypt rat");
  await page.reload();
  await expect(page.getByLabel("Language")).toHaveValue("en");
});

test("the field guide is fully available in Spanish", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("catacomb-cats2.lang", "es"),
  );
  await page.goto("/");
  await page
    .getByRole("button", { name: /^(Field Guide|Guía de campo)$/ })
    .click();
  await expect(
    page.getByRole("heading", { name: "Guía de campo" }),
  ).toBeVisible();
  await expect(
    page.getByRole("tab", { name: /Preguntas frecuentes/ }),
  ).toBeVisible();
  await expect(page.locator(".faq-entries summary").first()).toHaveText(
    "¿Cómo funcionan la energía y los turnos?",
  );
  await page.getByRole("tab", { name: /Compañeros/ }).click();
  await expect(
    page.getByRole("list", { name: "Habilidades de Miso", exact: true }),
  ).toContainText("Tras de mí");
  await page.getByRole("tab", { name: "Tuntun", exact: true }).click();
  const skills = page.getByRole("list", {
    name: "Habilidades de Tuntun",
    exact: true,
  });
  await expect(skills).toContainText("Jab de brasa");
  await expect(skills).toContainText("Garra de fuego");
  await expect(skills).toContainText("Enfriamiento: 1 turno");
});

test("a curse is drawn as a violet thread", async ({ page }) => {
  await page.addInitScript(() => {
    window.__CATACOMB_BOONS__ = false;
  });
  await page.goto("/");
  await enterDungeon(page);
  for (let step = 0; step < 80; step++) {
    const next = page.getByRole("button", { name: "Continue to next room" });
    if (await next.isVisible()) {
      await next.click();
      break;
    }
    await page
      .locator(".enemies .combatant:not(.dead) .unit-target")
      .first()
      .click();
    const attack = page.getByRole("button", {
      name: /^(Claw strike|Moon bolt|Valiant slash|Thorn swipe|Cinder jab)/,
    });
    await expect(page.getByTestId("end-turn")).toBeEnabled();
    if (await attack.isEnabled()) await attack.click();
    else await page.getByTestId("end-turn").click();
  }
  await expect(
    page.getByRole("heading", { name: "The forgotten hall" }),
  ).toBeVisible();
  await previewDone(page);
  await page.getByRole("button", { name: "Target Spore imp" }).hover();
  await expect(page.locator(".intent-line.curse")).toHaveCount(1);
  await expect(page.getByTestId("intent-note")).toContainText("Curse");
  const stroke = await page
    .locator(".intent-line.curse")
    .evaluate((el) => getComputedStyle(el).stroke);
  expect(stroke).toBe("rgb(181, 124, 255)");
});

test("Taunt draws the next round's attacks to Miso", async ({ page }) => {
  await page.goto("/");
  await enterDungeon(page);
  await advanceToCat(page, "Miso");
  await page.getByRole("button", { name: /^Stand behind me/ }).click();
  await previewDone(page);
  // The rat already acted this round, so it shows no target yet.
  await page.getByRole("button", { name: "Target Crypt rat" }).hover();
  await expect(page.getByTestId("intent-note")).toHaveCount(0);
  await page.getByTestId("end-turn").click();
  await advanceToCat(page, "Pursian");
  await previewDone(page);
  await page.getByRole("button", { name: "Target Crypt rat" }).hover();
  await expect(page.locator('[data-unit="miso"]')).toHaveClass(/marked/);
  await expect(page.getByTestId("intent-note")).toContainText("Miso");
});

test("Dagger line hits the target and the enemy behind it", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e0");
  const line = page.getByRole("button", { name: /^Dagger line/ });
  await expect(line).toContainText(
    "Hit 1 enemy for 5, the one behind it for 3 and the next for 2.",
  );
  await line.click();
  await expect(page.locator('[data-unit="e0"] .health-value')).toHaveText(
    "42 / 47 HP",
  );
  await expect(page.locator('[data-unit="e1"] .health-value')).toHaveText(
    "54 / 57 HP",
  );
  await expect(line).toBeDisabled();
});

test("a critical hit is announced over its target", async ({ page }) => {
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_CRIT__: number }).__CATACOMB_CRIT__ =
      100;
  });
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Claw strike/ }).click();
  await expect(page.locator('[data-unit="e0"] .crit-pop')).toHaveText(
    "CRITICAL!",
  );
  await expect(page.locator('[data-unit="e0"]')).toHaveClass(/crit/);
  await expect(page.getByLabel("Combat log")).toContainText(
    "Pursian scores a critical hit on Crypt rat!",
  );
  await expect(page.locator('[data-unit="e0"] .health-value')).toHaveText(
    "41 / 47 HP",
  );
});

test("Needle strike ignores armor and shields in the preview and the result", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e0");
  const needle = page.getByRole("button", { name: /^Needle strike/ });
  await expect(needle).toContainText("Ignores armor and shields.");
  await expect(needle).toContainText(/Deals \d+ · \d+ HP left/);
  await expect(needle).not.toContainText("blocked");
});

test("hovering is locked during the enemy phase and works after it", async ({
  page,
}) => {
  await realTiming(page);
  await page.goto("/");
  await enterDungeon(page);
  await expect(page.locator(".battlefield")).toHaveAttribute(
    "data-previewing",
    "true",
  );
  await page.getByRole("button", { name: "Target Crypt rat" }).hover();
  await expect(page.getByTestId("intent-note")).toHaveCount(0);
  await previewDone(page);
  await page.mouse.move(0, 0);
  await page.getByRole("button", { name: "Target Crypt rat" }).hover();
  await expect(page.getByTestId("intent-note")).toContainText("Crypt rat");
});

test("the next cat's turn border waits for the enemy turns to finish", async ({
  page,
}) => {
  await realTiming(page);
  await page.goto("/");
  await enterDungeon(page);
  await expect(page.locator(".battlefield")).toHaveAttribute(
    "data-previewing",
    "true",
  );
  await expect(page.locator(".allies .combatant.active")).toHaveCount(0);
  await previewDone(page);
  await expect(page.locator(".allies .combatant.active")).toHaveCount(1);
});

async function chooseParty(page: Page, add: string[], remove: string[]) {
  const card = (name: string) =>
    page
      .locator(".cat-card")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  for (const name of remove)
    await card(name).getByRole("button", { name: "Remove from party" }).click();
  for (const name of add)
    await card(name).getByRole("button", { name: "Add to party" }).click();
}

test("a room opens with the round banner, then each enemy attacks alone, then the Threats button shows threads", async ({
  page,
}) => {
  await realTiming(page);
  await page.goto("/");
  // Mei, Tuntun and Miso act after the Crypt rat, so it strikes first.
  await chooseParty(page, ["Mei", "Tuntun"], ["Luna", "Pursian"]);
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".round-banner")).toHaveText("ROUND 1");
  await expect(page.getByTestId("end-turn")).toBeDisabled();
  // Nothing has landed yet while the banner is up.
  for (const health of await page.locator(".allies .health-value").all()) {
    const values = (await health.innerText()).match(/(\d+) \/ (\d+) HP/)!;
    expect(values[1]).toBe(values[2]);
  }
  // The notice waits for the round banner and stays alone before the first hit.
  await expect(page.locator(".intro-banner")).toHaveCount(0);
  await expect(page.locator(".round-banner")).toHaveCount(0, { timeout: 3000 });
  await expect(
    page.getByRole("status").filter({ hasText: "The enemies strike first!" }),
  ).toBeVisible();
  await expect(page.locator(".combatant.acting")).toHaveCount(0);
  await expect(page.locator(".intro-banner")).toHaveCount(0, { timeout: 3000 });
  await expect(page.locator(".combatant.acting")).toHaveCount(1);
  // No threads and no labels until the enemy phase has ended.
  await expect(page.getByTestId("intent-arrows")).toHaveCount(0);
  await expect(page.locator(".next-target")).toHaveCount(0);
  await expect(page.locator(".combatant.acting")).toHaveCount(0);
  // Nothing is drawn on its own afterwards; the Threats button reveals every thread.
  await previewDone(page);
  await expect(page.locator(".intent-line")).toHaveCount(0);
  await page.getByTestId("threats-button").hover();
  await expect(page.locator(".next-target").first()).toContainText(/\w/);
  // The rat already attacked, so only the Moss slime still declares something.
  await expect(page.locator(".intent-line")).toHaveCount(1);
  await page.mouse.move(0, 0);
  await expect(page.locator(".intent-line")).toHaveCount(0);
  await page.getByTestId("threats-button").click();
  await page.mouse.move(0, 0);
  await expect(page.locator(".intent-line").first()).toBeVisible();
  await page.getByTestId("threats-button").click();
  await page.mouse.move(0, 0);
  await expect(page.locator(".intent-line")).toHaveCount(0);
  await page.getByTestId("threats-button").hover();
  // Each label sits above its enemy, centred on the card, with a crosshair and just the target's name.
  const tag = (await page.locator(".next-target").first().boundingBox())!;
  await expect(page.locator(".next-target").first()).toHaveText(/^\w/);
  const cards = await page
    .locator(".enemies .combatant")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().toJSON()));
  expect(
    cards.some(
      (c) =>
        Math.abs(c.x + c.width / 2 - (tag.x + tag.width / 2)) < 2 &&
        tag.y + tag.height <= c.y,
    ),
  ).toBe(true);
  await page.mouse.move(0, 0);
  await page.getByRole("button", { name: "Target Moss slime" }).hover();
  await expect(page.getByTestId("intent-note")).toContainText(
    "Moss slime next turn: Inspire an ally → Crypt rat",
  );
  await expect(page.locator(".next-target.friendly")).toHaveText("Crypt rat");
  await expect(page.locator(".intent-line.friendly")).toHaveCount(1);
  await expect(page.locator(".intent-line.hostile")).toHaveCount(0);
  await expect(page.locator(".combatant.marked")).toHaveCount(0);
  await previewDone(page);
  await page.getByRole("button", { name: "Target Miso" }).hover();
  await expect(page.getByTestId("intent-arrows")).toHaveCount(0);
  await expect(page.locator(".combatant.marked")).toHaveCount(0);
});

test("the round banner sits in the top slot of the battlefield, clear of the cards", async ({
  page,
}) => {
  await realTiming(page);
  await page.goto("/");
  await enterDungeon(page);
  const banner = page.locator(".round-banner span");
  await expect(banner).toHaveText("ROUND 1");
  const field = (await page.locator(".battlefield").boundingBox())!;
  const box = (await banner.boundingBox())!;
  expect(
    Math.abs(box.x + box.width / 2 - (field.x + field.width / 2)),
  ).toBeLessThan(2);
  expect(box.y - field.y).toBeLessThan(30);
  for (const card of await page.locator(".combatant").all()) {
    const c = (await card.boundingBox())!;
    expect(
      box.y + box.height <= c.y ||
        box.x + box.width <= c.x ||
        c.x + c.width <= box.x,
    ).toBe(true);
  }
});

test("the round banner stays visible when the system asks for reduced motion", async ({
  page,
}) => {
  await realTiming(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await enterDungeon(page);
  const banner = page.locator(".round-banner span");
  await expect(banner).toHaveText("ROUND 1");
  await expect(banner).toHaveCSS("opacity", "1");
});

test("a new round is announced by a banner before the enemies act", async ({
  page,
}) => {
  await realTiming(page);
  await page.goto("/");
  await enterDungeon(page);
  await previewDone(page);
  let seen = false;
  for (let i = 0; i < 6 && !seen; i++) {
    await page.getByTestId("end-turn").click();
    seen = await page
      .locator(".round-banner")
      .filter({ hasText: "ROUND 2" })
      .waitFor({ timeout: 2500 })
      .then(() => true)
      .catch(() => false);
    if (!seen) await previewDone(page);
  }
  expect(seen).toBe(true);
  // While the banner is up the controls are locked and no thread is drawn.
  await expect(page.getByTestId("end-turn")).toBeDisabled();
  await expect(page.getByTestId("intent-arrows")).toHaveCount(0);
  await expect(page.locator(".round-banner")).toHaveCount(0, { timeout: 3000 });
  await previewDone(page);
  await expect(page.getByTestId("end-turn")).toBeEnabled();
});

test("the turn button passes to the next cat and ends the turn on the last one", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  const button = page.getByTestId("end-turn");
  await expect(button).toHaveText("Pass to Luna");
  await button.click();
  await expect(button).toHaveText("Pass to Miso");
  await button.click();
  await expect(button).toHaveText("End turn");
});

test("energy is explained as per Companion", async ({ page }) => {
  await page.goto("/");
  await enterDungeon(page);
  const counter = page.locator(".actions .round-counter");
  await expect(counter).toContainText("ENERGY");
  await expect(counter).toContainText("Per Companion");
  await expect(counter).toContainText("3 / 3");
  await expect(page.locator(".allies .energy-pips")).toHaveCount(3);
});

test("the chosen party is remembered after a reload", async ({ page }) => {
  await page.goto("/");
  await chooseParty(page, ["Mei", "Tuntun"], ["Luna", "Pursian"]);
  await page.reload();
  const toggle = (name: string) =>
    page
      .locator(".cat-card")
      .filter({ has: page.getByRole("heading", { name, exact: true }) })
      .getByRole("button", { name: /party/ });
  await expect(toggle("Mei")).toHaveText("Remove from party");
  await expect(toggle("Tuntun")).toHaveText("Remove from party");
  await expect(toggle("Miso")).toHaveText("Remove from party");
  await expect(toggle("Luna")).toHaveText("Add to party");
  await expect(toggle("Pursian")).toHaveText("Add to party");
});

test("a broken saved party falls back to the default", async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("catacomb-cats2.party", '["x","miso","miso"]'),
  );
  await page.goto("/");
  await expect(page.locator(".party-count")).toContainText("3");
  await expect(
    page
      .locator(".cat-card")
      .filter({
        has: page.getByRole("heading", { name: "Pursian", exact: true }),
      })
      .getByRole("button", { name: /party/ }),
  ).toHaveText("Remove from party");
});

test("hovering a skill outlines the units it can reach in yellow", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await expect(page.locator(".combatant.aimed")).toHaveCount(0);
  await page.getByRole("button", { name: /^Claw strike/ }).hover();
  await expect(page.locator(".enemies .combatant.aimed")).toHaveCount(1);
  await expect(page.locator(".allies .combatant.aimed")).toHaveCount(0);
  const outline = await page
    .locator(".enemies .combatant.aimed")
    .first()
    .evaluate((el) => getComputedStyle(el).boxShadow);
  expect(outline).toMatch(/255, 216, 74/);
  await pickTarget(page, "e1");
  await page.getByRole("button", { name: /^Claw strike/ }).hover();
  await expect(page.locator(".enemies .combatant.aimed")).toHaveCount(1);
  await page.mouse.move(0, 0);
  await expect(page.locator(".combatant.aimed")).toHaveCount(0);
});

test("a skill under the mouse is outlined only after the threat preview and a short delay", async ({
  page,
}) => {
  await realTiming(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  const claw = page.getByRole("button", { name: /^Claw strike/ });
  await claw.hover();
  const aimed = page.locator(".enemies .combatant.aimed");
  // The cursor rests on the skill while the enemy phase and threads play.
  await expect(
    page.locator('.battlefield[data-previewing="true"]'),
  ).toBeVisible();
  await expect(aimed).toHaveCount(0);
  await previewDone(page);
  await expect(aimed).toHaveCount(0);
  await expect(aimed).toHaveCount(1, { timeout: 3000 });
  // A fresh hover after that is immediate.
  await page.mouse.move(0, 0);
  await expect(aimed).toHaveCount(0);
  await claw.hover();
  expect(await aimed.count()).toBe(1);
});

test("Mei's group heal outlines all living allies and Sweeping embers all enemies", async ({
  page,
}) => {
  await seedSave(page, meiWithRenewal);
  await page.goto("/");
  await chooseParty(page, ["Mei", "Tuntun"], ["Luna", "Pursian"]);
  await enterDungeon(page);
  await advanceToCat(page, "Tuntun");
  await page.getByRole("button", { name: /^Sweeping embers/ }).hover();
  await expect(page.locator(".enemies .combatant.aimed")).toHaveCount(2);
  await advanceToCat(page, "Mei");
  await page.getByRole("button", { name: /^Circle of renewal/ }).hover();
  await expect(page.locator(".allies .combatant.aimed")).toHaveCount(3);
});

test("a skill on cooldown shows a badge above its owner with the turns left", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Dagger line/ }).click();
  const badge = page
    .locator('[data-unit="pip"]')
    .getByRole("button", { name: "Cooldown · Dagger line: 2" });
  await expect(badge).toBeVisible();
  await badge.hover();
  await expect(page.getByRole("tooltip")).toContainText("Ready in 2 turns");
});

test("a short loading screen shows before the battle starts", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "Entering the dungeon…" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Enter the dungeon" }),
  ).toBeDisabled();
  await expect(page.locator(".command-deck")).toBeVisible();
  await expect(page.locator(".entering-overlay")).toHaveCount(0);
  // The scenery is already loaded when the battle appears.
  const loaded = await page.evaluate(() =>
    ["art/crypt.png", "art/characters.png"].every((src) =>
      performance
        .getEntriesByType("resource")
        .some((e) => e.name.endsWith(src)),
    ),
  );
  expect(loaded).toBe(true);
});

test("a missed or evaded attack is announced over its target", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __CATACOMB_CRIT__?: number };
    delete w.__CATACOMB_CRIT__;
    (window as unknown as { __CATACOMB_SEED__: number }).__CATACOMB_SEED__ = 3;
  });
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Claw strike/ }).click();
  await expect(page.locator('[data-unit="e0"] .pop-avoid')).toHaveText(
    /MISS!|EVADED!/,
  );
});

test("hovering Dagger line outlines only the chosen enemy", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Dagger line/ }).hover();
  await expect(page.locator(".allies .combatant.aimed")).toHaveCount(0);
  await expect(page.locator('.enemies [data-unit="e0"].aimed')).toHaveCount(1);
});

test("hovering Healing purr outlines the chosen ally, or Mei when nobody is chosen", async ({
  page,
}) => {
  await seedSave(page, { catLevels: { clover: 3, ember: 3 } });
  await page.goto("/");
  await chooseParty(page, ["Mei", "Tuntun"], ["Luna", "Pursian"]);
  await enterDungeon(page);
  await advanceToCat(page, "Mei");
  const heal = page.getByRole("button", { name: /^Healing purr/ });
  await heal.hover();
  await expect(page.locator(".combatant.aimed")).toHaveCount(1);
  await expect(page.locator('[data-unit="clover"].aimed')).toHaveCount(1);
  await pickTarget(page, "ember");
  await heal.hover();
  await expect(page.locator(".combatant.aimed")).toHaveCount(1);
  await expect(page.locator('[data-unit="ember"].aimed')).toHaveCount(1);
});

test("the cat whose turn it is announces it and actions pause briefly", async ({
  page,
}) => {
  await realTiming(page);
  await page.goto("/");
  await enterDungeon(page);
  await expect(page.locator(".turn-banner")).toHaveText("Your turn!");
  await pickTarget(page, "e0");
  await page.getByRole("button", { name: /^Claw strike/ }).click();
  await expect(page.getByTestId("end-turn")).toBeDisabled();
  await expect(page.getByTestId("end-turn")).toBeEnabled();
});

test("the turn button stays under energy and the skills fit the deck", async ({
  page,
}) => {
  await page.goto("/");
  await enterDungeon(page);
  const deck = (await page.locator(".actions").boundingBox())!;
  const positions: number[] = [];
  for (let i = 0; i < 3; i++) {
    const counter = (await page.locator(".round-counter").boundingBox())!;
    const turn = (await page.getByTestId("end-turn").boundingBox())!;
    expect(turn.y).toBeGreaterThanOrEqual(counter.y + counter.height - 1);
    expect(Math.abs(turn.x - counter.x)).toBeLessThan(2);
    positions.push(Math.round(turn.x));
    const skills = await page
      .locator('.ability-grid:not(.ghost) button[data-testid="ability"]')
      .evaluateAll((els) =>
        els.map((el) => el.getBoundingClientRect().toJSON()),
      );
    for (const b of skills) {
      expect(b.right).toBeLessThanOrEqual(deck.x + deck.width + 1);
      expect(b.left).toBeGreaterThanOrEqual(counter.x + counter.width);
    }
    for (const [j, a] of skills.entries())
      for (const b of skills.slice(j + 1))
        expect(
          a.right <= b.left + 1 ||
            b.right <= a.left + 1 ||
            a.bottom <= b.top + 1 ||
            b.bottom <= a.top + 1,
        ).toBe(true);
    await page.getByTestId("end-turn").click();
  }
  expect(new Set(positions).size).toBe(1);
});

test("Mei's three skills sit in one row inside the deck without clipping", async ({
  page,
}) => {
  await seedSave(page);
  await page.addInitScript(() =>
    localStorage.setItem(
      "catacomb-cats2.party",
      JSON.stringify(["clover", "ember", "miso"]),
    ),
  );
  await page.goto("/");
  await enterDungeon(page);
  await previewDone(page);
  await advanceToCat(page, "Mei");
  const deck = (await page.locator(".actions").boundingBox())!;
  const skills = page.locator(
    '.ability-grid:not(.ghost) button[data-testid="ability"]',
  );
  await expect(skills).toHaveCount(3);
  const rows = await skills.evaluateAll((els) =>
    els.map((el) => ({
      ...el.getBoundingClientRect().toJSON(),
      clipped: el.scrollHeight > el.clientHeight + 1,
    })),
  );
  expect(new Set(rows.map((r) => Math.round(r.top))).size).toBe(1);
  for (const r of rows) {
    expect(r.clipped).toBe(false);
    expect(r.right).toBeLessThanOrEqual(deck.x + deck.width + 1);
  }
});

test("the skills deck keeps the same height for every cat, in both languages", async ({
  page,
}) => {
  await seedSave(page, { catLevels: { clover: 8, miso: 8, ember: 8 } });
  await page.addInitScript(() =>
    localStorage.setItem(
      "catacomb-cats2.party",
      JSON.stringify(["clover", "ember", "miso"]),
    ),
  );
  for (const lang of ["en", "es"]) {
    await page.addInitScript(
      (l) => localStorage.setItem("catacomb-cats2.lang", l),
      lang,
    );
    await page.goto("/");
    await page
      .getByRole("button", { name: /Enter the dungeon|Entrar/ })
      .click();
    await expect(page.locator(".command-deck")).toBeVisible();
    await previewDone(page);
    const heights = new Set<number>();
    for (let i = 0; i < 3; i++) {
      await pickTarget(page, "e0");
      heights.add(
        Math.round((await page.locator(".command-deck").boundingBox())!.height),
      );
      await page.getByTestId("end-turn").click();
      await previewDone(page);
    }
    expect(heights.size).toBe(1);
  }
});

test("a chosen skin changes the sprite sheet and persists", async ({
  page,
}) => {
  await seedSave(page, { fishbones: 100 });
  await page.goto("/");
  await expect(
    page.getByLabel("Skin for Pursian").locator("option"),
  ).toHaveCount(1);
  const shop = page.getByRole("region", { name: "Camp shop" });
  await shop
    .getByRole("button", { name: /^Buy .*Pursian.* for 80 Fishbones/ })
    .first()
    .click();
  await expect(
    page.getByLabel("Skin for Pursian").locator("option"),
  ).toHaveCount(2);
  await page.getByLabel("Skin for Pursian").selectOption("1");
  const sprite = page
    .locator(".cat-card", { hasText: "Pursian" })
    .locator(".sprite");
  await expect(sprite).toHaveClass(/skin-1/);
  await page.reload();
  await expect(page.getByLabel("Skin for Pursian")).toHaveValue("1");
  await expect(
    page.locator(".cat-card", { hasText: "Pursian" }).locator(".sprite"),
  ).toHaveClass(/skin-1/);
});

test("every camp card shows all its rows without overlap, in both languages", async ({
  page,
}) => {
  for (const lang of ["en", "es"]) {
    await page.addInitScript(
      (l) => localStorage.setItem("catacomb-cats2.lang", l),
      lang,
    );
    await page.goto("/");
    const cards = page.locator(".cat-card");
    await expect(cards).toHaveCount(5);
    const rows = [
      ".portrait-stage",
      ".cat-name-line",
      ".role",
      ".stats",
      ".party-toggle",
      "label.equipment-label",
    ];
    const layout = await cards.evaluateAll((els, selectors) => {
      const box = (e: Element) => {
        const r = e.getBoundingClientRect();
        return { x: r.x, y: r.y, w: r.width, h: r.height };
      };
      return els.map((card) => ({
        card: box(card),
        rows: selectors.map((s) => {
          const e = card.querySelector(s);
          return e
            ? {
                ...box(e),
                clipped: e.scrollHeight > e.clientHeight + 1,
                text: (e.textContent ?? "").trim().length,
              }
            : null;
        }),
      }));
    }, rows);
    for (const { card, rows: found } of layout) {
      const shown = found.map((r, i) => {
        expect(r, `${lang}: ${rows[i]} exists`).not.toBeNull();
        return r!;
      });
      shown.forEach((r, i) => {
        expect(r.h, `${lang}: ${rows[i]} is visible`).toBeGreaterThan(5);
        expect(r.clipped, `${lang}: ${rows[i]} is not clipped`).toBe(false);
        expect(r.x).toBeGreaterThanOrEqual(card.x - 1);
        expect(r.x + r.w).toBeLessThanOrEqual(card.x + card.w + 1);
        expect(
          r.y + r.h,
          `${lang}: ${rows[i]} stays in its card`,
        ).toBeLessThanOrEqual(card.y + card.h + 1);
      });
      for (let i = 1; i < shown.length; i++)
        expect(
          shown[i]!.y,
          `${lang}: ${rows[i]} sits below ${rows[i - 1]}`,
        ).toBeGreaterThanOrEqual(shown[i - 1]!.y + shown[i - 1]!.h - 1);
    }
    // Rows line up across the five cats and the cards never overlap.
    rows.forEach((_, i) => {
      const tops = layout.map((l) => Math.round(l.rows[i]!.y));
      expect(new Set(tops).size, `${lang}: ${rows[i]} aligns`).toBe(1);
    });
    for (let i = 1; i < layout.length; i++)
      expect(layout[i]!.card.x).toBeGreaterThanOrEqual(
        layout[i - 1]!.card.x + layout[i - 1]!.card.w - 1,
      );
    // The roster dock holds the cards and never runs under the camp upgrades.
    const dock = (await page.locator(".roster-dock").boundingBox())!;
    const upgrades = (await page.locator(".camp-upgrades").boundingBox())!;
    for (const { card } of layout) {
      expect(card.x).toBeGreaterThanOrEqual(dock.x - 1);
      expect(card.x + card.w).toBeLessThanOrEqual(dock.x + dock.width + 1);
      expect(card.y + card.h).toBeLessThanOrEqual(dock.y + dock.height + 1);
    }
    const apart =
      dock.x + dock.width <= upgrades.x + 1 ||
      upgrades.x + upgrades.width <= dock.x + 1 ||
      dock.y + dock.height <= upgrades.y + 1 ||
      upgrades.y + upgrades.height <= dock.y + 1;
    expect(apart, `${lang}: dock and upgrades do not overlap`).toBe(true);
  }
});

test("ten quick clicks on the Burrow lantern pay out and stop after five", async ({
  page,
}) => {
  await page.goto("/");
  const fishbones = page.locator(".currency");
  await expect(fishbones).toHaveText(/^30 Fishbones/);
  const lamp = page.locator(".lamp-hotspot");
  for (let i = 0; i < 10; i++) await lamp.dispatchEvent("click");
  await expect(fishbones).toHaveText(/^1030 Fishbones/);
  await expect(page.getByRole("status")).toContainText("+1000 Fishbones");
  for (let i = 0; i < 60; i++) await lamp.dispatchEvent("click");
  await expect(fishbones).toHaveText(/^5030 Fishbones/);
});

test("progress exports to a file and imports back, rejecting a bad file", async ({
  page,
}) => {
  await seedSave(page, { fishbones: 77 });
  await page.goto("/");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export progress" }).click();
  const file = await (await download).path();
  const picker = page.locator('.save-file input[type="file"]');
  await picker.setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("nonsense"),
  });
  await expect(page.locator(".notice")).toContainText("Nothing was changed");
  await expect(page.locator(".currency")).toContainText("77 Fishbones");
  // The lantern shortcut changes the Fishbones before the import puts it back.
  const lamp = page.locator(".lamp-hotspot");
  for (let i = 0; i < 10; i++) await lamp.dispatchEvent("click");
  await expect(page.locator(".currency")).toContainText("1077 Fishbones");
  page.once("dialog", (dialog) => void dialog.accept());
  await picker.setInputFiles(file);
  await expect(page.locator(".currency")).toHaveText(/^77 Fishbones/);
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

test("the Run map shows both nodes, keeps them on retreat and reload, and an Elite changes the room", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __CATACOMB_MAP__: boolean;
      __CATACOMB_SEED__?: number;
    };
    w.__CATACOMB_MAP__ = true;
    // A fresh random combat seed on every entry, as in the real game.
    delete w.__CATACOMB_SEED__;
  });
  // Loot seed 7 draws a Treasure for Step 1.
  await seedSave(page, { lootSeeds: { catacombs: 7 } });
  await page.goto("/");
  const enter = page.getByRole("button", { name: "Enter the dungeon" });
  const cards = page.locator(".map-cards button");
  await enter.click();
  await expect(page.getByRole("heading", { name: "Run map" })).toBeFocused();
  await expect(cards).toHaveCount(2);
  await expect(page.locator(".map-step.current")).toHaveAttribute(
    "aria-current",
    "step",
  );
  await expect(page.locator(".map-steps > li")).toHaveCount(3);
  const elite = cards.filter({ hasText: "Elite" });
  const treasure = cards.filter({ hasText: "Treasure" });
  await expect(elite).toContainText("Crypt rat, Grave charger");
  await expect(treasure).toContainText("Crypt rat, Moss slime");
  const offer = (await page.locator(".map-steps").textContent())!;
  for (let i = 0; i < 2; i++) {
    await page.getByRole("button", { name: "Retreat to lobby" }).click();
    await enter.click();
    await expect(page.locator(".map-steps")).toHaveText(offer);
  }
  await page.reload();
  await enter.click();
  await expect(page.locator(".map-steps")).toHaveText(offer);
  await elite.press("Enter");
  await expect(page.locator(".enemies .combatant")).toHaveCount(2);
  await expect(page.locator(".enemies")).toContainText("Grave charger");
});

test("a run opens by picking one of three Relics", async ({ page }) => {
  await page.addInitScript(() => {
    (
      window as unknown as { __CATACOMB_RELICS__: boolean }
    ).__CATACOMB_RELICS__ = true;
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  const cards = page.locator(".relic-cards button");
  await expect(cards).toHaveCount(3);
  const name = await cards.first().locator("strong").innerText();
  await cards.first().press("Enter");
  await expect(page.locator(".command-deck")).toBeVisible();
  await expect(page.locator(".held-relics")).toContainText(name);
});

test("retreating or reloading does not re-roll the Relic offer", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as {
      __CATACOMB_RELICS__: boolean;
      __CATACOMB_SEED__?: number;
    };
    w.__CATACOMB_RELICS__ = true;
    // A fresh random combat seed on every entry, as in the real game.
    delete w.__CATACOMB_SEED__;
  });
  await page.goto("/");
  const enter = page.getByRole("button", { name: "Enter the dungeon" });
  const names = page.locator(".relic-cards button strong");
  await enter.click();
  await expect(names).toHaveCount(3);
  const offer = await names.allInnerTexts();
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Retreat to lobby" }).click();
    await enter.click();
    await expect(names).toHaveText(offer);
  }
  await page.reload();
  await enter.click();
  await expect(names).toHaveText(offer);
});

test("a won run picks a Relic at the start and at each Treasure (never at a Campfire), and frees the loot seed", async ({
  page,
}) => {
  test.slow();
  // The naive bot wins the tougher M1 Catacombs only with some seeds; this one is pinned.
  await page.addInitScript(() => {
    (window as unknown as { __CATACOMB_SEED__: number }).__CATACOMB_SEED__ = 1;
  });
  // Moonwell gives the bot the extra AP the stronger Catacombs need.
  await seedSave(page, {
    boughtSkills: ["surge"],
    skills: { luna: ["fury", "surge"] },
  });
  await page.addInitScript(() => {
    const w = window as unknown as {
      __CATACOMB_RELICS__: boolean;
      __CATACOMB_MAP__: boolean;
    };
    w.__CATACOMB_RELICS__ = true;
    w.__CATACOMB_MAP__ = true;
  });
  await page.goto("/");
  // Tuntun's Boons replace the flat damage the rooms used to give.
  const cat = (name: string) =>
    page
      .locator(".cat-card")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await cat("Pursian")
    .getByRole("button", { name: "Remove from party" })
    .click();
  await cat("Tuntun").getByRole("button", { name: "Add to party" }).click();
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  const cards = page.locator(".relic-cards:not(.boon-cards) button");
  const boons = page.locator(".boon-cards button");
  const treasure = page.locator(".map-cards button", { hasText: "Treasure" });
  const campfire = page.locator(".map-cards button", { hasText: "Campfire" });
  const eventNode = page.locator(".map-cards button", { hasText: "Event" });
  const vendor = page.getByRole("button", { name: "Leave the Vendor" });
  const safeChoice = page
    .locator(".event-choices button")
    .filter({ hasNotText: /% chance|loses|extra fight|Curse/ });
  const goOn = page.getByRole("button", { name: "Continue", exact: true });
  const rest = page.getByRole("button", { name: /^Rest/ });
  const next = page.getByRole("button", { name: "Continue to next room" });
  const won = page.getByRole("heading", { name: "The burrow has its heroes." });
  const end = page.getByTestId("end-turn");
  let picks = 0;
  let treasures = 0;
  for (let action = 0; action < 150 && !(await won.isVisible()); action++) {
    await expect(
      cards
        .first()
        .or(treasure)
        .or(campfire)
        .or(eventNode)
        .or(vendor)
        .or(safeChoice.first())
        .or(goOn)
        .or(rest)
        .or(boons.first())
        .or(next)
        .or(won)
        .or(end)
        .first(),
    ).toBeVisible();
    if (await won.isVisible()) break;
    if (await rest.isVisible()) {
      await rest.click();
      continue;
    }
    if (await treasure.isVisible()) {
      await treasure.click();
      treasures++;
      continue;
    }
    if (await vendor.isVisible()) {
      await vendor.click();
      continue;
    }
    if (await goOn.isVisible()) {
      await goOn.click();
      continue;
    }
    if (await safeChoice.first().isVisible()) {
      await safeChoice.first().click();
      continue;
    }
    if (await eventNode.isVisible()) {
      await eventNode.click();
      continue;
    }
    if (await campfire.isVisible()) {
      await campfire.click();
      continue;
    }
    if (await boons.first().isVisible()) {
      await boons.first().click();
      continue;
    }
    if (await cards.first().isVisible()) {
      await expect(cards).toHaveCount(3);
      await cards.first().click();
      picks++;
      continue;
    }
    if (await next.isVisible()) {
      await next.click();
      continue;
    }
    const foe = page.locator(".enemies .combatant:not(.dead) .unit-target");
    // The last blow can land just before the room screen replaces the field.
    if (!(await foe.count())) continue;
    await foe.first().click();
    await playBestSkill(page);
  }
  await expect(won).toBeVisible();
  // Events can add a Relic offer of their own.
  expect(picks).toBeGreaterThanOrEqual(1 + treasures);
  const saved = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!),
    saveKey,
  );
  // Gear is never banked, and the won Run frees the loot seed.
  expect(saved.version).toBe(8);
  expect(saved.lootSeeds).toEqual({});
});

test("a won fight offers three Boons, the pick is focused and shows on the skill", async ({
  page,
}) => {
  await page.goto("/");
  const card = (name: string) =>
    page
      .locator(".cat-card")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });
  await card("Pursian")
    .getByRole("button", { name: "Remove from party" })
    .click();
  await card("Tuntun").getByRole("button", { name: "Add to party" }).click();
  await enterDungeon(page);
  const heading = page.getByRole("heading", { name: "Choose a Boon" });
  for (let action = 0; action < 120; action++) {
    if (await heading.isVisible()) break;
    await page
      .locator(
        '[data-unit="e0"] .unit-target:not([disabled]), [data-unit="e1"] .unit-target:not([disabled]), [data-unit="e2"] .unit-target:not([disabled])',
      )
      .first()
      .click({ timeout: 1000 })
      .catch(() => undefined);
    const basic = page.getByTestId("ability").first();
    const end = page.locator('[data-testid="end-turn"]:not([disabled])');
    // The basic attack is always the first skill; when it cannot be used the turn passes.
    if ((await basic.count()) && (await basic.isEnabled({ timeout: 500 })))
      await basic.click({ timeout: 1000, force: true }).catch(() => undefined);
    else if (await end.count())
      await end.click({ timeout: 1000 }).catch(() => undefined);
    await page.waitForTimeout(100);
  }
  await expect(heading).toBeFocused();
  const offers = page.locator(".relic-cards button");
  await expect(offers).toHaveCount(3);
  await expect(offers.first()).toContainText(/Tuntun|Miso|Luna/);
  await offers.first().press("Enter");
  await expect(
    page.getByRole("button", { name: /Continue to next room/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Continue to next room/ }).click();
  await expect(page.locator(".boon-tags").first()).toContainText("Boons:");
});

test("a Campfire shows each Companion's HP, and Rest starts the fight", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __CATACOMB_MAP__: boolean };
    w.__CATACOMB_MAP__ = true;
  });
  // Loot seed 4 draws a Campfire for Step 1.
  await seedSave(page, { lootSeeds: { catacombs: 4 } });
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await page
    .locator(".map-cards button", { hasText: "Campfire" })
    .press("Enter");
  await expect(page.getByRole("heading", { name: "Campfire" })).toBeFocused();
  await expect(page.locator(".camp-party li")).toHaveCount(3);
  await expect(page.locator(".camp-party li").first()).toContainText("HP");
  await page.getByRole("button", { name: /^Rest/ }).click();
  await expect(page.getByTestId("end-turn")).toBeVisible();
});

test("an Event shows its story and odds, then the result before the fight", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __CATACOMB_MAP__: boolean };
    w.__CATACOMB_MAP__ = true;
  });
  // Loot seed 1 draws an Event for Step 1.
  await seedSave(page, { lootSeeds: { catacombs: 1 } });
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await page.locator(".map-cards button", { hasText: "Event" }).press("Enter");
  const heading = page.locator("#event-heading");
  await expect(heading).toBeFocused();
  const choices = page.locator(".event-choices button");
  expect(await choices.count()).toBeGreaterThanOrEqual(2);
  await expect(page.locator(".event-choices")).toContainText(/\d+% chance/);
  await choices.last().click();
  await expect(page.locator(".event-result")).toBeVisible();
  await expect(heading).toBeFocused();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page
      .getByTestId("end-turn")
      .or(page.getByRole("heading", { name: /Boon|Relic/ })),
  ).toBeVisible();
});

test("a Vendor shows prices, sells Gear for gold and the Gear can be worn there", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__CATACOMB_MAP__ = true;
    w.__CATACOMB_RELICS__ = false;
  });
  // Loot seed 2 draws a Vendor for Step 1.
  await seedSave(page, { lootSeeds: { catacombs: 2 } });
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await page.locator(".map-cards button", { hasText: "Vendor" }).press("Enter");
  await expect(page.getByRole("heading", { name: "Vendor" })).toBeFocused();
  // Broke: every price is shown and nothing can be bought or rerolled.
  const stock = page.locator(".vendor-stock li");
  await expect(stock.first()).toContainText("gold");
  await expect(stock.first().getByRole("button")).toBeDisabled();
  await expect(
    page.getByRole("button", { name: /^Reroll the stock for 20 gold/ }),
  ).toBeDisabled();
});

test("a Vendor purchase spends gold and the Gear is worn on the spot", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__CATACOMB_MAP__ = true;
    w.__CATACOMB_RELICS__ = false;
    w.__CATACOMB_GOLD__ = 100;
  });
  await seedSave(page, { lootSeeds: { catacombs: 2 } });
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await page.locator(".map-cards button", { hasText: "Vendor" }).press("Enter");
  await expect(page.getByText("Gold: 100", { exact: true })).toBeVisible();
  // The first slot sells Common or Rare Gear; its price changes to "Sold" after buying.
  const gear = page.locator(".vendor-stock li").first();
  await expect(gear).toContainText(/\d+ gold/);
  const name = (await gear.locator("strong").textContent())!;
  await gear.getByRole("button", { name: /^Buy / }).press("Enter");
  await expect(page.getByText("Gold: 70", { exact: true })).toBeVisible();
  await expect(gear.getByRole("button")).toBeDisabled();
  const panel = page.getByRole("region", { name: /Gear/ });
  await panel.getByRole("button", { name: new RegExp(`^${name}`) }).click();
  await panel.getByRole("button", { name: /^Miso, slot 1/ }).press("Enter");
  await expect(
    panel.getByRole("button", { name: `Miso, slot 1: ${name}` }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Leave the Vendor" }).click();
  await expect(page.getByTestId("end-turn")).toBeVisible();
});

test("an unlock bought in the camp shop shows up in a Run", async ({
  page,
}) => {
  await page.addInitScript(() => {
    (window as unknown as Record<string, unknown>).__CATACOMB_RELICS__ = true;
  });
  await seedSave(page, { fishbones: 400 });
  await page.goto("/");
  const shop = page.getByRole("region", { name: "Camp shop" });
  await shop
    .getByRole("button", { name: "Buy Packed satchel for 200 Fishbones" })
    .press("Enter");
  await expect(page.locator(".currency")).toHaveText("200 Fishbones");
  await shop.getByLabel("Gear in the satchel").selectOption("Snack bag");
  await shop
    .getByRole("button", { name: "Buy Fortune reading for 150 Fishbones" })
    .click();
  await expect(
    shop
      .getByRole("list", { name: "Camp services" })
      .getByText("Unlocked", { exact: true }),
  ).toHaveCount(2);
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await page
    .getByRole("button", { name: "Fortune reading: offer again" })
    .click();
  await expect(
    page.getByRole("button", { name: "Fortune reading used" }),
  ).toBeDisabled();
  await page.locator(".relic-cards button").first().click();
  await expect(page.getByText("Gear: Snack bag")).toBeVisible();
});

test("Gear in the Run bag is equipped from the map screen and taken off again", async ({
  page,
}) => {
  await seedSave(page);
  await page.addInitScript(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__CATACOMB_GEAR__ = ["Snack bag", "Thorn ring", "Brave bell"];
    w.__CATACOMB_RELICS__ = false;
    w.__CATACOMB_MAP__ = true;
  });
  await page.goto("/");
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.getByText("Gold: 0", { exact: true })).toBeVisible();
  const panel = page.getByRole("region", { name: /Gear/ });
  await expect(panel).toBeVisible();
  // Slots wait for a piece to be picked.
  await expect(
    panel.getByRole("button", { name: /^Miso, slot 1/ }),
  ).toBeDisabled();
  await panel.getByRole("button", { name: /^Snack bag/ }).click();
  await panel.getByRole("button", { name: /^Miso, slot 1/ }).press("Enter");
  await expect(
    panel.getByRole("button", { name: "Miso, slot 1: Snack bag" }),
  ).toBeVisible();
  await expect(panel.getByRole("button", { name: /^Snack bag/ })).toContainText(
    "Worn by Miso",
  );
  await panel
    .getByRole("button", { name: "Take off Snack bag from Miso" })
    .press("Enter");
  await expect(
    panel.getByRole("button", { name: "Miso, slot 1: empty" }),
  ).toBeVisible();
});

test("the camp shows no decorations until they have pixel art", async ({
  page,
}) => {
  // A save that bought and earned decorations before they were hidden.
  await seedSave(page, {
    fishbones: 500,
    decorations: ["rug", "candle"],
    decorationsOn: ["rug", "candle"],
  });
  await page.goto("/");
  await expect(page.locator(".burrow-scene")).toBeVisible();
  await expect(page.locator("[class*='decor']")).toHaveCount(0);
  await expect(page.getByText(/decorations/i)).toHaveCount(0);
  await expect(page.getByText("Show in camp")).toHaveCount(0);
});

test("the sound panel mutes, sets volumes and remembers them after a reload", async ({
  page,
}) => {
  await seedSave(page);
  await page.goto("/");
  await page.getByRole("button", { name: "Sound", exact: true }).click();
  const panel = page.getByRole("group", { name: "Sound settings" });
  await expect(
    panel.getByRole("slider", { name: /Effects volume/ }),
  ).toHaveValue("50");
  await expect(panel.getByRole("slider", { name: /Music volume/ })).toHaveValue(
    "0",
  );
  await panel.getByRole("checkbox", { name: "Mute all" }).check();
  await panel.getByRole("slider", { name: /Music volume/ }).fill("30");
  await page.reload();
  await page.getByRole("button", { name: "Sound off" }).click();
  const again = page.getByRole("group", { name: "Sound settings" });
  await expect(again.getByRole("checkbox", { name: "Mute all" })).toBeChecked();
  await expect(again.getByRole("slider", { name: /Music volume/ })).toHaveValue(
    "30",
  );
});

test("the camp lists Achievements earned from past Runs and remembers them", async ({
  page,
}) => {
  await seedSave(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      "catacomb-cats2.runs",
      JSON.stringify([
        {
          id: "a",
          expedition: "catacombs",
          party: ["miso", "luna", "pip"],
          room: 2,
          won: true,
          difficulty: "normal",
        },
      ]),
    );
  });
  await page.goto("/");
  const list = page.getByRole("region", { name: "Achievements" });
  const first = list.getByRole("listitem").filter({ hasText: "First victory" });
  await expect(first.getByText("Earned")).toBeVisible();
  const five = list
    .getByRole("listitem")
    .filter({ hasText: "Seasoned explorers" });
  await expect(five.getByText("1 / 5")).toBeVisible();
  await expect(list.getByText("Win 5 Runs.")).toBeVisible();
  const saved = await page.evaluate(
    (key) =>
      JSON.parse(localStorage.getItem(key)!) as { achievements: string[] },
    saveKey,
  );
  expect(saved.achievements).toContain("first-win");
});

test("an unlocked Achievement is announced", async ({ page }) => {
  await seedSave(page);
  await page.addInitScript(() => {
    localStorage.setItem(
      "catacomb-cats2.runs",
      JSON.stringify([
        {
          id: "a",
          expedition: "catacombs",
          party: ["miso", "luna", "pip"],
          room: 2,
          won: true,
          difficulty: "normal",
        },
      ]),
    );
  });
  await page.goto("/");
  await expect(page.getByRole("status")).toContainText(
    "Achievements unlocked.",
  );
  const item = page
    .getByRole("region", { name: "Achievements" })
    .getByRole("listitem")
    .filter({ hasText: "First victory" });
  await expect(item.getByText("Earned")).toBeVisible();
});

test("Moss Warrens opens after three Catacombs wins and the choice is kept", async ({
  page,
}) => {
  await seedSave(page, { expeditionWins: { catacombs: 1 } });
  await page.goto("/");
  await expect(
    page.getByRole("radio", { name: /^Moss Warrens/ }),
  ).toBeDisabled();
  await expect(page.getByText("The Catacombs wins 1/3")).toBeVisible();
  await expect(page.getByRole("radio", { name: /^Bone Vault/ })).toBeDisabled();
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.expeditionWins.catacombs = 3;
    localStorage.setItem(key, JSON.stringify(save));
  }, saveKey);
  await page.reload();
  await page.getByRole("radio", { name: /^Moss Warrens/ }).check();
  await page.reload();
  await expect(
    page.getByRole("radio", { name: /^Moss Warrens/ }),
  ).toBeChecked();
  await expect(
    page.getByRole("heading", { name: "Moss Warrens" }),
  ).toBeVisible();
});

test("a Warrens fight uses its own background and enemy art", async ({
  page,
}) => {
  await seedSave(page, { expeditionWins: { catacombs: 3 } });
  await page.goto("/");
  await page.getByRole("radio", { name: /^Moss Warrens/ }).check();
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".battlefield")).toHaveCSS(
    "background-image",
    /warrens\.webp/,
  );
  await expect(page.locator(".enemies .sprite").first()).toHaveCSS(
    "background-image",
    /characters-warrens\.png/,
  );
});

test("a Bone Vault fight uses its own background and enemy art", async ({
  page,
}) => {
  await seedSave(page, { expeditionWins: { catacombs: 3, warrens: 5 } });
  await page.goto("/");
  await page.getByRole("radio", { name: /^Bone Vault/ }).check();
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".battlefield")).toHaveCSS(
    "background-image",
    /vault\.webp/,
  );
  await expect(page.locator(".enemies .sprite").first()).toHaveCSS(
    "background-image",
    /characters-vault\.png/,
  );
});

test("the Warrens Spore imp announces poison and the status shows it", async ({
  page,
}, info) => {
  await seedSave(page, { expeditionWins: { catacombs: 3 } });
  await page.addInitScript(() =>
    localStorage.setItem("catacomb-cats2.expedition", "warrens"),
  );
  await page.goto("/");
  await enterDungeon(page);
  await previewDone(page);
  await page.getByRole("button", { name: "Target Spore imp" }).hover();
  const note = page.getByTestId("intent-note");
  await expect(note).toContainText("Poison");
  await page.screenshot({ path: info.outputPath("intent.png") });
  const badge = page.getByRole("button", { name: "Poison: 4" });
  for (let i = 0; i < 4 && !(await badge.count()); i++)
    await page.getByTestId("end-turn").click();
  await badge.first().focus();
  await page.screenshot({ path: info.outputPath("status.png") });
  await page
    .locator("select")
    .filter({ hasText: "Español" })
    .selectOption("es");
  await expect(
    page.getByRole("button", { name: "Veneno: 4" }).first(),
  ).toBeVisible();
});

test("Bone Vault opens after five Warrens wins and a Run starts there", async ({
  page,
}) => {
  await seedSave(page, { expeditionWins: { catacombs: 3, warrens: 4 } });
  await page.goto("/");
  await expect(page.getByRole("radio", { name: /^Bone Vault/ })).toBeDisabled();
  await expect(page.getByText("Moss Warrens wins 4/5")).toBeVisible();
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.expeditionWins.warrens = 5;
    localStorage.setItem(key, JSON.stringify(save));
  }, saveKey);
  await page.reload();
  await page.getByRole("radio", { name: /^Bone Vault/ }).check();
  await page.reload();
  await expect(page.getByRole("radio", { name: /^Bone Vault/ })).toBeChecked();
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".enemies .combatant")).toHaveCount(3);
  await expect(page.locator(".enemies")).toContainText("Bone sentry");
});

test("The Final Hall opens after five Bone Vault wins and a Run starts there", async ({
  page,
}) => {
  await seedSave(page, {
    expeditionWins: { catacombs: 3, warrens: 5, vault: 4 },
  });
  await page.goto("/");
  await expect(
    page.getByRole("radio", { name: /The Final Hall/ }),
  ).toBeDisabled();
  await expect(page.getByText("Bone Vault wins 4/5")).toBeVisible();
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.expeditionWins.vault = 5;
    localStorage.setItem(key, JSON.stringify(save));
  }, saveKey);
  await page.reload();
  await page.getByRole("radio", { name: /The Final Hall/ }).check();
  await expect(page.getByText("2 chambers · 1 crown")).toBeVisible();
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".room-path span")).toHaveText([
    "01 Entrance",
    "02 Boss chamber",
  ]);
});

test("a Final Hall fight uses its own background and enemy art", async ({
  page,
}) => {
  await seedSave(page, {
    expeditionWins: { catacombs: 3, warrens: 5, vault: 5 },
  });
  await page.goto("/");
  await page.getByRole("radio", { name: /^The Final Hall/ }).check();
  await page.getByRole("button", { name: "Enter the dungeon" }).click();
  await expect(page.locator(".battlefield")).toHaveCSS(
    "background-image",
    /hall\.webp/,
  );
  await expect(page.locator(".enemies .sprite").first()).toHaveCSS(
    "background-image",
    /characters-hall\.png/,
  );
});

test("the camp marks The Final Hall as finished after a win", async ({
  page,
}) => {
  await seedSave(page, {
    expeditionWins: { catacombs: 3, warrens: 5, vault: 5, hall: 1 },
  });
  await page.goto("/");
  await expect(
    page.locator("label", { hasText: "The Final Hall" }).getByText("Finished"),
  ).toBeVisible();
  await expect(
    page.locator("label", { hasText: "Bone Vault" }).getByText("Finished"),
  ).toHaveCount(0);
});

test("finishing The Final Hall unlocks the Gilded Skin for every cat", async ({
  page,
}) => {
  await seedSave(page, { expeditionWins: { catacombs: 3 } });
  await page.goto("/");
  await expect(
    page.getByLabel("Skin for Miso").locator("option", { hasText: "Gilded" }),
  ).toHaveCount(0);
  await page.evaluate((key) => {
    const save = JSON.parse(localStorage.getItem(key)!);
    save.expeditionWins.hall = 1;
    localStorage.setItem(key, JSON.stringify(save));
  }, saveKey);
  await page.reload();
  await page
    .getByLabel("Skin for Miso")
    .selectOption({ label: "Gilded Knight" });
  await expect(
    page
      .locator(".cat-card")
      .filter({ hasText: "Miso" })
      .locator(".sprite.skin-3"),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Skin for Miso")).toHaveValue("3");
});
