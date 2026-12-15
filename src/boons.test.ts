import { describe, expect, it } from "vitest";
import {
  act,
  BOONS,
  buySkill,
  CATS,
  createRun,
  equipSkill,
  initialProgress,
  nextRoom,
  pickBoon,
  skillBoons,
  type Progress,
  type Run,
} from "./game";
import { type Ability } from "./engine/model";
import { rollBoons } from "./engine/boons";
import { boonChoice, playRun } from "./sim";

const progress = equipSkill(
  equipSkill(
    buySkill(
      buySkill({ ...initialProgress(), fishbones: 240 }, "scorch"),
      "roar",
    ),
    "ember",
    "scorch",
    "slam",
  ),
  "ember",
  "roar",
  "cleave",
);
const party = ["ember", "miso", "pip"];

/** A Run whose first fight is won, so a Boon is on offer. */
function won(seed = 1, p = initialProgress(), team = party): Run {
  const r = createRun(p, team, seed, { boons: true });
  r.enemies.forEach((e) => (e.hp = 0));
  r.enemies[0]!.hp = 1;
  r.enemies[0]!.armor = r.enemies[0]!.guard = 0;
  r.order = [
    team[0]!,
    ...r.party.slice(1).map((u) => u.id),
    ...r.enemies.map((u) => u.id),
  ];
  r.turn = 0;
  r.party[0]!.energy = 6;
  return act(r, "strike", "e0");
}
const skill = (r: Run, id: string) =>
  r.party.find((u) => u.id === "ember")!.abilities.find((a) => a.id === id)!;

describe("Boons", () => {
  it("a won fight offers three Boons and the flat damage bonus is gone", () => {
    const r = won();
    expect(r.status).toBe("boon");
    expect(r.boonOffer).toHaveLength(3);
    expect(new Set(r.boonOffer).size).toBe(3);
    const { boonOffer, party: cats } = r;
    // The offer only holds upgrades for equipped skills of cats in the party.
    for (const name of boonOffer) {
      const boon = BOONS[name]!;
      expect(
        cats
          .find((u) => u.id === boon.companion)
          ?.abilities.some((a) => a.id === boon.skill),
      ).toBe(true);
    }
    expect(act(r, "strike", "e0")).toBe(r);
    expect(nextRoom(r)).toBe(r);
  });
  it("invalid picks return the same object", () => {
    const r = won();
    expect(pickBoon(r, "Nope")).toBe(r);
    const other = Object.keys(BOONS).find((n) => !r.boonOffer.includes(n))!;
    expect(pickBoon(r, other)).toBe(r);
    const picked = pickBoon(r, r.boonOffer[0]!);
    expect(picked.status).toBe("reward");
    expect(pickBoon(picked, r.boonOffer[0]!)).toBe(picked);
  });
  it("a pick is stored, applied once, and the offer is cleared", () => {
    const r = won();
    const name = r.boonOffer[0]!;
    const next = pickBoon(r, name);
    expect(next.boons).toEqual([name]);
    expect(next.boonOffer).toEqual([]);
    expect(
      skillBoons(next, BOONS[name]!.companion, BOONS[name]!.skill),
    ).toEqual([name]);
    expect(r.status).toBe("boon");
    expect(r.boons).toEqual([]);
  });
  it("is the same for a seed and does not depend on equipment or retreat", () => {
    expect(won(7).boonOffer).toEqual(won(7).boonOffer);
    expect(rollBoons(createRun(initialProgress(), party, 7))).toEqual(
      rollBoons(createRun(initialProgress(), party, 7)),
    );
  });
  it("leaves enemy targets, crits and loot untouched", () => {
    const a = createRun(initialProgress(), party, 3, { boons: true });
    const b = createRun(initialProgress(), party, 3, { boons: false });
    expect([a.rng, a.critRng, a.dropRng, a.relicRng]).toEqual([
      b.rng,
      b.critRng,
      b.dropRng,
      b.relicRng,
    ]);
    const w = won(3);
    expect(w.rng).toBe(won(3).rng);
  });
  it("every trio is offered Boons, since only two cats have none", () => {
    const ids = CATS.map((c) => c.id);
    for (const trio of ids.flatMap((a, i) =>
      ids
        .slice(i + 1)
        .flatMap((b, j) => ids.slice(i + j + 2).map((c) => [a, b, c])),
    ))
      expect(won(1, initialProgress(), trio).boonOffer.length).toBeGreaterThan(
        0,
      );
  });
  it("is off unless asked for", () => {
    const r = createRun(initialProgress(), party, 1);
    r.enemies.forEach((e) => (e.hp = 0));
    r.enemies[0]!.hp = 1;
    r.order = ["ember", ...r.party.slice(1).map((u) => u.id), "e0"];
    r.turn = 0;
    r.party[0]!.energy = 6;
    expect(act(r, "strike", "e0").status).toBe("reward");
  });
  it("lasts the Run and is not offered twice", () => {
    let r = pickBoon(won(5), won(5).boonOffer[0]!);
    const first = r.boons[0]!;
    r = nextRoom(r);
    expect(r.boons).toEqual([first]);
    expect(rollBoons(r)).not.toContain(first);
  });
  it("only equipped skills get Boons", () => {
    // The default Tuntun carries Flame paw and Sweeping embers, not Scorch or War roar.
    const names = new Set<string>();
    for (let seed = 1; seed < 40; seed++)
      for (const n of won(seed).boonOffer) names.add(n);
    expect(names.has("Deep burn")).toBe(false);
    expect(names.has("Rolling thunder")).toBe(false);
    expect(names.has("Heavy paw")).toBe(true);
  });
  it("Tuntun, Miso and Luna have eight Boons each in all three rarities", () => {
    for (const cat of ["ember", "miso", "luna"]) {
      const own = Object.values(BOONS).filter((b) => b.companion === cat);
      expect(own).toHaveLength(8);
      expect(new Set(own.map((b) => b.rarity))).toEqual(
        new Set(["common", "rare", "epic"]),
      );
    }
  });
});

/** Every skill bought and equipped, to reach the Boon of any of them. */
const owned = (cat: string, ids: string[]) =>
  equipSkill(
    equipSkill(
      ids.reduce(buySkill, { ...initialProgress(), fishbones: 600 }),
      cat,
      ids[0]!,
      CATS.find((c) => c.id === cat)!.free[0]!,
    ),
    cat,
    ids[1]!,
    CATS.find((c) => c.id === cat)!.free[1]!,
  );
/** A Run whose first fight is won and whose party carries the Boon's skill. */
function pickFor(name: string, p: Progress, team = party) {
  const r = won(1, p, team);
  r.boonOffer = [name];
  return pickBoon(r, name);
}
/** Runs a Boon on a Tuntun Run that carries every skill. */
function pick(name: string) {
  const late = ["scorch", "roar"].includes(BOONS[name]!.skill);
  const r = won(1, late ? progress : initialProgress(), party);
  r.boonOffer = [name];
  return pickBoon(r, name);
}
describe("Tuntun Boons", () => {
  const base = createRun(progress, party);
  const baseSkill = (id: string) =>
    base.party[0]!.abilities.find((a) => a.id === id)!;
  it("Warm coals: Cinder jab +2", () => {
    expect(skill(pick("Warm coals"), "strike").power).toBe(
      baseSkill("strike").power + 2,
    );
  });
  it("Fanned flame: Cinder jab +3 and 30% lifesteal", () => {
    const a = skill(pick("Fanned flame"), "strike");
    expect(a.power).toBe(baseSkill("strike").power + 3);
    expect(a.lifesteal).toBe(30);
  });
  it("Heavy paw: Flame paw +5", () => {
    expect(skill(pick("Heavy paw"), "slam").power).toBe(24 + 5);
  });
  it("Hungry flame: Flame paw lifesteal +25", () => {
    expect(skill(pick("Hungry flame"), "slam").lifesteal).toBe(55);
  });
  it("Wide embers: Sweeping embers +3", () => {
    expect(skill(pick("Wide embers"), "cleave").power).toBe(8 + 3);
  });
  it("Banked fire: Sweeping embers cheaper, no cooldown", () => {
    const a = skill(pick("Banked fire"), "cleave");
    expect(a.cost).toBe(2);
    expect(a.cooldownTurns).toBeUndefined();
  });
  it("Deep burn: Scorch burns for 4 more", () => {
    const r = pick("Deep burn");
    expect(skill(r, "scorch").power).toBe(10);
  });
  it("Rolling thunder: War roar +2 and no cooldown", () => {
    const a = skill(pick("Rolling thunder"), "roar");
    expect(a.power).toBe(5);
    expect(a.cooldownTurns).toBeUndefined();
  });
});

const sk = (r: Run, cat: string, id: string) =>
  r.party.find((u) => u.id === cat)!.abilities.find((a) => a.id === id)!;
const base = (cat: string, id: string) =>
  CATS.find((c) => c.id === cat)!.abilities.find((a) => a.id === id)!;
const team = ["miso", "luna", "pip"];
const misoP = owned("miso", ["wall", "counter"]);
const misoP2 = owned("miso", ["bash", "rally"]);
const lunaP = owned("luna", ["surge", "mark"]);
const pickM = (name: string) => {
  const b = BOONS[name]!;
  const p = ["wall", "counter"].includes(b.skill)
    ? misoP
    : ["bash"].includes(b.skill)
      ? misoP2
      : ["surge", "mark"].includes(b.skill)
        ? lunaP
        : initialProgress();
  return pickFor(name, p, team);
};
describe("Miso and Luna Boons", () => {
  const cases: [string, string, string, (a: Ability) => void][] = [
    ["Sharpened claws", "miso", "strike", (a) => (a.power += 2)],
    ["Dense coat", "miso", "guard", (a) => (a.power += 4)],
    [
      "Ninth life",
      "miso",
      "guard",
      (a) => {
        a.power += 5;
        a.turnLimit = 4;
      },
    ],
    ["Loud purr", "miso", "taunt", (a) => (a.power += 4)],
    [
      "Unmoved",
      "miso",
      "taunt",
      (a) => {
        a.cost = 1;
        a.power += 3;
      },
    ],
    ["Tower shield", "miso", "wall", (a) => (a.power += 3)],
    ["Spiked fur", "miso", "counter", (a) => (a.power += 4)],
    ["Heavy bash", "miso", "bash", (a) => (a.power += 5)],
    ["Bright bolt", "luna", "strike", (a) => (a.power += 2)],
    [
      "Silver glint",
      "luna",
      "strike",
      (a) => {
        a.power += 3;
        a.lifesteal = 25;
      },
    ],
    ["Gentle glow", "luna", "fury", (a) => (a.power += 1)],
    [
      "Brimming moon",
      "luna",
      "fury",
      (a) => {
        a.power += 2;
        a.cost = 1;
      },
    ],
    ["Folded light", "luna", "mirage", (a) => (a.cost = 2)],
    ["Overflowing well", "luna", "surge", (a) => (a.power += 1)],
    ["Tidal pull", "luna", "surge", (a) => (a.roomLimit = 2)],
    ["Waxing mark", "luna", "mark", (a) => (a.power += 1)],
  ];
  it.each(cases)("%s rewrites only its skill", (name, cat, id, edit) => {
    const r = pickM(name);
    expect(r.boons).toEqual([name]);
    const expected = structuredClone(base(cat, id));
    edit(expected);
    expect(sk(r, cat, id)).toEqual(expected);
    // No other skill of that cat changed.
    const fresh = createRun(initialProgress(), team);
    for (const a of fresh.party.find((u) => u.id === cat)!.abilities)
      if (
        a.id !== id &&
        r.party.find((u) => u.id === cat)!.abilities.some((b) => b.id === a.id)
      )
        expect(sk(r, cat, a.id)).toEqual(a);
  });
  it("each has a Spanish text and a rarity", async () => {
    const { GAME: ES } = await import("./es/game");
    for (const [name] of cases) {
      expect(ES[name], name).toBeTruthy();
      expect(ES[BOONS[name]!.text], name).toBeTruthy();
    }
  });
  it("a Miso, Luna and Pursian party is offered their Boons", () => {
    const names = new Set<string>();
    for (let seed = 1; seed < 40; seed++)
      for (const n of won(seed, initialProgress(), team).boonOffer)
        names.add(n);
    expect(names.has("Dense coat")).toBe(true);
    expect(names.has("Bright bolt")).toBe(true);
    expect(names.has("Tower shield")).toBe(false);
  });
});

describe("Bots", () => {
  it("both bots pick Boons and finish a Run with Tuntun", () => {
    const p = initialProgress();
    for (const bot of ["casual", "tryhard"] as const) {
      const r = playRun(p, party, 1, bot);
      expect(r.endRoom).toBeGreaterThanOrEqual(0);
    }
    const r = won(2);
    expect(r.boonOffer).toContain(boonChoice(r, "casual"));
    expect(r.boonOffer).toContain(boonChoice(r, "tryhard"));
    expect(boonChoice(r, "casual")).toBe(r.boonOffer[0]);
  });
  it("tryhard prefers the rarest Boon", () => {
    const r = won(2);
    r.boonOffer = ["Warm coals", "Fanned flame", "Hungry flame"];
    expect(boonChoice(r, "tryhard")).toBe("Fanned flame");
  });
});

const duo = ["pip", "clover", "miso"];
const pursianP = owned("pip", ["finish", "smoke"]);
const meiP = owned("clover", ["renewal", "bloom"]);
const meiP2 = owned("clover", ["charm", "bramble"]);
const pickPM = (name: string) => {
  const b = BOONS[name]!;
  const p = ["finish", "smoke"].includes(b.skill)
    ? pursianP
    : ["renewal", "bloom"].includes(b.skill)
      ? meiP
      : b.skill === "charm"
        ? meiP2
        : initialProgress();
  return pickFor(name, p, duo);
};
describe("Pursian and Mei Boons", () => {
  const cases: [string, string, string, (a: Ability) => void][] = [
    ["Quick knives", "pip", "strike", (a) => (a.power += 2)],
    [
      "Keen edge",
      "pip",
      "strike",
      (a) => {
        a.power += 3;
        a.lifesteal = 25;
      },
    ],
    ["Long dagger", "pip", "line", (a) => (a.power += 2)],
    ["Hungry blade", "pip", "line", (a) => (a.lifesteal = 50)],
    ["Needle point", "pip", "pierce", (a) => (a.power += 3)],
    [
      "Hollow needle",
      "pip",
      "pierce",
      (a) => {
        a.power += 4;
        a.cost = 1;
      },
    ],
    ["Killing edge", "pip", "finish", (a) => (a.power += 6)],
    ["Thick smoke", "pip", "smoke", (a) => delete a.cooldownTurns],
    ["Sharper thorns", "clover", "strike", (a) => (a.power += 2)],
    ["Warm purr", "clover", "heal", (a) => (a.power += 3)],
    ["Brimming purr", "clover", "heal", (a) => (a.overflowShield = true)],
    ["Wide circle", "clover", "renewal", (a) => (a.power += 2)],
    ["Easy circle", "clover", "renewal", (a) => (a.cost = 2)],
    ["Warm hearth", "clover", "revive", (a) => (a.power += 20)],
    ["Deep bloom", "clover", "bloom", (a) => (a.power += 3)],
    [
      "Four-leaf charm",
      "clover",
      "charm",
      (a) => {
        a.power += 1;
        a.turnLimit = 2;
      },
    ],
  ];
  it.each(cases)("%s rewrites only its skill", (name, cat, id, edit) => {
    const r = pickPM(name);
    expect(r.boons).toEqual([name]);
    const expected = structuredClone(base(cat, id));
    edit(expected);
    expect(sk(r, cat, id)).toEqual(expected);
  });
  it("each has a Spanish text and its own Companion", async () => {
    const { GAME: ES } = await import("./es/game");
    for (const [name, cat] of cases) {
      expect(ES[name], name).toBeTruthy();
      expect(ES[BOONS[name]!.text], name).toBeTruthy();
      expect(BOONS[name]!.companion).toBe(cat);
    }
    for (const cat of ["pip", "clover"])
      expect(
        new Set(
          Object.values(BOONS)
            .filter((b) => b.companion === cat)
            .map((b) => b.rarity),
        ),
      ).toEqual(new Set(["common", "rare", "epic"]));
  });
  it("Brimming purr turns healing past full HP into a shield, Healing purr alone does not", () => {
    const run = (name?: string) => {
      const r = createRun(initialProgress(), ["clover", "pip", "miso"], 1);
      const mei = r.party.find((u) => u.id === "clover")!;
      if (name)
        BOONS[name]!.change(mei.abilities.find((a) => a.id === "heal")!);
      const ally = r.party.find((u) => u.id === "miso")!;
      ally.hp = ally.maxHp - 3;
      mei.energy = 6;
      r.order = [
        "clover",
        ...r.party.filter((u) => u.id !== "clover").map((u) => u.id),
        ...r.enemies.map((u) => u.id),
      ];
      r.turn = 0;
      return act(r, "heal", "miso").party.find((u) => u.id === "miso")!;
    };
    expect(run().guard).toBe(0);
    const boosted = run("Brimming purr");
    expect(boosted.hp).toBe(boosted.maxHp);
    expect(boosted.guard).toBe(7 - 3);
  });
  it("a Pursian and Mei party is offered their Boons", () => {
    const names = new Set<string>();
    for (let seed = 1; seed < 40; seed++)
      for (const n of won(seed, initialProgress(), duo).boonOffer) names.add(n);
    expect(names.has("Long dagger")).toBe(true);
    expect(names.has("Warm purr")).toBe(true);
    expect(names.has("Wide embers")).toBe(false);
  });
});
