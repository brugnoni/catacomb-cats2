import { isDamaging, type Ability, type Run, type Unit } from "./model";
import { relicRandom } from "./state";

export interface Relic {
  /** The Companion it belongs to; it is only offered when that cat is in the party. */
  companion?: string;
  /** Skills it changes; it is only offered while the party has one equipped. */
  skills?: readonly string[];
  /** Locked until bought in the camp shop; never offered before. */
  locked?: boolean;
  text: string;
  drawback?: string;
  /** A change made to the party once, when picked. Other effects are checked where they happen. */
  apply?: (run: Run) => void;
}

/** Rewrites one skill of one cat. */
function tune(
  run: Run,
  catId: string,
  abilityId: string,
  change: (ability: Ability) => void,
) {
  const ability = run.party
    .find((u) => u.id === catId)
    ?.abilities.find((a) => a.id === abilityId);
  if (ability) change(ability);
}

const each = (run: Run, change: (cat: Unit) => void) =>
  run.party.forEach(change);

/** Every Relic. The names are what a Run stores and what gets translated. */
export const RELICS: Record<string, Relic> = {
  "Warm broth": {
    text: "Cleared rooms heal 20% more of max HP.",
  },
  "Lucky whisker": {
    text: "+10% critical chance for your cats.",
    apply: (run) => {
      run.critChance += 10;
    },
  },
  "Thick fur": {
    text: "+1 armor for every cat.",
    apply: (run) => each(run, (c) => (c.armor += 1)),
  },
  "Stone den": {
    text: "Guard and Stand behind me shields cast by your cats are 3 stronger.",
    skills: ["guard", "taunt"],
    apply: (run) =>
      each(run, (c) => {
        for (const a of c.abilities)
          if (a.id === "guard" || a.id === "taunt") a.power += 3;
      }),
  },
  "Reckless torch": {
    locked: true,
    text: "Your cats deal 3 more damage.",
    drawback: "Enemies deal 2 more damage.",
    apply: (run) =>
      each(run, (c) => {
        for (const a of c.abilities) if (isDamaging(a)) a.power += 3;
      }),
  },
  "Heavy collars": {
    locked: true,
    text: "+25% max HP for every cat.",
    drawback: "-4 initiative for every cat.",
    apply: (run) =>
      each(run, (c) => {
        const extra = Math.round(c.maxHp * 0.25);
        c.maxHp += extra;
        if (c.hp > 0) c.hp += extra;
        c.initiative -= 4;
      }),
  },
  "Healing thorns": {
    companion: "clover",
    text: "Thorn swipe also heals the most wounded ally for 3.",
  },
  "Hurried remedy": {
    locked: true,
    companion: "clover",
    text: "Healing purr costs 1 energy.",
    drawback: "Healing purr heals 3 less.",
    skills: ["heal"],
    apply: (run) =>
      tune(run, "clover", "heal", (a) => {
        a.cost = 1;
        a.power -= 3;
        a.turnLimit = 2;
      }),
  },
  "Shield stance": {
    companion: "miso",
    text: "Valiant slash also gives Miso a 3 shield.",
  },
  "Iron coat": {
    locked: true,
    companion: "miso",
    text: "+2 armor for Miso.",
    drawback: "-6 initiative for Miso.",
    apply: (run) =>
      each(run, (c) => {
        if (c.id !== "miso") return;
        c.armor += 2;
        c.initiative -= 6;
      }),
  },
  Kindling: {
    companion: "ember",
    text: "The first Cinder jab of each turn costs no energy.",
  },
  Overheat: {
    locked: true,
    companion: "ember",
    text: "Flame paw has no cooldown.",
    drawback: "Each Flame paw costs Tuntun 5 HP, never the last one.",
    skills: ["slam"],
    apply: (run) =>
      tune(run, "ember", "slam", (a) => {
        delete a.cooldownTurns;
        a.turnLimit = 1;
      }),
  },
  "Full moon": {
    locked: true,
    companion: "luna",
    text: "Moon bolt also hits the next foe for half.",
    apply: (run) =>
      tune(run, "luna", "strike", (a) => {
        a.effect = "line";
        a.falloff = [1, 0.5];
      }),
  },
  "Smoke step": {
    companion: "pip",
    text: "Dagger line has no cooldown.",
    skills: ["line"],
    apply: (run) =>
      tune(run, "pip", "line", (a) => {
        delete a.cooldownTurns;
      }),
  },
};

/** Draws up to three Relics the Run does not hold and the party can use. */
export function rollOffer(run: Run): string[] {
  // The whole table is shuffled before filtering, so the order never depends on
  // the party or on earlier picks: a locked seed cannot be re-rolled by them.
  const order = Object.keys(RELICS);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(relicRandom(run) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order.filter((name) => relicFits(run, name)).slice(0, 3);
}

/** Relics in the loot pools from the first Run; the locked ones come from the camp shop. */
export const relicPoolFor = (unlocked: readonly string[]): string[] =>
  Object.keys(RELICS).filter((n) => !RELICS[n]!.locked || unlocked.includes(n));

/** A Relic the Run does not hold, may drop in it and the party can use. */
export function relicFits(run: Run, name: string): boolean {
  const r = RELICS[name]!;
  return (
    run.relicPool.includes(name) &&
    !run.relics.includes(name) &&
    (!r.companion || run.party.some((u) => u.id === r.companion)) &&
    (!r.skills ||
      run.party.some((u) => u.abilities.some((a) => r.skills!.includes(a.id))))
  );
}
