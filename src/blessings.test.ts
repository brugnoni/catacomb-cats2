import { describe, expect, it } from "vitest";
import { act, createRun, initialProgress, nextRoom, type Run } from "./game";
import { describeAbility } from "./abilityText";

const PARTY = ["miso", "luna", "clover"];
const cat = (r: Run, id: string) => r.party.find((u) => u.id === id)!;
const skill = (r: Run, id: string, ability: string) =>
  cat(r, id).abilities.find((a) => a.id === ability)!;
const turnOf = (r: Run, id: string) => {
  r.order = [id, ...r.order.filter((x) => x !== id)];
  r.turn = 0;
  r.ap = 6;
  return r;
};
const cast = (r: Run, id: string, ability: string, target = id) =>
  act(turnOf(r, id), ability, target);

describe("Blessings", () => {
  const text = (r: Run, id: string, ability: string) => {
    const a = skill(r, id, ability);
    const d = describeAbility(a, a.power);
    return `${d.text} ${d.note ?? ""}`;
  };
  const run = () => createRun(initialProgress(), PARTY);

  it("Nine lives shields for what it says, replacing and never adding", () => {
    expect(text(run(), "miso", "guard")).toContain(
      "Shield 1 ally for 8. Lasts 3 turns.",
    );
    const once = cast(run(), "miso", "guard", "luna");
    expect(cat(once, "luna")).toMatchObject({ guard: 8, guardTurns: 3 });
    Object.assign(cat(once, "luna"), { guard: 3 });
    expect(cat(cast(once, "miso", "guard", "luna"), "luna").guard).toBe(8);
  });
  it("Moon blessing inspires by what it says", () => {
    expect(text(run(), "luna", "fury")).toContain(
      "+2 to damage, healing and shields. Lasts 3 turns.",
    );
    const once = cast(run(), "luna", "fury", "miso");
    expect(cat(once, "miso")).toMatchObject({ fury: 2, furyTurns: 3 });
  });
  // [old value, curse on the receiver, value after casting again]
  it.each([
    [1, 0, 2],
    [6, 0, 2],
    [2, 1, 1],
  ])(
    "renewing Inspired +%i under curse %i leaves +%i for full duration",
    (old, curse, expected) => {
      const r = run();
      Object.assign(cat(r, "miso"), { fury: old, furyTurns: 1, curse });
      expect(cat(cast(r, "luna", "fury", "miso"), "miso")).toMatchObject({
        fury: expected,
        furyTurns: 3,
      });
    },
  );
  it.each([
    [3, 0, 8],
    [12, 0, 8],
    [8, 2, 6],
  ])(
    "renewing a %i shield with Nine lives under curse %i leaves %i",
    (old, curse, expected) => {
      const r = run();
      Object.assign(cat(r, "luna"), { guard: old, guardTurns: 1, curse });
      expect(cat(cast(r, "miso", "guard", "luna"), "luna")).toMatchObject({
        guard: expected,
        guardTurns: 3,
      });
    },
  );
  it("Stand behind me never lowers a stronger shield", () => {
    const r = run();
    Object.assign(cat(r, "miso"), { guard: 9, guardTurns: 1 });
    expect(cat(cast(r, "miso", "taunt"), "miso").guard).toBe(9);
  });
  it("Inspired raises Nine lives but not Stand behind me or Moonwell", () => {
    const r = run();
    cat(r, "miso").fury = 2;
    cat(r, "miso").furyTurns = 3;
    expect(cat(cast(r, "miso", "guard", "luna"), "luna").guard).toBe(10);
    expect(cat(cast(r, "miso", "taunt"), "miso").guard).toBe(5);
    cat(r, "luna").fury = 2;
    cat(r, "luna").furyTurns = 3;
    expect(cast(r, "luna", "surge").maxAp).toBe(8);
  });
  it("Stand behind me draws pending attacks and gives its shield", () => {
    expect(text(run(), "miso", "taunt")).toContain("a 5 shield");
    const after = cast(run(), "miso", "taunt");
    expect(cat(after, "miso")).toMatchObject({ guard: 5, guardTurns: 3 });
    for (const { plan } of after.enemies)
      if (plan?.kind === "attack") expect(plan.targetId).toBe("miso");
  });
  it("Moonwell raises shared AP for this room only, once", () => {
    expect(text(run(), "luna", "surge")).toContain("+2 AP");
    const after = cast(run(), "luna", "surge");
    // 1 AP spent, 2 gained.
    expect([after.ap, after.maxAp]).toEqual([7, 8]);
    expect(act(after, "surge", "luna")).toBe(after);
    const next = nextRoom({ ...after, status: "reward" });
    expect(next.maxAp).toBe(6);
  });
});
