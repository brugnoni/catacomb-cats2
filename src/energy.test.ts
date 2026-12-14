import { describe, expect, it } from "vitest";
import {
  act,
  createRun,
  currentUnit,
  endTurn,
  ENERGY_PER_TURN,
  initialProgress,
  type Run,
} from "./game";

const start = (): Run => {
  const r = createRun(initialProgress(), ["pip", "miso", "clover"]);
  r.enemies.forEach((e) => (e.hp = e.maxHp = 500));
  return r;
};
const energyOf = (r: Run, id: string) =>
  r.party.find((u) => u.id === id)!.energy;

describe("per-Companion energy", () => {
  it("refills to 3 when the Companion's own turn begins and not for the others", () => {
    const r = start();
    const first = currentUnit(r)!;
    expect(ENERGY_PER_TURN).toBe(3);
    expect(first.energy).toBe(3);
    for (const u of r.party.filter((u) => u.id !== first.id))
      expect(u.energy).toBe(0);
    const next = endTurn(r);
    expect(currentUnit(next)!.energy).toBe(3);
  });

  it("loses unspent energy when the turn ends", () => {
    let r = start();
    const id = currentUnit(r)!.id;
    r = act(r, "strike", "e0");
    expect(energyOf(r, id)).toBe(2);
    r = endTurn(r);
    expect(energyOf(r, id)).toBe(0);
    // Back on its next turn it is full again, not 2 + 3.
    for (let i = 0; i < 20 && currentUnit(r)!.id !== id; i++) r = endTurn(r);
    expect(energyOf(r, id)).toBe(3);
  });

  it("charges skill costs and refuses what the Companion cannot afford, returning the same object", () => {
    const r = start();
    const actor = currentUnit(r)!;
    const dear = actor.abilities.find((a) => a.cost >= 2)!;
    actor.energy = 1;
    expect(act(r, dear.id, "e0")).toBe(r);
    actor.energy = dear.cost;
    const after = act(r, dear.id, "e0");
    expect(after).not.toBe(r);
    expect(energyOf(after, actor.id)).toBeLessThanOrEqual(0);
  });

  it("keeps per-turn limits", () => {
    let r = start();
    const id = currentUnit(r)!.id;
    r = act(r, "strike", "e0");
    r = act(r, "strike", "e0");
    expect(currentUnit(r)!.id).toBe(id);
    r = act(r, "strike", "e0");
    // Three strikes at 1 energy spend everything: the turn passes by itself.
    expect(currentUnit(r)!.id).not.toBe(id);
  });

  it("passes by itself when no skill is usable", () => {
    let r = start();
    const id = currentUnit(r)!.id;
    currentUnit(r)!.energy = 1;
    r = act(r, "strike", "e0");
    expect(currentUnit(r)!.id).not.toBe(id);
    expect(energyOf(r, id)).toBe(0);
  });

  it("invalid actions return the same object", () => {
    const r = start();
    expect(act(r, "nope", "e0")).toBe(r);
    expect(act(r, "strike", "pip-not-a-target")).toBe(r);
    currentUnit(r)!.energy = 0;
    expect(act(r, "strike", "e0")).toBe(r);
  });

  it("Moonwell lends 2 energy to an ally for its next turn", () => {
    const r = createRun(
      {
        ...initialProgress(),
        boughtSkills: ["surge", "mark"],
        skills: { luna: ["surge", "mark"] },
      },
      ["luna", "miso", "pip"],
    );
    r.order = ["luna", "miso", ...r.enemies.map((e) => e.id)];
    r.turn = 0;
    currentUnit(r)!.energy = 3;
    const after = act(r, "surge", "miso");
    expect(after.party.find((u) => u.id === "miso")!.bonusEnergy).toBe(2);
    expect(energyOf(after, "luna")).toBe(2);
    const next = endTurn(after);
    expect(currentUnit(next)!.id).toBe("miso");
    expect(currentUnit(next)!.energy).toBe(5);
    expect(currentUnit(next)!.bonusEnergy).toBe(0);
  });
});
