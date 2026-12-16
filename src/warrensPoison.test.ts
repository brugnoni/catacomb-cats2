import { describe, expect, it } from "vitest";
import {
  act,
  createRun,
  currentUnit,
  endTurn,
  enemyIntent,
  initialProgress,
  nextRoom,
  type Run,
} from "./game";
import { translateEngine } from "./engineText";
import { POISON_DAMAGE, POISON_TURNS } from "./progression";

const PARTY = ["miso", "luna", "pip"];
const unlocked = { ...initialProgress(), expeditionWins: { catacombs: 3 } };
const warrens = () => createRun(unlocked, PARTY, 1, { expedition: "warrens" });
const imp = (r: Run) => r.enemies.find((e) => e.name === "Spore imp")!;
const poisoned = (r: Run) => r.party.find((u) => u.poisonTurns > 0);
/** Tough enough to sit through the fight. */
function sturdy(r: Run) {
  for (const u of [...r.party, ...r.enemies]) u.hp = u.maxHp = 999;
  return r;
}
function until(r: Run, done: (r: Run) => boolean) {
  for (let i = 0; i < 40 && !done(r); i++) r = endTurn(r);
  expect(done(r)).toBe(true);
  return r;
}

describe("Warrens Spore imp poison", () => {
  it("declares Poison in its intent and applies it to that cat", () => {
    let r = sturdy(warrens());
    const intent = enemyIntent(r, imp(r))!;
    expect(intent.label).toBe("Poison");
    r = until(r, (x) => !!poisoned(x));
    expect(poisoned(r)!.id).toBe(intent.targetId);
    expect(poisoned(r)!.poison).toBe(POISON_DAMAGE);
  });

  it("ticks as the cat's turn begins, through Guard, then expires", () => {
    let r = sturdy(warrens());
    for (const e of r.enemies) if (e !== imp(r)) e.abilities[0]!.power = 0;
    const id = enemyIntent(r, imp(r))!.targetId!;
    r = until(r, (x) => !!poisoned(x));
    // No more imp, so nothing renews it.
    imp(r).hp = 0;
    const cat = (x: Run) => x.party.find((u) => u.id === id)!;
    const ticks: number[] = [];
    cat(r).hp = 500;
    for (let i = 0; i < 40; i++) {
      cat(r).guard = 50;
      cat(r).guardTurns = 3;
      const before = cat(r).hp;
      r = endTurn(r);
      if (cat(r).hp < before) ticks.push(before - cat(r).hp);
    }
    // The imp may act before or after the cat, so the first tick can already be spent.
    expect(ticks.length).toBeGreaterThanOrEqual(POISON_TURNS - 1);
    expect(ticks.every((n) => n === POISON_DAMAGE)).toBe(true);
    expect(cat(r).poisonTurns).toBe(0);
  });

  it("ends the Run when it knocks out the last cat", () => {
    let r = warrens();
    const [next, ...rest] = r.party;
    for (const c of rest) c.hp = 0;
    next!.hp = 1;
    next!.poison = POISON_DAMAGE;
    next!.poisonTurns = 1;
    r.enemies.forEach((e) => (e.plan = { kind: "rally" }));
    r.order = [r.enemies[0]!.id, next!.id];
    r.turn = 0;
    const current = currentUnit(r)!;
    current.energy = 0;
    r = endTurn(r);
    expect(r.status).toBe("defeat");
  });

  it("clears once the Room is over", () => {
    let r = warrens();
    for (const c of r.party) {
      c.poison = POISON_DAMAGE;
      c.poisonTurns = POISON_TURNS;
    }
    r.enemies = [r.enemies[0]!];
    r.enemies[0]!.hp = 1;
    r.order = [r.party[0]!.id, r.enemies[0]!.id];
    r.turn = 0;
    r.party[0]!.energy = 3;
    r = act(r, "strike", r.enemies[0]!.id);
    expect(r.status).toBe("reward");
    expect(poisoned(r)).toBeUndefined();
    expect(poisoned(nextRoom(r))).toBeUndefined();
  });

  it("translates its log lines", () => {
    let r = sturdy(warrens());
    r = until(r, (x) => x.log.some((l) => l.includes("suffers poison")));
    const es = (text: string, params?: Record<string, unknown>) =>
      `ES ${text} ${JSON.stringify(params)}`;
    for (const line of r.log.filter((l) => /poison/.test(l)))
      expect(translateEngine(es, line)).toMatch(/^ES /);
  });

  it("leaves the Catacombs Spore imp cursing", () => {
    let r = sturdy(createRun(unlocked, PARTY, 1));
    r.status = "reward";
    r = nextRoom(r);
    expect(enemyIntent(r, imp(r))!.label).toBe("Curse");
    for (let i = 0; i < 20; i++) r = endTurn(sturdy(r));
    expect(poisoned(r)).toBeUndefined();
  });
});
