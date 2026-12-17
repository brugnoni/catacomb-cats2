import { describe, expect, it } from "vitest";
import {
  createRun,
  endTurn,
  enemyIntent,
  initialProgress,
  nextRoom,
  type Run,
} from "./game";
import { translateEngine } from "./engineText";

const PARTY = ["miso", "luna", "pip"];
const unlocked = {
  ...initialProgress(),
  expeditionWins: { catacombs: 3, warrens: 5 },
};
const captain = (r: Run) => r.enemies.find((e) => e.name === "Bone sentry")!;
const others = (r: Run) => r.enemies.filter((e) => e !== captain(r));

/** A Room of a Run (0-2) with cats that sit through the fight. */
function room(expedition: string, n: number) {
  let r = createRun(unlocked, PARTY, 1, { expedition });
  for (let i = 0; i < n; i++) {
    r.status = "reward";
    r = nextRoom(r);
  }
  for (const u of r.party) u.hp = u.maxHp = 9999;
  return r;
}
const rounds = (r: Run, n: number) => {
  const end = r.round + n;
  while (r.round < end) r = endTurn(r);
  return r;
};

describe("Vault captain reassembles", () => {
  it("raises every fallen ally at half HP once and declares it", () => {
    let r = room("vault", 2);
    const [a, b] = others(r);
    a!.hp = 0;
    b!.hp = 0;
    captain(r).hp = Math.floor(captain(r).maxHp / 2);
    r = rounds(r, 1);
    expect(enemyIntent(r, captain(r))!.label).toBe("Reassemble");
    r = rounds(r, 1);
    for (const u of others(r)) expect(u.hp).toBeGreaterThan(0);
    expect(others(r)[0]!.hp).toBeLessThanOrEqual(
      Math.ceil(others(r)[0]!.maxHp / 2),
    );
    expect(r.log.filter((l) => l.includes("reassembles"))).toHaveLength(2);
    // Raised once per Room: a second fall stays fallen.
    others(r)[0]!.hp = 0;
    r = rounds(r, 6);
    expect(r.log.filter((l) => l.includes("reassembles"))).toHaveLength(2);
  });

  it("raises nothing above half HP or with no fallen ally", () => {
    let r = room("vault", 2);
    others(r)[0]!.hp = 0;
    captain(r).hp = Math.floor(captain(r).maxHp / 2) + 1;
    r = rounds(r, 3);
    expect(r.log.some((l) => l.includes("reassembles"))).toBe(false);
    let alive = room("vault", 2);
    captain(alive).hp = Math.floor(captain(alive).maxHp / 2);
    alive = rounds(alive, 3);
    expect(alive.log.some((l) => l.includes("reassembles"))).toBe(false);
  });

  it("raises nothing if the captain falls first", () => {
    let r = room("vault", 2);
    others(r)[0]!.hp = 0;
    captain(r).hp = 0;
    r = rounds(r, 1);
    expect(r.log.some((l) => l.includes("reassembles"))).toBe(false);
  });

  it("is only the boss Room's sentry in the Vault", () => {
    const r = room("vault", 1);
    others(r)[0]!.hp = 0;
    const sentry = captain(r);
    sentry.hp = 1;
    expect(rounds(r, 3).log.some((l) => l.includes("reassembles"))).toBe(false);
    const cat = room("catacombs", 1);
    captain(cat).hp = 1;
    others(cat)[0]!.hp = 0;
    expect(rounds(cat, 3).log.some((l) => l.includes("reassembles"))).toBe(
      false,
    );
  });

  it("is translated", () => {
    const es = (t: string) => `ES ${t}`;
    expect(
      translateEngine(es, "Bone sentry reassembles Bone squire (20/40)."),
    ).toMatch(/^ES /);
  });
});
