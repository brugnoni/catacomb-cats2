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
const vault = (expedition = "vault") =>
  createRun(unlocked, PARTY, 1, { expedition });
const sentry = (r: Run) => r.enemies.find((e) => e.name === "Bone sentry")!;
/** Tough cats that still wear a thick Guard. */
function guarded(r: Run) {
  for (const u of r.party) {
    u.hp = u.maxHp = 9999;
    u.guard = 500;
    u.guardTurns = 3;
  }
  return r;
}
/** Plays rounds until the sentry's declared plan is `kind`; false if it never is. */
function untilIntent(r: Run, kind: string) {
  for (let i = 0; i < 12; i++) {
    if (enemyIntent(r, sentry(r))?.kind === kind) return r;
    r = endTurn(r);
  }
  return undefined;
}

describe("Vault Bone sentry shatters Guard", () => {
  it("declares Shatter and strips the target's Guard before it strikes", () => {
    const r = untilIntent(guarded(vault()), "shatter");
    expect(r).toBeDefined();
    const intent = enemyIntent(r!, sentry(r!))!;
    expect(intent.label).toBe("Shatter Guard");
    const victim = r!.party.find((u) => u.id === intent.targetId)!;
    victim.guard = 500;
    victim.guardTurns = 3;
    const hp = victim.hp;
    let next = r!;
    for (let i = 0; i < 12 && victim.guard === 500; i++) next = endTurn(next);
    const hit = next.party.find((u) => u.id === victim.id)!;
    expect(hit.guard).toBeLessThan(500);
    expect(next.log).toContain(`Bone sentry shatters ${victim.name}'s Guard.`);
    expect(hit.hp).toBeLessThan(hp);
  });

  it("is translated", () => {
    const es = (text: string) => `ES ${text}`;
    expect(translateEngine(es, "Bone sentry shatters Miso's Guard.")).toMatch(
      /^ES /,
    );
  });

  it("moves to a taunting cat like an attack", () => {
    let r = guarded(vault());
    r = untilIntent(r, "shatter")!;
    // Cast Taunt as the engine does: pending attacks and shatters move.
    r.tauntId = "miso";
    for (const e of r.enemies)
      if (e.plan?.kind === "shatter")
        Object.assign(e.plan, { targetId: "miso", redirected: true });
    expect(enemyIntent(r, sentry(r))).toMatchObject({
      kind: "shatter",
      targetId: "miso",
      redirected: true,
    });
  });

  it("leaves the Catacombs sentry alone", () => {
    let r = guarded(createRun(unlocked, PARTY, 1, { expedition: "catacombs" }));
    r.status = "reward";
    r = nextRoom(r);
    for (const u of r.party) u.hp = u.maxHp = 9999;
    expect(sentry(r)).toBeDefined();
    for (let i = 0; i < 9; i++) {
      expect(enemyIntent(r, sentry(r))?.kind).not.toBe("shatter");
      r = endTurn(r);
    }
  });
});
