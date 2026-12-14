import { type Ability, type Run } from "./model";
import { boonRandom } from "./state";

export type Rarity = "common" | "rare" | "epic";

export interface Boon {
  /** The Companion whose skill it upgrades. */
  companion: string;
  /** The skill it upgrades; it is only offered while that skill is equipped. */
  skill: string;
  rarity: Rarity;
  text: string;
  /** Rewrites the skill once, when picked. */
  change: (ability: Ability) => void;
}

/** Every Boon. The names are what a Run stores and what gets translated. */
export const BOONS: Record<string, Boon> = {
  "Warm coals": {
    companion: "ember",
    skill: "strike",
    rarity: "common",
    text: "Cinder jab deals 2 more damage.",
    change: (a) => {
      a.power += 2;
    },
  },
  "Fanned flame": {
    companion: "ember",
    skill: "strike",
    rarity: "epic",
    text: "Cinder jab deals 3 more damage and heals 30% of it.",
    change: (a) => {
      a.power += 3;
      a.lifesteal = (a.lifesteal ?? 0) + 30;
    },
  },
  "Heavy paw": {
    companion: "ember",
    skill: "slam",
    rarity: "common",
    text: "Flame paw deals 5 more damage.",
    change: (a) => {
      a.power += 5;
    },
  },
  "Hungry flame": {
    companion: "ember",
    skill: "slam",
    rarity: "rare",
    text: "Flame paw heals 25% more of the damage it deals.",
    change: (a) => {
      a.lifesteal = (a.lifesteal ?? 0) + 25;
    },
  },
  "Wide embers": {
    companion: "ember",
    skill: "cleave",
    rarity: "common",
    text: "Sweeping embers deals 3 more damage to every foe.",
    change: (a) => {
      a.power += 3;
    },
  },
  "Banked fire": {
    companion: "ember",
    skill: "cleave",
    rarity: "epic",
    text: "Sweeping embers costs 1 less energy and has no cooldown.",
    change: (a) => {
      a.cost = Math.max(1, a.cost - 1);
      delete a.cooldownTurns;
    },
  },
  "Deep burn": {
    companion: "ember",
    skill: "scorch",
    rarity: "rare",
    text: "Scorch burns for 4 more damage each turn.",
    change: (a) => {
      a.power += 4;
    },
  },
  "Rolling thunder": {
    companion: "ember",
    skill: "roar",
    rarity: "rare",
    text: "War roar weakens enemies by 2 more and has no cooldown.",
    change: (a) => {
      a.power += 2;
      delete a.cooldownTurns;
    },
  },
};

/** The Boons the Run has picked for one skill of one cat, in pick order. */
export const skillBoons = (run: Run, catId: string, skillId: string) =>
  run.boons.filter((name) => {
    const boon = BOONS[name];
    return boon?.companion === catId && boon.skill === skillId;
  });

/** Draws up to three Boons for skills the party has equipped and the Run has not taken. */
export function rollBoons(run: Run): string[] {
  // The whole table is shuffled before filtering, so the draw never depends on
  // the party or on earlier picks: retreating or reloading cannot re-roll it.
  const order = Object.keys(BOONS);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(boonRandom(run) * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order
    .filter((name) => {
      const boon = BOONS[name]!;
      return (
        !run.boons.includes(name) &&
        run.party.some(
          (u) =>
            u.id === boon.companion &&
            u.abilities.some((a) => a.id === boon.skill),
        )
      );
    })
    .slice(0, 3);
}

/** Applies a picked Boon to its Companion's skill in the Run. */
export function applyBoon(run: Run, name: string) {
  const boon = BOONS[name]!;
  const ability = run.party
    .find((u) => u.id === boon.companion)
    ?.abilities.find((a) => a.id === boon.skill);
  if (ability) boon.change(ability);
}
