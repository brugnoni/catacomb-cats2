import { describe, it, expect } from "vitest";
import {
  act,
  abilityLimit,
  abilityPower,
  abilityReach,
  abilityUses,
  abilityUnavailableReason,
  abilityTargetUnavailableReason,
  damagePreview,
  CATS,
  claimRewards,
  runPayout,
  createRun,
  currentUnit,
  enemyIntent,
  endTurn,
  lampBoost,
  LAMP_BOOST_MAX,
  setSkin,
  initialProgress,
  GEAR,
  GEAR_IDS,
  chooseNode,
  pickRelic,
  nextRoom,
  parseProgress,
  cooldownRemaining,
  type Progress,
  type Run,
  roomEnemies,
} from "./game";
import { GUARD_TURNS, ROOM_HEAL, evadeChance } from "./progression";
import { EXPEDITION_REWARD } from "./expeditions";
import { dropFallenEnemies } from "./engine/state";
/** Healing a surviving cat gets when a room is cleared. */
const roomHeal = (maxHp: number) =>
  Math.max(ROOM_HEAL.flat, Math.ceil((maxHp * ROOM_HEAL.percent) / 100));
/** Mei carries her three skills at once, to test them against each other. */
const allSkills = (): Progress => ({
  ...initialProgress(),
  skills: { clover: ["heal", "renewal", "revive"] },
});
const start = () => createRun(allSkills(), ["pip", "miso", "clover"]);
function turn(run: Run, id: string) {
  run.order = [
    id,
    ...run.party.filter((u) => u.id !== id).map((u) => u.id),
    ...run.enemies.map((u) => u.id),
  ];
  run.turn = 0;
  run.uses = {};
  currentUnit(run)!.energy = 6;
  return run;
}
/** A Run on `id`'s turn. */
function turnOf(id: string): Run {
  const party = [
    id,
    ...["pip", "miso", "clover"].filter((c) => c !== id),
  ].slice(0, 3);
  return turn(createRun(allSkills(), party), id);
}
const revival = CATS.find((c) => c.id === "clover")!.abilities.find(
  (a) => a.id === "revive",
)!;
function clear(run: Run): Run {
  run.enemies.forEach((e) => (e.hp = 0));
  run.enemies[0]!.hp = 1;
  run.enemies[0]!.armor = run.enemies[0]!.guard = 0;
  return act(turn(run, run.party.find((u) => u.hp > 0)!.id), "strike", "e0");
}
describe("basic expedition and lobby regression", () => {
  it("requires three distinct known cats", () => {
    expect(() =>
      createRun(initialProgress(), ["pip", "pip", "miso"]),
    ).toThrow();
    expect(() =>
      createRun(initialProgress(), ["pip", "miso", "unknown"]),
    ).toThrow();
  });
  it("initiative, energy and immutable actions", () => {
    const r = start();
    expect(currentUnit(r)?.id).toBe("pip");
    const next = act(r, "strike", "e0");
    expect(currentUnit(next)!.energy).toBe(2);
    expect(next.enemies[0]!.hp).toBe(43);
    expect(r.enemies[0]!.hp).toBe(47);
    expect(currentUnit(endTurn(next))?.id).toBe("miso");
  });
  it("invalid actions never mutate or spend AP", () => {
    const r = start();
    expect(act(r, "strike", "pip")).toBe(r);
    expect(act(r, "bad", "e0")).toBe(r);
    currentUnit(r)!.energy = 0;
    expect(act(r, "line", "e0")).toBe(r);
  });
  it("1AP skills stop at three uses and new actors reset counts", () => {
    let r = turn(start(), "pip");
    r.enemies[0]!.hp = 500;
    for (let i = 0; i < 3; i++) r = act(r, "strike", "e0");
    expect(currentUnit(r)!.energy).toBe(3);
    expect(abilityUses(r, "strike")).toBe(3);
    expect(act(r, "strike", "e0")).toBe(r);
    const next = endTurn(r);
    expect(abilityUses(next, "strike")).toBe(0);
    expect(act(next, "strike", "e0")).not.toBe(next);
  });
  it("2AP skills stop at two uses with AP remaining", () => {
    let r = turn(start(), "clover");
    r.party.find((c) => c.id === "miso")!.hp = 1;
    r = act(act(r, "heal", "miso"), "heal", "miso");
    expect(currentUnit(r)!.energy).toBe(2);
    expect(
      abilityLimit(r.party.find((c) => c.id === "clover")!.abilities[1]!),
    ).toBe(2);
    expect(act(r, "heal", "miso")).toBe(r);
  });
  it("Moon blessing works once per turn", () => {
    const r = act(turnOf("luna"), "fury", "luna");
    expect(currentUnit(r)!.energy).toBeGreaterThanOrEqual(2);
    expect(act(r, "fury", "pip")).toBe(r);
  });
  it("AP resets each round and next turn allows same skill again", () => {
    let r = start();
    r = act(r, "strike", "e0");
    for (let i = 0; i < 20 && r.round === 1; i++) r = endTurn(r);
    expect(r.round).toBe(2);
    expect(currentUnit(r)!.energy).toBe(3);
    expect(abilityUses(r, "strike")).toBe(0);
  });
  const fallIn = (room: number, from = start()) => {
    let r = from;
    for (let i = 0; i < room; i++) r = nextRoom(clear(r));
    for (let i = 0; i < 200 && r.status === "combat"; i++) r = endTurn(r);
    expect([r.status, r.room]).toEqual(["defeat", room]);
    return r;
  };
  it.each([
    [0, 0],
    [1, 10],
    [2, 25],
  ])("defeat in room index %i pays %i Fishbones, once", (room, paid) => {
    const r = fallIn(room);
    const p = claimRewards(initialProgress(), r);
    expect(runPayout(r)).toBe(paid);
    expect(p.fishbones).toBe(30 + paid);
    expect(p.unlockedGear).toEqual(initialProgress().unlockedGear);
    expect(p.expeditionWins).toEqual({});
    expect(claimRewards(p, r)).toBe(p);
  });
  it("an unfinished Run, left by retreat or reload, pays nothing", () => {
    const reward = clear(nextRoom(clear(start())));
    for (const r of [start(), reward, nextRoom(reward)]) {
      const p = initialProgress();
      expect(runPayout(r)).toBe(0);
      expect(claimRewards(p, r)).toBe(p);
    }
  });
  it("room rewards/recovery happen once immediately and loot accumulates", () => {
    let r = start();
    r.party[0]!.hp -= 20;
    r = clear(r);
    expect(r.status).toBe("reward");
    expect(r.fishbones).toBe(40);
    expect(r.party[0]!.hp).toBe(
      r.party[0]!.maxHp - 20 + roomHeal(r.party[0]!.maxHp),
    );
    expect(act(r, "strike", "e0")).toBe(r);
    r = nextRoom(r);
    r = clear(r);
    r = clear(nextRoom(r));
    expect(r.status).toBe("victory");
    const p = claimRewards(initialProgress(), r);
    expect(p.fishbones).toBe(30 + EXPEDITION_REWARD.fishbones);
    expect(p.expeditionWins).toEqual({ catacombs: 1 });
    expect(claimRewards(p, r)).toBe(p);
  });
  it("a Skin is stored per Companion, survives parsing and old saves wear the original", () => {
    const own = { ...initialProgress(), unlockedSkins: ["pip:1", "ember:2"] };
    const p = setSkin(setSkin(own, "pip", 1), "ember", 2);
    expect(parseProgress(JSON.stringify(p)).skins).toEqual({
      pip: 1,
      ember: 2,
    });
    expect(setSkin(p, "pip", 0).skins).toEqual({ ember: 2 });
    expect(setSkin(p, "pip", 3)).toBe(p);
    expect(setSkin(p, "nobody", 1)).toBe(p);
    const old: Partial<Progress> = { ...initialProgress() };
    delete old.skins;
    expect(parseProgress(JSON.stringify(old)).skins).toEqual({});
    const bad = { ...p, skins: { pip: 9, nobody: 1, ember: 2 } };
    expect(parseProgress(JSON.stringify(bad)).skins).toEqual({ ember: 2 });
  });
});
describe("saved progress validation", () => {
  it("corrupt saves fall back safely", () => {
    for (const raw of [
      "{",
      "null",
      '{"version":2}',
      JSON.stringify({ ...initialProgress(), unlockedGear: ["bad"] }),
      JSON.stringify({ ...initialProgress(), fishbones: -1 }),
    ])
      expect(parseProgress(raw)).toEqual(initialProgress());
  });
});
describe("the camp sells no stats", () => {
  it("a new save holds no ranks, Hearth, mastery or XP", () => {
    expect(Object.keys(initialProgress()).sort()).toEqual([
      "achievements",
      "boughtSkills",
      "claimedRuns",
      "decorations",
      "decorationsOn",
      "expeditionWins",
      "fishbones",
      "lampBoosts",
      "services",
      "skills",
      "skins",
      "unlockedDifficulty",
      "unlockedGear",
      "unlockedRelics",
      "unlockedSkins",
      "version",
    ]);
    expect(initialProgress().version).toBe(8);
  });
  it("does not carry over a save from the previous version", () => {
    const old = {
      ...initialProgress(),
      version: 1,
      fishbones: 500,
      xp: 300,
      generalLevel: 2,
      catLevels: { miso: 3 },
    };
    expect(parseProgress(JSON.stringify(old))).toEqual(initialProgress());
  });
});
describe("non-stacking effects and exact numeric outcomes", () => {
  it("eligible Guard refresh replaces remaining absorption and duration without stacking", () => {
    let r = turn(start(), "miso");
    r = act(r, "guard", "pip");
    const pip = r.party.find((u) => u.id === "pip")!;
    pip.guard -= 2;
    pip.guardTurns = 1;
    r = act(r, "guard", "pip");
    expect(r.party.find((u) => u.id === "pip")!.guard).toBe(8);
    expect(r.party.find((u) => u.id === "pip")!.guardTurns).toBe(GUARD_TURNS);
  });
  it("Inspired does not amplify itself, and support skills benefit", () => {
    let r = turn(
      createRun(initialProgress(), ["luna", "miso", "clover"]),
      "luna",
    );
    r = act(r, "fury", "luna");
    r.party[0]!.abilities[1]!.power = 99;
    r = act(r, "fury", "luna");
    const luna = r.party[0]!;
    expect(luna.fury).toBe(2);
    expect(abilityPower(r, luna, luna.abilities[0]!)).toBe(7);
    const c = r.party[2]!;
    c.fury = 50;
    expect(abilityPower(r, c, c.abilities[1]!)).toBe(57);
  });
  it("shield expires at the affected unit next start, Inspired and curse at the end of its turn", () => {
    let r = turn(start(), "pip");
    r.party[0]!.guard = 5;
    r.party[0]!.guardTurns = 1;
    r.party[0]!.fury = 2;
    r.party[0]!.furyTurns = 2;
    r.party[0]!.curse = 99;
    r.party[0]!.curseTurns = 2;
    r.order = ["pip", "miso", "clover"];
    r = endTurn(r);
    expect(r.party[0]!.guard).toBe(5);
    expect(r.party[0]!.furyTurns).toBe(1);
    expect(r.party[0]!.curseTurns).toBe(1);
    r = endTurn(endTurn(r));
    expect(currentUnit(r)?.id).toBe("pip");
    expect(r.party[0]!.guard).toBe(0);
    // Both still apply during the last turn they cover.
    expect(r.party[0]!.fury).toBe(2);
    expect(r.party[0]!.curse).toBe(99);
    r = endTurn(r);
    expect(r.party[0]!.fury).toBe(0);
    expect(r.party[0]!.curse).toBe(0);
  });
  it("damage logs actual loss after armor and Guard, healing reports capped gain", () => {
    let r = start();
    r.enemies[0]!.armor = 1;
    r.enemies[0]!.guard = 2;
    r = act(r, "strike", "e0");
    expect(r.log.at(-1)).toContain(
      "1 damage (4 attack power, 1 armor, 2 Guard blocked",
    );
    r = turn(r, "clover");
    r.party[0]!.hp = r.party[0]!.maxHp - 3;
    r = act(r, "heal", "pip");
    expect(r.log.at(-1)).toContain("+3 HP (7 healing power");
  });
  it("reflection damages attackers once without recursive reflection", () => {
    let r = start();
    r.enemies[0]!.reflect = 2;
    r.enemies[0]!.reflectTurns = 2;
    r.party[0]!.reflect = 2;
    r.party[0]!.reflectTurns = 2;
    const before = r.party[0]!.hp;
    r = act(r, "strike", "e0");
    expect(r.party[0]!.hp).toBe(before - 2);
    expect(r.log.filter((l) => l.includes("reflects"))).toHaveLength(1);
  });
});
describe("signature mechanics", () => {
  it("tank taunt redirects attacks and expires exactly when tank next begins", () => {
    let r = turnOf("miso");
    const tank = r.party.find((u) => u.id === "miso")!;
    tank.hp = 35;
    r.party.find((u) => u.id === "pip")!.hp = 1;
    r = act(r, "taunt", "miso");
    expect(r.tauntId).toBe("miso");
    r.order = ["miso", "e0", "pip", "clover", "e1"];
    r.turn = 0;
    const before = r.party[0]!.hp;
    r = endTurn(r);
    expect(r.party.find((u) => u.id === "pip")!.hp).toBe(1);
    expect(r.party[0]!.hp).toBeLessThan(before);
    for (let i = 0; i < 10 && currentUnit(r)?.id !== "miso"; i++)
      r = endTurn(r);
    expect(currentUnit(r)?.id).toBe("miso");
    expect(r.tauntId).toBeUndefined();
  });
  it("area heal restores all living allies without reviving fallen cats once perturn", () => {
    let r = turnOf("clover");
    r.party[0]!.hp -= 10;
    r.party[1]!.hp -= 10;
    r.party[2]!.hp = 0;
    const before = r.party.map((c) => c.hp);
    r = act(r, "renewal", "clover");
    expect(r.party[0]!.hp).toBeGreaterThan(before[0]!);
    expect(r.party[1]!.hp).toBeGreaterThan(before[1]!);
    expect(r.party[2]!.hp).toBe(0);
    expect(act(r, "renewal", "clover")).toBe(r);
  });
  it("rogue signature ignores armor while regular attack is mitigated", () => {
    let r = turnOf("pip");
    r.enemies[0]!.armor = 99;
    const before = r.enemies[0]!.hp;
    r = act(r, "pierce", "e0");
    expect(r.enemies[0]!.hp).toBeLessThan(before);
    expect(act(r, "pierce", "e0")).toBe(r);
  });
  it("brawler signature hits every enemy once", () => {
    let r = turnOf("ember");
    const before = r.enemies.map((e) => e.hp);
    r = act(r, "cleave", "ember");
    expect(r.enemies.every((e, i) => e.hp < before[i]!)).toBe(true);
    expect(act(r, "cleave", "ember")).toBe(r);
  });
});
describe("enemy role actions", () => {
  it("slime blesses an ally and applies bonus to attack", () => {
    let r = start();
    r.order = ["pip", "e1", "e0", "miso", "clover"];
    r = endTurn(r);
    expect(r.log.some((l) => l.includes("Inspired +2"))).toBe(true);
    expect(r.log.some((l) => l.includes("12 attack power"))).toBe(true);
  });
  it("tank foes have initial armor/guard", () => {
    const r = nextRoom(clear(start()));
    expect(r.enemies[0]!.armor).toBe(2);
    expect(r.enemies[0]!.guard).toBe(6);
  });
  it("caster curses on first round, shields on second and reflects on third", () => {
    let r = nextRoom(clear(start()));
    for (const phase of [1, 2, 3]) {
      r.order = ["pip", "e2", "miso", "clover", "e0", "e1"];
      r.turn = 0;
      r.round = phase;
      r = endTurn(r);
    }
    expect(r.log.some((l) => l.includes("curses"))).toBe(true);
    expect(r.log.some((l) => l.includes("Guard"))).toBe(true);
    expect(r.log.some((l) => l.includes("Mirror spores"))).toBe(true);
  });
  it("healer restores allies at most twice per room", () => {
    let r = nextRoom(clear(nextRoom(clear(start()))));
    for (let i = 0; i < 3; i++) {
      r.enemies[0]!.hp = 30;
      r.order = ["pip", "e1", "miso", "clover", "e0", "e2"];
      r.turn = 0;
      r.round = 1;
      r = endTurn(r);
    }
    expect(r.roomUses["e1:heal"]).toBe(2);
    expect(r.log.filter((l) => l.includes("Royal wisp heals"))).toHaveLength(2);
  });
});

describe("The Hollow King second phase", () => {
  /** The boss Room with everyone sturdy, so only the boss pattern is measured. */
  function bossRoom(bossHp: number): Run {
    const r = nextRoom(clear(nextRoom(clear(start()))));
    for (const u of [...r.party, ...r.enemies])
      if (u.name !== "The Hollow King") u.hp = u.maxHp = 999;
    r.enemies.find((e) => e.name === "The Hollow King")!.hp = bossHp;
    return r;
  }
  /** The boss plan as each round starts, plus every log line. */
  function playRounds(start: Run, rounds: number) {
    let r = start;
    const boss = () => r.enemies.find((e) => e.name === "The Hollow King")!;
    const plans: (string | undefined)[] = [];
    const warns: (boolean | undefined)[] = [];
    const wides: (boolean | undefined)[] = [];
    const log: string[] = [];
    let round = 0;
    let seen = r.log;
    for (let i = 0; i < 200 && plans.length < rounds; i++) {
      if (r.round !== round) {
        round = r.round;
        plans.push(enemyIntent(r, boss())?.kind);
        warns.push(enemyIntent(r, boss())?.warns);
        wides.push(enemyIntent(r, boss())?.wide);
      }
      r = endTurn(r);
      // The log keeps its last 60 lines: add only what is new since the last step.
      let k = Math.min(seen.length, r.log.length);
      while (k > 0 && seen.slice(-k).join() !== r.log.slice(0, k).join()) k--;
      if (seen.length < 60) k = seen.length;
      log.push(...r.log.slice(k));
      seen = r.log;
    }
    return { plans, warns, wides, log };
  }
  it("keeps the first-phase pattern above the threshold", () => {
    const { plans, log } = playRounds(bossRoom(60), 4);
    expect(plans).not.toContain("blow");
    expect(log.some((l) => l.includes("second phase"))).toBe(false);
  });
  it("announces the phase once, then alternates a curse with a warned blow", () => {
    const { plans, warns, wides, log } = playRounds(bossRoom(20), 6);
    expect(log.filter((l) => l.includes("second phase"))).toHaveLength(1);
    // The room opened above the threshold, so round 1 is the old curse. From
    // round 2 a curse warns of the blow one round ahead; the blow follows it.
    expect(plans.slice(1, 5)).toEqual(["curse", "blow", "curse", "blow"]);
    expect(warns.slice(1, 5)).toEqual([true, undefined, true, undefined]);
    // The blow is wide, so Mirage cannot bend it.
    expect(wides.slice(1, 5)).toEqual([undefined, true, undefined, true]);
  });
  it("the blow hits every living cat", () => {
    const { log } = playRounds(bossRoom(20), 5);
    const hits = log.filter((l) => l.startsWith("The Hollow King hits"));
    expect(
      new Set(hits.map((l) => l.split(" hits ")[1]!.split(":")[0])),
    ).toEqual(new Set(["Miso", "Pursian", "Mei"]));
  });
});

describe("revival, inspiration and safe targeting regressions", () => {
  it.each([1, 2])(
    "revives %i fallen cats at rounded-up25percent after a clear without extra8HP",
    (fallen) => {
      let r = start();
      const live = r.party[0]!;
      live.hp -= 20;
      for (let i = 1; i <= fallen; i++) {
        const c = r.party[i]!;
        c.hp = 0;
        c.guard = 6;
        c.guardTurns = 2;
        c.fury = 2;
        c.furyTurns = 3;
        c.curse = 2;
        c.curseTurns = 2;
      }
      r.tauntId = r.party[1]!.id;
      r = clear(r);
      expect(r.party[0]!.hp).toBe(live.maxHp - 20 + roomHeal(live.maxHp));
      for (let i = 1; i <= fallen; i++) {
        const c = r.party[i]!;
        expect(c.hp).toBe(Math.ceil(c.maxHp / 4));
        expect(
          c.guard +
            c.fury +
            c.curse +
            c.guardTurns +
            c.furyTurns +
            c.curseTurns,
        ).toBe(0);
      }
      expect(r.tauntId).toBeUndefined();
      const already = r.party.map((c) => c.hp);
      expect(act(r, "strike", "e0")).toBe(r);
      // The faster bat may act immediately on entry; nobody receives a second recovery.
      const entered = nextRoom(r);
      entered.party.forEach((c, i) =>
        expect(c.hp).toBeLessThanOrEqual(already[i]!),
      );
    },
  );
  it("remembers a fall after the Room's end has revived the Companion", () => {
    expect(clear(start()).fell).toBeUndefined();
    const r = start();
    r.party[1]!.hp = 0;
    expect(clear(r).fell).toBe(true);
  });
  it("remembers a fall that a revive undid mid-fight", () => {
    const r = turnOf("clover");
    const fallen = r.party.find((c) => c.id !== "clover")!;
    fallen.hp = 0;
    expect(act(r, "revive", fallen.id).fell).toBe(true);
  });
  it("fully heals after the final boss but never resurrects a full party wipe", () => {
    let r = start();
    r.room = 2;
    r.party[1]!.hp = 0;
    r = clear(r);
    expect(r.status).toBe("victory");
    expect(r.party.every((cat) => cat.hp === cat.maxHp)).toBe(true);
    let wiped = start();
    wiped.party.forEach((c) => (c.hp = 0));
    wiped = endTurn(wiped);
    expect(wiped.status).toBe("defeat");
    expect(wiped.party.every((c) => c.hp === 0)).toBe(true);
  });
  it("Inspired improves actual healing and shields and cannot boost itself", () => {
    let r = turnOf("clover");
    r.party[0]!.fury = 2;
    r.party[0]!.furyTurns = 3;
    r.party[1]!.hp -= 15;
    const before = r.party[1]!.hp;
    const healing = r.party[0]!.abilities.find((a) => a.id === "heal")!;
    expect(abilityPower(r, r.party[0]!, healing)).toBe(9);
    r = act(r, "heal", r.party[1]!.id);
    expect(r.party[1]!.hp).toBe(before + 9);
    r = turn(r, "miso");
    const tank = r.party.find((c) => c.id === "miso")!;
    tank.fury = 2;
    tank.furyTurns = 3;
    const guard = tank.abilities.find((a) => a.id === "guard")!;
    expect(abilityPower(r, tank, guard)).toBe(10);
    const mage = turnOf("luna");
    const luna = mage.party[0]!;
    luna.fury = 2;
    luna.furyTurns = 3;
    expect(
      abilityPower(
        mage,
        luna,
        luna.abilities.find((a) => a.id === "fury")!,
      ),
    ).toBe(2);
  });
  it("blocks full-duration blessings with no AP or usage cost until target duration decreases", () => {
    let r = turn(
      createRun(initialProgress(), ["luna", "miso", "clover"]),
      "luna",
    );
    r = act(r, "fury", "miso");
    const ability = r.party[0]!.abilities.find((a) => a.id === "fury")!;
    expect(abilityTargetUnavailableReason(r, ability, "miso")).toContain(
      "full duration",
    );
    expect(act(r, "fury", "miso")).toBe(r);
    expect(currentUnit(r)!.energy).toBe(4);
    expect(abilityUses(r, "fury")).toBe(1);
    const tank = r.party[1]!;
    tank.furyTurns = 2;
    r.uses = {};
    const refreshed = act(r, "fury", "miso");
    expect(refreshed).not.toBe(r);
    expect(refreshed.party[1]!.furyTurns).toBe(3);
    expect(refreshed.party[1]!.fury).toBe(2);
  });
  it("rejects full-duration Guard, then permits full strength and duration refresh", () => {
    let r = turn(start(), "miso");
    r = act(r, "guard", "pip");
    const target = r.party.find((c) => c.id === "pip")!;
    target.guard = 8;
    expect(act(r, "guard", "pip")).toBe(r);
    target.guardTurns = 1;
    r = act(r, "guard", "pip");
    expect(r.party.find((c) => c.id === "pip")!.guard).toBe(8);
    expect(r.party.find((c) => c.id === "pip")!.guardTurns).toBe(GUARD_TURNS);
  });
  it("lets a stronger shield replace Stand behind me at full duration, never adding to it", () => {
    let r = turn(turnOf("miso"), "miso");
    currentUnit(r)!.energy = 10;
    r = act(r, "taunt", "miso");
    const miso = () => r.party.find((c) => c.id === "miso")!;
    const weak = miso().guard;
    // Stand behind me and Nine lives are both 8, so Inspired makes the second one stronger.
    miso().fury = 2;
    miso().furyTurns = 3;
    expect(miso().guardTurns).toBe(GUARD_TURNS);
    const guard = miso().abilities.find((a) => a.id === "guard")!;
    expect(abilityPower(r, miso(), guard)).toBeGreaterThan(weak);
    expect(abilityTargetUnavailableReason(r, guard, "miso")).toBeUndefined();
    r = act(r, "guard", "miso");
    expect(miso().guard).toBe(abilityPower(r, miso(), guard));
    expect(abilityTargetUnavailableReason(r, guard, "miso")).toBeDefined();
  });
  it("prevents full-HP single and area healing without spending resources, while injured allies remain legal", () => {
    const r = turnOf("clover");
    expect(act(r, "heal", "clover")).toBe(r);
    expect(act(r, "renewal", "clover")).toBe(r);
    r.party[1]!.hp--;
    expect(act(r, "renewal", "clover")).not.toBe(r);
    expect(act(r, "heal", r.party[1]!.id)).not.toBe(r);
    expect(act(r, "heal", "e0")).toBe(r);
  });
  it("a6power spell kills an enemy on1of37HP with2armor and no shield", () => {
    let r = turn(
      createRun(initialProgress(), ["luna", "miso", "clover"]),
      "luna",
    );
    const actor = r.party[0]!;
    actor.abilities[0]!.power = 6;
    const foe = r.enemies[0]!;
    foe.maxHp = 37;
    foe.hp = 1;
    foe.armor = 2;
    foe.guard = 0;
    expect(damagePreview(r, actor, actor.abilities[0]!, foe)).toEqual({
      power: 6,
      armor: 2,
      blocked: 0,
      damage: 1,
      remainingHp: 0,
    });
    r = act(r, "strike", "e0");
    expect(r.enemies[0]!.hp).toBe(0);
    expect(r.log.at(-1)).toContain(
      "1 damage (6 attack power, 2 armor, 0 Guard blocked; 0/37 HP)",
    );
  });
  it("a fallen enemy leaves the initiative queue at once and the turn pointer follows", () => {
    const r = turn(start(), "pip");
    const foe = r.enemies[0]!;
    foe.hp = 1;
    foe.armor = foe.guard = 0;
    const next = act(r, "strike", "e0");
    expect(next.enemies[0]!.hp).toBe(0);
    expect(next.order).not.toContain("e0");
    expect(next.order[next.turn]).toBe("pip");
    // A fallen enemy earlier in the queue shifts the pointer back onto the same unit.
    const late = turn(start(), "pip");
    late.order = ["e0", "pip", "miso", "clover", "e1"];
    late.turn = 1;
    late.enemies[0]!.hp = 0;
    dropFallenEnemies(late);
    expect(late.order).toEqual(["pip", "miso", "clover", "e1"]);
    expect(late.order[late.turn]).toBe("pip");
  });
  it("correctly displays a surviving1HP enemy when Guard absorbs the spell after armor", () => {
    let r = start();
    const actor = r.party[0]!;
    actor.abilities[0]!.power = 6;
    const foe = r.enemies[0]!;
    foe.maxHp = 37;
    foe.hp = 1;
    foe.armor = 2;
    foe.guard = 6;
    foe.guardTurns = 2;
    const preview = damagePreview(r, actor, actor.abilities[0]!, foe);
    expect(preview).toEqual({
      power: 6,
      armor: 2,
      blocked: 4,
      damage: 0,
      remainingHp: 1,
    });
    r = act(r, "strike", "e0");
    expect(r.enemies[0]!.hp).toBe(preview.remainingHp);
    expect(r.enemies[0]!.guard).toBe(2);
    expect(r.log.at(-1)).toContain(
      "0 damage (6 attack power, 2 armor, 4 Guard blocked; 1/37 HP)",
    );
  });
});

describe("owner-start clocks, automatic exhaustion and expedition recovery", () => {
  it.each(["miso", "pip"])(
    "Guard on %s lasts its next three starts and ignores unrelated End turns",
    (targetId) => {
      let r = turn(start(), "miso");
      r = act(r, "guard", targetId);
      const otherId = targetId === "miso" ? "pip" : "miso";
      r.order = [otherId, "clover", targetId];
      r.turn = 0;
      r = endTurn(r);
      expect(currentUnit(r)?.id).toBe("clover");
      expect(r.party.find((c) => c.id === targetId)!.guardTurns).toBe(3);
      r = endTurn(r);
      expect(currentUnit(r)?.id).toBe(targetId);
      expect(r.party.find((c) => c.id === targetId)!.guardTurns).toBe(2);
      expect(r.party.find((c) => c.id === targetId)!.guard).toBe(8);
      // Completing the affected turn itself does not consume another duration.
      r.order = [targetId, otherId, "clover"];
      r.turn = 0;
      r = endTurn(r);
      expect(r.party.find((c) => c.id === targetId)!.guardTurns).toBe(2);
      r.party.find((c) => c.id === targetId)!.initiative = 100;
      r = endTurn(endTurn(r));
      expect(currentUnit(r)?.id).toBe(targetId);
      expect(r.party.find((c) => c.id === targetId)!.guardTurns).toBe(1);
      r.order = [otherId, targetId, "clover"];
      r.turn = 0;
      r = endTurn(r);
      expect(currentUnit(r)?.id).toBe(targetId);
      expect(r.party.find((c) => c.id === targetId)!.guardTurns).toBe(0);
      expect(r.party.find((c) => c.id === targetId)!.guard).toBe(0);
    },
  );
  it("reflected protection expires only at its affected unit start", () => {
    let r = turn(start(), "pip");
    r.party[0]!.reflect = 2;
    r.party[0]!.reflectTurns = 1;
    r.order = ["pip", "miso", "clover"];
    r = endTurn(r);
    expect(r.party[0]!.reflectTurns).toBe(1);
    r = endTurn(endTurn(r));
    expect(currentUnit(r)?.id).toBe("pip");
    expect(r.party[0]!.reflect).toBe(0);
  });
  it("spending the final energy ends the turn and the next Companion starts with 3", () => {
    let r = start();
    expect(currentUnit(r)?.id).toBe("pip");
    currentUnit(r)!.energy = 1;
    r.enemies.forEach((foe) => (foe.hp = foe.maxHp = 500));
    r = act(r, "strike", "e0");
    const next = currentUnit(r)!;
    expect(next.id).not.toBe("pip");
    expect(next.energy).toBe(3);
    expect(r.party.find((u) => u.id === "pip")!.energy).toBe(0);
  });
  it("spending all energy passes the turn and Taunt ends only when Miso next starts", () => {
    let r = turnOf("miso");
    r.order = ["miso", "pip", "e0", "clover", "e1"];
    r = act(r, "taunt", "miso");
    currentUnit(r)!.energy = 1;
    r.enemies[0]!.hp = 500;
    r = act(r, "strike", "e0");
    expect(currentUnit(r)?.id).toBe("pip");
    expect(r.party.find((u) => u.id === "miso")!.energy).toBe(0);
    expect(r.tauntId).toBe("miso");
    r = endTurn(r);
    r = endTurn(r);
    expect(r.round).toBe(2);
    expect(currentUnit(r)?.id).toBe("pip");
    expect(r.tauntId).toBe("miso");
    r = endTurn(r);
    expect(currentUnit(r)?.id).toBe("miso");
    expect(r.tauntId).toBeUndefined();
  });
  it("victory fully heals survivors and fallen cats, clears effects and starts the next run healthy", () => {
    let r = start();
    r.room = 2;
    r.party.forEach((c, i) => {
      c.hp = i === 0 ? 1 : 0;
      c.guard =
        c.guardTurns =
        c.fury =
        c.furyTurns =
        c.curse =
        c.curseTurns =
        c.reflect =
        c.reflectTurns =
          2;
    });
    r.tauntId = "miso";
    r = clear(r);
    expect(r.status).toBe("victory");
    for (const cat of r.party) {
      expect(cat.hp).toBe(cat.maxHp);
      expect(
        cat.guard +
          cat.guardTurns +
          cat.fury +
          cat.furyTurns +
          cat.curse +
          cat.curseTurns +
          cat.reflect +
          cat.reflectTurns,
      ).toBe(0);
    }
    expect(r.tauntId).toBeUndefined();
    const progress = claimRewards(initialProgress(), r);
    const next = createRun(progress, ["pip", "miso", "clover"]);
    expect(next.party.every((c) => c.hp === c.maxHp)).toBe(true);
  });
});

describe("revival choices and cooldown timing", () => {
  function onlyOwnTurns(run: Run, id: string) {
    run.party.find((c) => c.id === id)!.initiative = 100;
    run.order = [id];
    run.turn = 0;
    return endTurn(run);
  }
  it("only Mei's revive skips the next two own turns while healing stays available", () => {
    let r = turnOf("clover");
    const mei = r.party.find((c) => c.id === "clover")!;
    expect(mei.abilities.map((a) => a.id)).toContain("revive");
    const fallen = r.party.find((c) => c.id !== "clover")!;
    fallen.hp = 0;
    r.party[2]!.hp -= 10;
    r = act(r, "revive", fallen.id);
    const restored = r.party.find((c) => c.id === fallen.id)!;
    expect(restored.hp).toBe(Math.ceil(restored.maxHp * 0.6));
    expect(currentUnit(r)!.energy).toBe(3);
    expect(cooldownRemaining(r.party[0]!, revival)).toBe(3);
    const heal = r.party[0]!.abilities.find((a) => a.id === "renewal")!;
    const singleHeal = r.party[0]!.abilities.find((a) => a.id === "heal")!;
    expect(heal.cooldownTurns).toBeUndefined();
    expect(abilityUnavailableReason(r, heal)).toBeUndefined();
    expect(act(r, "renewal", "clover")).not.toBe(r);
    expect(act(r, "heal", r.party[2]!.id)).not.toBe(r);
    r = onlyOwnTurns(r, "clover");
    expect(cooldownRemaining(r.party[0]!, revival)).toBe(2);
    expect(abilityUnavailableReason(r, revival)).toContain("Cooldown");
    expect(abilityUnavailableReason(r, heal)).toBeUndefined();
    expect(abilityUnavailableReason(r, singleHeal)).toBeUndefined();
    r = onlyOwnTurns(r, "clover");
    expect(cooldownRemaining(r.party[0]!, revival)).toBe(1);
    expect(abilityUnavailableReason(r, revival)).toContain("Cooldown");
    expect(abilityUnavailableReason(r, heal)).toBeUndefined();
    r = onlyOwnTurns(r, "clover");
    expect(cooldownRemaining(r.party[0]!, revival)).toBe(0);
    expect(abilityUnavailableReason(r, revival)).toBeUndefined();
  });
  it("revival rejects living allies and enemies without consuming AP and joins revived allies next round", () => {
    let r = turnOf("clover");
    expect(act(r, "revive", "clover")).toBe(r);
    expect(act(r, "revive", "e0")).toBe(r);
    const fallen = r.party.find((c) => c.id !== "clover")!;
    fallen.hp = 0;
    fallen.curse = 2;
    fallen.curseTurns = 2;
    fallen.cooldowns.strike = 2;
    r.order = ["clover", fallen.id, ...r.enemies.map((e) => e.id)];
    r.turn = 0;
    r = act(r, "revive", fallen.id);
    expect(r.order).not.toContain(fallen.id);
    const revived = r.party.find((c) => c.id === fallen.id)!;
    expect(revived.curse).toBe(0);
    expect(revived.cooldowns.strike).toBe(2);
  });
  it("party healing has no cross-turn cooldown, does not block revive, and room entry resets revive cooldown", () => {
    let r = turnOf("clover");
    r.party[1]!.hp -= 20;
    r = act(r, "renewal", "clover");
    expect(abilityUnavailableReason(r, revival)).toBeUndefined();
    expect(r.party[0]!.cooldowns).toEqual({});
    expect(act(r, "renewal", "clover")).toBe(r); // once-per-own-turn limit remains
    r = onlyOwnTurns(r, "clover");
    expect(act(r, "renewal", "clover")).not.toBe(r);
    r.party[0]!.cooldowns.revive = 3;
    r = nextRoom(clear(r));
    expect(r.party.find((c) => c.id === "clover")!.cooldowns).toEqual({});
  });
  it("Tuntun Cinder jab never has a cooldown and Flame paw waits one own turn", () => {
    let r = turnOf("ember");
    r.enemies.forEach((e) => (e.hp = e.maxHp = 100));
    const claw = r.party[0]!.abilities[0]!;
    const slam = r.party[0]!.abilities.find((a) => a.id === "slam")!;
    expect(claw.id).toBe("strike");
    expect(claw.cooldownTurns).toBeUndefined();
    r = act(r, "strike", "e0");
    expect(cooldownRemaining(r.party[0]!, claw)).toBe(0);
    expect(abilityUnavailableReason(r, claw)).toBeUndefined();
    r = act(r, "strike", "e0");
    expect(abilityUnavailableReason(r, claw)).toBeUndefined();
    r = onlyOwnTurns(r, "ember");
    expect(abilityUnavailableReason(r, claw)).toBeUndefined();
    r = act(r, "slam", "e0");
    expect(cooldownRemaining(r.party[0]!, slam)).toBe(2);
    expect(abilityUnavailableReason(r, claw)).toBeUndefined();
  });
  it("Tuntun Flame paw is blocked for one own turn and returns on the second", () => {
    let r = turnOf("ember");
    r.enemies.forEach((e) => (e.hp = e.maxHp = 100));
    const slam = r.party[0]!.abilities.find((a) => a.id === "slam")!;
    r = act(r, "slam", "e0");
    expect(cooldownRemaining(r.party[0]!, slam)).toBe(2);
    r = onlyOwnTurns(r, "ember");
    expect(abilityUnavailableReason(r, slam)).toContain("Cooldown");
    expect(act(r, "slam", "e0")).toBe(r);
    r = onlyOwnTurns(r, "ember");
    expect(abilityUnavailableReason(r, slam)).toBeUndefined();
    expect(act(r, "slam", "e0")).not.toBe(r);
  });
  it("Tuntun Sweeping embers keeps its own one-turn cooldown", () => {
    let r = turnOf("ember");
    r.enemies.forEach((e) => (e.hp = e.maxHp = 100));
    const cleave = r.party[0]!.abilities.find((a) => a.id === "cleave")!;
    r = act(r, "cleave", "ember");
    expect(cooldownRemaining(r.party[0]!, cleave)).toBe(2);
    r = onlyOwnTurns(r, "ember");
    expect(abilityUnavailableReason(r, cleave)).toContain("Cooldown");
    r = onlyOwnTurns(r, "ember");
    expect(abilityUnavailableReason(r, cleave)).toBeUndefined();
  });
  it("Flame paw out-damages spamming Cinder jab for the same AP", () => {
    const flame = CATS.find((c) => c.id === "ember")!.abilities;
    const claw = flame[0]!;
    const slam = flame[1]!;
    expect(slam.power / slam.cost).toBeGreaterThan(claw.power / claw.cost);
  });
});

describe("enemy marks and combat events", () => {
  const catIds = ["pip", "miso", "clover"];
  it("every living enemy starts with a plan, hostile ones on a living cat", () => {
    const r = start();
    for (const e of r.enemies)
      if (!e.plan!.allyId) expect(catIds).toContain(e.plan!.targetId);
  });
  it("marks are reproducible per seed and not always the same cat", () => {
    const marks = (seed: number) =>
      createRun(initialProgress(), catIds, seed).enemies.map(
        (e) => e.plan!.targetId,
      );
    expect(marks(7)).toEqual(marks(7));
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++)
      for (const m of marks(seed)) if (m) seen.add(m);
    expect(seen.size).toBe(3);
  });
  it("an enemy attacks the cat it chose, then shows no plan", () => {
    let r = start();
    expect(currentUnit(r)!.id).toBe("pip");
    r.enemies[0]!.plan = { kind: "attack", targetId: "clover" };
    r = endTurn(r);
    expect(r.log.join(" ")).toContain("Crypt rat hits Mei");
    expect(r.enemies[0]!.plan).toBeUndefined();
  });
  it("re-rolls a mark whose cat has fallen instead of wasting the attack", () => {
    let r = start();
    r.party.find((c) => c.id === "clover")!.hp = 0;
    r.enemies[0]!.plan = { kind: "attack", targetId: "clover" };
    r = endTurn(r);
    expect(r.log.join(" ")).toMatch(/Crypt rat hits (Pursian|Miso)/);
  });
  it("reports the intent with the marked cat and no arrow for a dead mark", () => {
    const r = start();
    const rat = r.enemies[0]!;
    rat.plan = { kind: "attack", targetId: "miso" };
    expect(enemyIntent(r, rat)).toMatchObject({
      kind: "attack",
      label: "Attack",
      targetId: "miso",
    });
    r.party.find((c) => c.id === "miso")!.hp = 0;
    expect(enemyIntent(r, rat)!.targetId).toBeUndefined();
    rat.hp = 0;
    expect(enemyIntent(r, rat)).toBeUndefined();
  });
  it("support enemies show their ally instead of a hostile target", () => {
    const r = createRun(initialProgress(), catIds);
    const slime = r.enemies[1]!;
    r.round = 1;
    r.order = ["pip", "e0", "miso", "clover", "e1"];
    r.turn = 0;
    const intent = enemyIntent(r, slime)!;
    expect(intent.kind).toBe("inspire");
    expect(intent.allyId).toBe("e0");
    expect(intent.targetId).toBeUndefined();
  });
  it("records a hit event for each damaging blow and bumps the event id", () => {
    let r = start();
    expect(r.events).toEqual([]);
    const before = r.eventId;
    r = act(r, "strike", "e0");
    expect(r.eventId).toBe(before + 1);
    expect(r.events).toEqual([
      { type: "hit", targetId: "e0", damage: 4, absorbed: 0 },
    ]);
    r = endTurn(r);
    expect(r.eventId).toBe(before + 2);
    expect(r.events.some((e) => e.type === "hit")).toBe(true);
    expect(r.events.length).toBeGreaterThan(0);
  });
  it("keeps each enemy turn's log lines on its first event", () => {
    const r = endTurn(act(start(), "strike", "e0"));
    expect(r.events[0]!.lines![0]).toMatch(/^Crypt rat hits /);
    expect(r.log).toEqual(expect.arrayContaining(r.events[0]!.lines!));
  });
  it("tags enemy-turn events with the acting enemy and the round", () => {
    let r = start();
    r = act(r, "strike", "e0");
    expect(r.events.every((e) => e.actorId === undefined)).toBe(true);
    r = endTurn(r);
    const enemyIds = r.enemies.map((e) => e.id);
    expect(r.events.length).toBeGreaterThan(0);
    for (const e of r.events) {
      expect(enemyIds).toContain(e.actorId);
      expect(e.round).toBeGreaterThanOrEqual(1);
    }
  });
});

describe("automatic pass when no skill is usable", () => {
  it("passes Tuntun's turn after three Cinder jabs leave 1 AP and nothing else fits", () => {
    let r = turnOf("ember");
    r.enemies.forEach((e) => (e.hp = e.maxHp = 200));
    currentUnit(r)!.energy = 4;
    r = act(r, "strike", "e0");
    r = act(r, "strike", "e0");
    expect(currentUnit(r)!.id).toBe("ember");
    expect(currentUnit(r)!.energy).toBe(2);
    r = act(r, "strike", "e0");
    // The third use hits the per-turn limit; 1 AP remain but Flame paw and
    // Sweeping embers cost 3, so the turn ends on its own.
    expect(currentUnit(r)!.id).not.toBe("ember");
    expect(r.log.join(" ")).toContain("Tuntun has no usable skills left");
  });
  it("keeps the turn while any skill is still usable", () => {
    let r = turnOf("ember");
    r.enemies.forEach((e) => (e.hp = e.maxHp = 200));
    r = act(r, "strike", "e0");
    r = act(r, "strike", "e0");
    r = act(r, "strike", "e0");
    // 3 AP remain: Flame paw is usable, so Tuntun keeps acting.
    expect(currentUnit(r)!.id).toBe("ember");
    expect(currentUnit(r)!.energy).toBe(3);
  });
});

describe("piercing attacks ignore every defense", () => {
  const needleOf = (r: Run) =>
    r.party[0]!.abilities.find((a) => a.id === "pierce")!;
  it("deals its full power through armor and Guard", () => {
    let r = turnOf("pip");
    const foe = r.enemies[0]!;
    foe.hp = foe.maxHp = 100;
    foe.armor = 2;
    foe.guard = 6;
    foe.guardTurns = 2;
    const needle = needleOf(r);
    const power = abilityPower(r, r.party[0]!, needle);
    expect(damagePreview(r, r.party[0]!, needle, foe)).toMatchObject({
      armor: 0,
      blocked: 0,
      damage: power,
    });
    r = act(r, "pierce", "e0");
    expect(r.enemies[0]!.hp).toBe(100 - power);
    // Nothing was spent: the shield is untouched.
    expect(r.enemies[0]!.guard).toBe(6);
    expect(r.log.join(" ")).toContain(
      `${power} damage (${power} attack power, 0 armor, 0 Guard blocked`,
    );
  });
  it("reported case: a 40 HP enemy with 2 armor takes the whole hit", () => {
    let r = turnOf("pip");
    const foe = r.enemies[0]!;
    foe.hp = foe.maxHp = 40;
    foe.armor = 2;
    const power = abilityPower(r, r.party[0]!, needleOf(r));
    r = act(r, "pierce", "e0");
    expect(r.enemies[0]!.hp).toBe(40 - power);
  });
  it("a regular attack on the same defended target is still mitigated", () => {
    const r = turnOf("pip");
    const foe = r.enemies[0]!;
    foe.hp = foe.maxHp = 100;
    foe.armor = 2;
    foe.guard = 6;
    const strike = r.party[0]!.abilities[0]!;
    const preview = damagePreview(r, r.party[0]!, strike, foe);
    expect(preview.armor).toBe(2);
    expect(preview.blocked).toBeGreaterThan(0);
    expect(preview.damage).toBeLessThan(strike.power);
  });
  it("preview and resolution agree for every defense mix", () => {
    for (const [armor, guard] of [
      [0, 0],
      [2, 0],
      [0, 6],
      [3, 4],
    ] as const) {
      let r = turnOf("pip");
      const foe = r.enemies[0]!;
      foe.hp = foe.maxHp = 100;
      foe.armor = armor;
      foe.guard = guard;
      foe.guardTurns = guard ? 2 : 0;
      const needle = needleOf(r);
      const expected = damagePreview(r, r.party[0]!, needle, foe).damage;
      r = act(r, "pierce", "e0");
      expect(100 - r.enemies[0]!.hp).toBe(expected);
    }
  });
});

describe("Dagger line", () => {
  const withThreeFoes = () => {
    const r = start();
    const extra = structuredClone(r.enemies[0]!);
    extra.id = "e2";
    extra.name = "Cave bat";
    r.enemies.push(extra);
    r.enemies.forEach((e) => {
      e.hp = e.maxHp = 500;
      e.armor = 0;
      e.guard = 0;
    });
    return r;
  };
  it("hits the target fully, the one behind it for half and the next for 35%", () => {
    let r = withThreeFoes();
    const line = r.party[0]!.abilities.find((a) => a.id === "line")!;
    const power = abilityPower(r, r.party[0]!, line);
    r = act(r, "line", "e0");
    expect(500 - r.enemies[0]!.hp).toBe(power);
    expect(500 - r.enemies[1]!.hp).toBe(Math.round(power * 0.5));
    expect(500 - r.enemies[2]!.hp).toBe(Math.round(power * 0.35));
  });
  it("only reaches the enemies behind the target, never the ones in front", () => {
    let r = withThreeFoes();
    r = act(r, "line", "e1");
    expect(r.enemies[0]!.hp).toBe(500);
    expect(r.enemies[1]!.hp).toBeLessThan(500);
    expect(r.enemies[2]!.hp).toBeLessThan(500);
    const last = withThreeFoes();
    const hit = act(last, "line", "e2");
    expect(hit.enemies[0]!.hp).toBe(500);
    expect(hit.enemies[1]!.hp).toBe(500);
    expect(hit.enemies[2]!.hp).toBeLessThan(500);
  });
  it("skips fallen enemies when counting who is behind", () => {
    let r = withThreeFoes();
    r.enemies[1]!.hp = 0;
    r = act(r, "line", "e0");
    expect(r.enemies[1]!.hp).toBe(0);
    expect(r.enemies[2]!.hp).toBeLessThan(500);
  });
  it("armor still reduces each hit of the line", () => {
    let r = withThreeFoes();
    r.enemies[1]!.armor = 2;
    const power = abilityPower(
      r,
      r.party[0]!,
      r.party[0]!.abilities.find((a) => a.id === "line")!,
    );
    r = act(r, "line", "e0");
    expect(500 - r.enemies[1]!.hp).toBe(Math.round(power * 0.5) - 2);
  });
  it("is limited to one use per turn and then waits one own turn", () => {
    let r = withThreeFoes();
    const line = r.party[0]!.abilities.find((a) => a.id === "line")!;
    r = act(r, "line", "e0");
    expect(abilityUnavailableReason(r, line)).toBeDefined();
    expect(cooldownRemaining(r.party[0]!, line)).toBe(2);
    r = endTurn(r);
    // Pursian's next turn: still cooling down.
    let guardTurns = 0;
    while (currentUnit(r)!.id !== "pip" && guardTurns++ < 12) r = endTurn(r);
    expect(abilityUnavailableReason(r, line)).toContain("Cooldown");
    r = endTurn(r);
    while (currentUnit(r)!.id !== "pip" && guardTurns++ < 24) r = endTurn(r);
    expect(abilityUnavailableReason(r, line)).toBeUndefined();
  });
});

describe("Taunt on attacks and curses", () => {
  const tauntRun = (seed = 1) => {
    const r = createRun(initialProgress(), ["miso", "pip", "clover"], seed);
    r.enemies.forEach((e) => (e.hp = e.maxHp = 500));
    return turn(r, "miso");
  };
  it("every enemy attack lands on Miso during Taunt", () => {
    let r = tauntRun();
    r = act(r, "taunt", "miso");
    const hits: string[] = [];
    for (let i = 0; i < 6 && r.tauntId; i++) {
      const before = r.log.length;
      r = endTurn(r);
      hits.push(
        ...r.log
          .slice(before)
          .filter((line) => /^(Crypt rat|Moss slime) hits /.test(line)),
      );
    }
    expect(hits.length).toBeGreaterThan(0);
    for (const line of hits) expect(line).toContain("hits Miso");
  });
  it("a curse lands on the previewed cat even if HP changes before it acts", () => {
    const r = tauntRun();
    const imp = r.enemies[0]!;
    imp.name = "Spore imp";
    r.round = 1;
    imp.plan = { kind: "curse", targetId: "pip" };
    const shown = enemyIntent(r, imp)!.targetId;
    r.party.find((c) => c.id === "miso")!.hp = 1;
    expect(shown).toBe("pip");
    expect(enemyIntent(r, imp)!.targetId).toBe("pip");
  });
});

describe("critical hits", () => {
  const party = ["pip", "miso", "clover"];
  it("are off in the engine unless requested", () => {
    const r = createRun(initialProgress(), party);
    expect(r.critChance).toBe(0);
    expect(r.enemyCritChance).toBe(0);
    const hit = act(r, "strike", "e0");
    expect(hit.events.every((e) => !e.crit)).toBe(true);
  });
  it("use 10 percent for everyone", () => {
    const base = createRun(initialProgress(), party, 1, { crit: "on" });
    expect(base.critChance).toBe(10);
    expect(base.enemyCritChance).toBe(10);
  });
  it("a critical hit deals 50 percent more, rounded up, before armor", () => {
    let r = createRun(initialProgress(), party, 1, { crit: 100 });
    r = act(r, "strike", "e0");
    expect(r.events[0]).toMatchObject({ type: "hit", crit: true, damage: 6 });
    expect(r.enemies[0]!.hp).toBe(47 - 6);
    expect(r.log.join(" ")).toContain(
      "Pursian scores a critical hit on Crypt rat!",
    );
    let armored = createRun(initialProgress(), party, 1, { crit: 100 });
    armored.enemies[0]!.armor = 2;
    armored = act(armored, "strike", "e0");
    expect(armored.events[0]).toMatchObject({ crit: true, damage: 4 });
  });
  it("heals can be critical too", () => {
    let r = turn(
      createRun(initialProgress(), party, 1, { crit: 100 }),
      "clover",
    );
    r.party.find((c) => c.id === "miso")!.hp = 1;
    r = act(r, "heal", "miso");
    expect(r.events[0]).toMatchObject({ type: "heal", crit: true, amount: 11 });
    expect(r.party.find((c) => c.id === "miso")!.hp).toBe(12);
    expect(r.log.join(" ")).toContain("Mei lands a critical heal on Miso!");
  });
  it("enemy attacks can be critical", () => {
    let r = createRun(initialProgress(), party, 1, { crit: 100 });
    r = endTurn(r);
    const enemyHits = r.events.filter(
      (e) => e.type === "hit" && e.targetId !== "e0" && e.targetId !== "e1",
    );
    expect(enemyHits.length).toBeGreaterThan(0);
    expect(enemyHits.every((e) => e.crit)).toBe(true);
  });
  it("roll each target of an area attack separately", () => {
    const rates = new Set<number>();
    for (let seed = 1; seed <= 40; seed++) {
      let r = turn(
        createRun(initialProgress(), ["ember", "pip", "miso"], seed, {
          crit: 50,
        }),
        "ember",
      );
      r.enemies.forEach((e) => (e.hp = e.maxHp = 500));
      r = act(r, "cleave", "ember");
      rates.add(r.events.filter((e) => e.crit).length);
    }
    // With 50 percent per target, sometimes none, one or both are critical.
    expect(rates.size).toBeGreaterThan(1);
  });
  it("happen about one time in ten over many hits", () => {
    let hits = 0;
    let crits = 0;
    for (let seed = 1; seed <= 400; seed++) {
      let r = createRun(initialProgress(), party, seed, { crit: "on" });
      r.enemies[0]!.hp = r.enemies[0]!.maxHp = 500;
      r = act(r, "strike", "e0");
      const own = r.events[0]!;
      hits++;
      if (own.crit) crits++;
    }
    expect(crits / hits).toBeGreaterThan(0.05);
    expect(crits / hits).toBeLessThan(0.17);
  });
  it("never change who the enemies target", () => {
    const marks = (crit: "off" | "on") =>
      createRun(initialProgress(), party, 7, { crit }).enemies.map(
        (e) => e.plan,
      );
    expect(marks("on")).toEqual(marks("off"));
  });
});

describe("lifesteal and Miso's shield", () => {
  const foes = (r: Run) =>
    r.enemies.forEach((e) => {
      e.hp = e.maxHp = 500;
      e.armor = e.guard = 0;
    });
  it("Flame paw heals Tuntun for 30 percent of the damage dealt, rounded up", () => {
    let r = turnOf("ember");
    foes(r);
    r.party[0]!.hp = 10;
    const power = abilityPower(r, r.party[0]!, r.party[0]!.abilities[1]!);
    r = act(r, "slam", "e0");
    expect(r.party[0]!.hp).toBe(10 + Math.ceil(power * 0.3));
    expect(
      r.events.some((e) => e.type === "heal" && e.targetId === "ember"),
    ).toBe(true);
    expect(r.log.join(" ")).toContain(
      `Tuntun drains ${Math.ceil(power * 0.3)} HP from Crypt rat.`,
    );
  });
  it("Needle strike drains 30 percent too, so Pursian sustains a team without a healer", () => {
    let r = turnOf("pip");
    foes(r);
    r.party[0]!.hp = 10;
    const pierce = r.party[0]!.abilities.find((a) => a.id === "pierce")!;
    const power = abilityPower(r, r.party[0]!, pierce);
    r = act(r, "pierce", "e0");
    expect(r.party[0]!.hp).toBe(10 + Math.ceil(power * 0.3));
  });
  it("only drains from damage that reaches HP and never over max HP", () => {
    let r = turnOf("ember");
    foes(r);
    r.enemies[0]!.armor = 999;
    r.party[0]!.hp = 10;
    r = act(r, "slam", "e0");
    expect(r.party[0]!.hp).toBe(10);
    r = turnOf("ember");
    foes(r);
    r.party[0]!.hp = r.party[0]!.maxHp - 1;
    r = act(r, "slam", "e0");
    expect(r.party[0]!.hp).toBe(r.party[0]!.maxHp);
  });
  it("Sweeping embers drains once per enemy hit", () => {
    let r = turnOf("ember");
    foes(r);
    r.party[0]!.hp = 5;
    const sweep = r.party[0]!.abilities.find((a) => a.id === "cleave")!;
    const power = abilityPower(r, r.party[0]!, sweep);
    r = act(r, "cleave", "ember");
    expect(r.party[0]!.hp).toBe(5 + 2 * Math.ceil(power * 0.3));
  });
  it("Dagger line drains 30 percent per target hit and critical hits do not raise it", () => {
    let r = turn(
      createRun(initialProgress(), ["pip", "miso", "clover"], 1, { crit: 100 }),
      "pip",
    );
    foes(r);
    r.party[0]!.hp = 5;
    r = act(r, "line", "e0");
    const hits = r.events.filter((e) => e.type === "hit" && "damage" in e);
    const gained = r.party[0]!.hp - 5;
    const expected = hits.reduce(
      (sum, e) =>
        sum + Math.ceil(((e as { damage: number }).damage * 30) / 100),
      0,
    );
    expect(gained).toBe(expected);
    expect(hits.every((e) => (e as { crit?: boolean }).crit)).toBe(true);
  });
  it("Miso's Stand behind me also shields him for three turns", () => {
    let r = turnOf("miso");
    foes(r);
    r = act(r, "taunt", "miso");
    expect(r.tauntId).toBe("miso");
    expect(r.party[0]!.guard).toBe(8);
    expect(r.party[0]!.guardTurns).toBe(GUARD_TURNS);
  });
  it("a Guard shield now lasts three turns", () => {
    expect(GUARD_TURNS).toBe(3);
    let r = turn(start(), "miso");
    r = act(r, "guard", "pip");
    expect(r.party.find((c) => c.id === "pip")!.guardTurns).toBe(3);
  });
});

describe("curse lowers received shields", () => {
  it("a cursed ally receives a smaller Nine lives shield", () => {
    let r = turn(start(), "miso");
    const pip = r.party.find((c) => c.id === "pip")!;
    pip.curse = 2;
    pip.curseTurns = 2;
    r = act(r, "guard", "pip");
    expect(r.party.find((c) => c.id === "pip")!.guard).toBe(6);
    expect(r.log.join(" ")).toContain("Pursian gains a 6 shield");
  });
  it("never goes below zero", () => {
    let r = turn(start(), "miso");
    const pip = r.party.find((c) => c.id === "pip")!;
    pip.curse = 99;
    pip.curseTurns = 2;
    r = act(r, "guard", "pip");
    expect(r.party.find((c) => c.id === "pip")!.guard).toBe(0);
  });
  it("an uncursed ally still gets the full shield", () => {
    const r = act(turn(start(), "miso"), "guard", "pip");
    expect(r.party.find((c) => c.id === "pip")!.guard).toBe(8);
  });
});

describe("misses and evasion", () => {
  const party = ["pip", "miso", "clover"];
  it("evade chance is one percent per initiative above 12, capped", () => {
    expect([5, 12, 13, 20, 24, 99].map(evadeChance)).toEqual([
      0, 0, 1, 8, 12, 12,
    ]);
  });
  it("are off unless luck is on, so tests stay deterministic", () => {
    for (let seed = 1; seed <= 60; seed++) {
      const r = createRun(initialProgress(), party, seed);
      expect(r.luck).toBe(false);
      expect(
        act(r, "strike", "e0").events.every((e) => e.type !== "avoid"),
      ).toBe(true);
    }
  });
  it("happen about one hit in fourteen at the starting fight and deal nothing", () => {
    let tries = 0;
    let avoided = 0;
    for (let seed = 1; seed <= 400; seed++) {
      const r = createRun(initialProgress(), party, seed, { crit: "on" });
      r.enemies[0]!.hp = r.enemies[0]!.maxHp = 500;
      const after = act(r, "strike", "e0");
      tries++;
      const miss = after.events.find((e) => e.type === "avoid");
      if (miss) {
        avoided++;
        expect(after.enemies[0]!.hp).toBe(500);
        expect(currentUnit(after)!.energy).toBe(currentUnit(r)!.energy - 1);
        expect(after.log.join(" ")).toMatch(
          /misses Crypt rat!|Crypt rat evades Pursian's attack!/,
        );
      }
    }
    expect(avoided / tries).toBeGreaterThan(0.03);
    expect(avoided / tries).toBeLessThan(0.14);
  });
  it("a fast target evades more often than a slow one", () => {
    const rate = (index: number, initiative: number) => {
      let avoided = 0;
      for (let seed = 1; seed <= 400; seed++) {
        const r = createRun(initialProgress(), party, seed, { crit: "on" });
        r.enemies[index]!.initiative = initiative;
        r.enemies[index]!.hp = r.enemies[index]!.maxHp = 500;
        const after = act(r, "strike", r.enemies[index]!.id);
        if (after.events.some((e) => e.type === "avoid" && e.kind === "evade"))
          avoided++;
      }
      return avoided / 400;
    };
    expect(rate(0, 24)).toBeGreaterThan(rate(1, 5) + 0.05);
  });
  it("healing and shields never miss", () => {
    for (let seed = 1; seed <= 100; seed++) {
      let r = turn(
        createRun(initialProgress(), party, seed, { crit: "on" }),
        "miso",
      );
      r = act(r, "guard", "pip");
      expect(r.party.find((c) => c.id === "pip")!.guard).toBe(8);
    }
  });
});

describe("cooldown ready events", () => {
  it("announces when a cooling-down skill becomes usable again", () => {
    let r = turnOf("ember");
    r.enemies.forEach((e) => (e.hp = e.maxHp = 500));
    r = act(r, "slam", "e0");
    const slam = r.party[0]!.abilities.find((a) => a.id === "slam")!;
    expect(cooldownRemaining(r.party[0]!, slam)).toBe(2);
    let ready: string | undefined;
    for (let i = 0; i < 20 && !ready; i++) {
      r = endTurn(r);
      const event = r.events.find(
        (e) => e.type === "ready" && e.targetId === "ember",
      );
      if (event && event.type === "ready") ready = event.name;
    }
    expect(ready).toBe("Flame paw");
    expect(
      cooldownRemaining(
        r.party.find((c) => c.id === "ember")!,
        slam,
      ),
    ).toBe(0);
  });
});

describe("curse lowers received healing too", () => {
  it("a cursed ally is healed for less, and never below zero", () => {
    const heal = (curse: number) => {
      let r = turn(start(), "clover");
      const miso = r.party.find((c) => c.id === "miso")!;
      miso.hp = 1;
      miso.curse = curse;
      miso.curseTurns = 2;
      r = act(r, "heal", "miso");
      return r.party.find((c) => c.id === "miso")!.hp - 1;
    };
    const full = heal(0);
    expect(heal(2)).toBe(full - 2);
    expect(heal(99)).toBe(0);
  });
  it("applies to every target of a group heal", () => {
    let r = turn(start(), "clover");
    r = turnOf("clover");
    r.party.forEach((c) => (c.hp = 1));
    r.party.find((c) => c.id === "pip")!.curse = 3;
    r.party.find((c) => c.id === "pip")!.curseTurns = 2;
    const power = abilityPower(r, r.party[0]!, r.party[0]!.abilities[2]!);
    r = act(r, "renewal", "clover");
    const gained = (id: string) => r.party.find((c) => c.id === id)!.hp - 1;
    const others = r.party.filter((c) => c.id !== "pip");
    expect(others.every((c) => gained(c.id) > 0)).toBe(true);
    expect(gained("pip")).toBe(Math.max(0, gained(others[0]!.id) - 3));
    expect(power).toBeGreaterThan(0);
  });
});

describe("Mei lifts curses", () => {
  it("Healing purr can target a cursed ally at full HP and lifts the curse", () => {
    let r = turn(start(), "clover");
    const miso = r.party.find((c) => c.id === "miso")!;
    expect(act(r, "heal", "miso")).toBe(r); // full HP and not cursed: still refused
    miso.curse = 2;
    miso.curseTurns = 2;
    r = act(r, "heal", "miso");
    const after = r.party.find((c) => c.id === "miso")!;
    expect(after.curse + after.curseTurns).toBe(0);
    expect(r.log.some((l) => l.includes("lifts the curse on Miso"))).toBe(true);
  });
  it("Circle of renewal lifts every curse even when everyone is at full HP", () => {
    let r = turnOf("clover");
    expect(act(r, "renewal", "clover")).toBe(r);
    for (const c of r.party.slice(1)) {
      c.curse = 1;
      c.curseTurns = 2;
    }
    r = act(r, "renewal", "clover");
    expect(r.party.every((c) => c.curse === 0 && c.curseTurns === 0)).toBe(
      true,
    );
  });
});

describe("ability reach", () => {
  const ids = (units: { id: string }[]) => units.map((u) => u.id);
  const setup = () => {
    const r = turn(start(), "pip");
    const extra = structuredClone(r.enemies[0]!);
    extra.id = "e2";
    r.enemies.push(extra);
    return { r, pip: r.party.find((u) => u.id === "pip")! };
  };
  const skill = (id: string, r: Run) =>
    currentUnit(r)!.abilities.find((a) => a.id === id)!;
  it("a line starts at the chosen foe and stops after LINE_FALLOFF targets", () => {
    const { r } = setup();
    const line = skill("line", r);
    expect(ids(abilityReach(r, line, "e1"))).toEqual(["e1", "e2"]);
    expect(ids(abilityReach(r, line, "e0"))).toEqual(["e0", "e1", "e2"]);
  });
  it("skips fallen foes and covers every living foe when none is chosen", () => {
    const { r } = setup();
    r.enemies[1]!.hp = 0;
    expect(ids(abilityReach(r, skill("line", r), ""))).toEqual(["e0", "e2"]);
    expect(
      ids(
        abilityReach(
          r,
          { ...skill("line", r), effect: "cleave", target: "all-enemies" },
          "pip",
        ),
      ),
    ).toEqual(["e0", "e2"]);
  });
  it("a single-foe skill reaches only the chosen foe, or the first living foe without a choice", () => {
    const { r } = setup();
    const strike = skill("strike", r);
    expect(ids(abilityReach(r, strike, "e2"))).toEqual(["e2"]);
    expect(ids(abilityReach(r, strike, ""))).toEqual(["e0"]);
    r.enemies[0]!.hp = 0;
    expect(ids(abilityReach(r, strike, ""))).toEqual(["e1"]);
  });
  it("an ally skill reaches the chosen living cat, or the caster without a choice", () => {
    const { r } = setup();
    const ally = { ...skill("strike", r), target: "ally" as const };
    expect(ids(abilityReach(r, ally, "miso"))).toEqual(["miso"]);
    expect(ids(abilityReach(r, ally, ""))).toEqual(["pip"]);
    r.party.find((u) => u.id === "miso")!.hp = 0;
    expect(ids(abilityReach(r, ally, "miso"))).toEqual(["pip"]);
  });
  it("group, self and fallen-ally skills", () => {
    const { r } = setup();
    const base = skill("strike", r);
    r.party.find((u) => u.id === "miso")!.hp = 0;
    expect(
      ids(abilityReach(r, { ...base, target: "all-allies" }, "pip")),
    ).toEqual(["pip", "clover"]);
    expect(ids(abilityReach(r, { ...base, target: "self" }, "pip"))).toEqual([
      "pip",
    ]);
    expect(
      ids(abilityReach(r, { ...base, target: "fallen-ally" }, "miso")),
    ).toEqual(["miso"]);
  });
});

describe("lantern easter egg", () => {
  it("grants 1000 Fishbones up to the cap, then does nothing", () => {
    let p = initialProgress();
    for (let i = 0; i < LAMP_BOOST_MAX; i++) p = lampBoost(p);
    expect([p.fishbones, p.lampBoosts]).toEqual([5030, 5]);
    expect(lampBoost(p)).toBe(p);
  });
  it("is kept by the save, and older saves start at zero", () => {
    const p = lampBoost(initialProgress());
    expect(parseProgress(JSON.stringify(p)).lampBoosts).toBe(1);
    const old: Record<string, unknown> = { ...initialProgress() };
    delete old.lampBoosts;
    expect(parseProgress(JSON.stringify(old)).lampBoosts).toBe(0);
  });
});

describe("Gear drops", () => {
  /** Settles the current room by felling the last foe. */
  const win = (run: Run) => {
    run.enemies.forEach((e, i) => (e.hp = i === 0 ? 1 : 0));
    run.enemies[0]!.guard = run.enemies[0]!.armor = 0;
    run.order = [run.party[0]!.id, ...run.enemies.map((e) => e.id)];
    run.turn = 0;
    currentUnit(run)!.energy = 6;
    return act(run, "strike", "e0");
  };
  const fight = (kind: "elite" | "normal", room: number, seed: number) => {
    const run = createRun(initialProgress(), ["miso", "luna", "pip"], seed);
    run.room = room;
    run.enemies = roomEnemies(room);
    run.node =
      kind === "elite" ? { kind: "elite" } : { kind: "stop", stop: "event" };
    return win(run);
  };
  it("always comes from a won Elite, into the Run bag", () => {
    for (let seed = 1; seed <= 20; seed++) {
      const won = fight("elite", 0, seed);
      expect(GEAR_IDS).toContain(won.drop);
      expect(won.gear).toEqual([won.drop]);
    }
  });
  it("never comes from the boss", () => {
    for (let seed = 1; seed <= 20; seed++) {
      for (const kind of ["normal", "elite"] as const) {
        const won = fight(kind, 2, seed);
        expect([won.drop, won.gear]).toEqual([undefined, []]);
      }
    }
  });
  it("drops from about 30% of won normal fights, mostly Common", () => {
    const rarity = { common: 0, rare: 0, mythic: 0 };
    let drops = 0;
    const n = 2000;
    for (let seed = 1; seed <= n; seed++) {
      const won = fight("normal", 0, seed);
      if (won.drop === undefined) {
        expect(won.gear).toEqual([]);
        continue;
      }
      drops++;
      expect(won.gear).toEqual([won.drop]);
      rarity[GEAR[won.drop]!.rarity]++;
    }
    expect(drops / n).toBeGreaterThan(0.26);
    expect(drops / n).toBeLessThan(0.34);
    // Only Common Gear exists so far; once Rare and Mythic land they follow 70/27/3.
    expect(rarity.common / drops).toBeGreaterThan(0.55);
  });
  it("only drops Gear from the Run's pool: the starter set plus what the save unlocked", () => {
    const starters = GEAR_IDS.filter(
      (id) => GEAR[id]!.starter && GEAR[id]!.expedition === "catacombs",
    );
    for (let seed = 1; seed <= 300; seed++) {
      const run = createRun(initialProgress(), ["miso", "luna", "pip"], seed);
      expect([...run.gearPool].sort()).toEqual([...starters].sort());
      const won = fight("normal", 0, seed);
      if (won.drop) expect(won.gearPool).toContain(won.drop);
    }
    const open = { ...initialProgress(), unlockedGear: ["No such Gear"] };
    const pool = createRun(open, ["miso", "luna", "pip"], 1).gearPool;
    expect(pool).not.toContain("No such Gear");
  });
  it("gives a Treasure stop a bonus Rare or Mythic piece, shown with its Relic", () => {
    let mythic = 0;
    const n = 300;
    for (let seed = 1; seed <= n; seed++) {
      const made = createRun(initialProgress(), ["miso", "luna", "pip"], 1, {
        map: true,
        relics: true,
        lootSeed: seed,
      });
      const run = pickRelic(made, made.offer[0]!);
      expect(run.status).toBe("map");
      const at = run.map[0]!.nodes.findIndex(
        (x) => x.kind === "stop" && x.stop === "treasure",
      );
      if (at < 0) continue;
      const stop = chooseNode(run, at);
      expect(stop.status).toBe("relic");
      expect(stop.gear).toEqual([stop.treasureGear]);
      // Rare or Mythic when the pool has any; only Common exists so far.
      const kinds = new Set(run.gearPool.map((id) => GEAR[id]!.rarity));
      const want = ["rare", "mythic"].filter((k) => kinds.has(k as "rare"));
      if (want.length) expect(want).toContain(GEAR[stop.treasureGear!]!.rarity);
      if (GEAR[stop.treasureGear!]!.rarity === "mythic") mythic++;
      expect(pickRelic(stop, stop.offer[0]!).treasureGear).toBeUndefined();
    }
    expect(mythic).toBeLessThan(n / 2);
  });
  it("cannot be re-rolled by reloading the save", () => {
    const a = fight("normal", 0, 11);
    expect(fight("normal", 0, 11).drop).toBe(a.drop);
    const run = createRun(initialProgress(), ["miso", "luna", "pip"], 4, {
      map: true,
      relics: true,
      lootSeed: 9,
    });
    const reloaded = JSON.parse(JSON.stringify(run)) as Run;
    expect(reloaded.dropRng).toBe(run.dropRng);
  });
  it("is reproducible from the seed and never repeats within a Run", () => {
    expect(fight("elite", 0, 5).drop).toBe(fight("elite", 0, 5).drop);
    let run = fight("elite", 0, 7);
    for (let i = 0; i < 6; i++) {
      run = nextRoom(run);
      run.node = { kind: "elite" };
      run = win(run);
    }
    expect(new Set(run.gear).size).toBe(run.gear.length);
    expect(run.gear.length).toBeLessThanOrEqual(GEAR_IDS.length);
  });
  it("is never banked: the save keeps no Gear from a won Run", () => {
    const won = { ...fight("elite", 0, 3), status: "victory" as const };
    expect(claimRewards(initialProgress(), won).unlockedGear).toEqual([]);
  });
});
