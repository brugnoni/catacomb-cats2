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

  // Miso
  "Sharpened claws": {
    companion: "miso",
    skill: "strike",
    rarity: "common",
    text: "Valiant slash deals 2 more damage.",
    change: (a) => {
      a.power += 2;
    },
  },
  "Dense coat": {
    companion: "miso",
    skill: "guard",
    rarity: "common",
    text: "Nine lives gives 4 more shield.",
    change: (a) => {
      a.power += 4;
    },
  },
  "Ninth life": {
    companion: "miso",
    skill: "guard",
    rarity: "epic",
    text: "Nine lives gives 5 more shield and can be used once more each turn.",
    change: (a) => {
      a.power += 5;
      a.turnLimit = (a.turnLimit ?? 3) + 1;
    },
  },
  "Loud purr": {
    companion: "miso",
    skill: "taunt",
    rarity: "rare",
    text: "Stand behind me gives 4 more shield.",
    change: (a) => {
      a.power += 4;
    },
  },
  Unmoved: {
    companion: "miso",
    skill: "taunt",
    rarity: "epic",
    text: "Stand behind me costs 1 less energy and gives 3 more shield.",
    change: (a) => {
      a.cost = Math.max(1, a.cost - 1);
      a.power += 3;
    },
  },
  "Tower shield": {
    companion: "miso",
    skill: "wall",
    rarity: "common",
    text: "Shield wall gives 3 more shield to every cat.",
    change: (a) => {
      a.power += 3;
    },
  },
  "Spiked fur": {
    companion: "miso",
    skill: "counter",
    rarity: "rare",
    text: "Counter stance hits back for 4 more damage.",
    change: (a) => {
      a.power += 4;
    },
  },
  "Heavy bash": {
    companion: "miso",
    skill: "bash",
    rarity: "rare",
    text: "Shield bash deals 5 more damage.",
    change: (a) => {
      a.power += 5;
    },
  },

  // Luna
  "Bright bolt": {
    companion: "luna",
    skill: "strike",
    rarity: "common",
    text: "Moon bolt deals 2 more damage.",
    change: (a) => {
      a.power += 2;
    },
  },
  "Silver glint": {
    companion: "luna",
    skill: "strike",
    rarity: "epic",
    text: "Moon bolt deals 3 more damage and heals 25% of it.",
    change: (a) => {
      a.power += 3;
      a.lifesteal = (a.lifesteal ?? 0) + 25;
    },
  },
  "Gentle glow": {
    companion: "luna",
    skill: "fury",
    rarity: "common",
    text: "Moon blessing gives 1 more damage.",
    change: (a) => {
      a.power += 1;
    },
  },
  "Brimming moon": {
    companion: "luna",
    skill: "fury",
    rarity: "epic",
    text: "Moon blessing gives 2 more damage and costs 1 less energy.",
    change: (a) => {
      a.power += 2;
      a.cost = Math.max(1, a.cost - 1);
    },
  },
  "Folded light": {
    companion: "luna",
    skill: "mirage",
    rarity: "rare",
    text: "Mirage costs 1 less energy.",
    change: (a) => {
      a.cost = Math.max(1, a.cost - 1);
    },
  },
  "Overflowing well": {
    companion: "luna",
    skill: "surge",
    rarity: "rare",
    text: "Moonwell gives 1 more energy.",
    change: (a) => {
      a.power += 1;
    },
  },
  "Tidal pull": {
    companion: "luna",
    skill: "surge",
    rarity: "epic",
    text: "Moonwell can be used twice in a room.",
    change: (a) => {
      a.roomLimit = (a.roomLimit ?? 1) + 1;
    },
  },
  "Waxing mark": {
    companion: "luna",
    skill: "mark",
    rarity: "common",
    text: "Lunar mark adds 1 more damage per hit.",
    change: (a) => {
      a.power += 1;
    },
  },

  // Pursian
  "Quick knives": {
    companion: "pip",
    skill: "strike",
    rarity: "common",
    text: "Claw strike deals 2 more damage.",
    change: (a) => {
      a.power += 2;
    },
  },
  "Keen edge": {
    companion: "pip",
    skill: "strike",
    rarity: "epic",
    text: "Claw strike deals 3 more damage and heals 25% of it.",
    change: (a) => {
      a.power += 3;
      a.lifesteal = (a.lifesteal ?? 0) + 25;
    },
  },
  "Long dagger": {
    companion: "pip",
    skill: "line",
    rarity: "common",
    text: "Dagger line deals 2 more damage.",
    change: (a) => {
      a.power += 2;
    },
  },
  "Hungry blade": {
    companion: "pip",
    skill: "line",
    rarity: "rare",
    text: "Dagger line heals 20% more of the damage it deals.",
    change: (a) => {
      a.lifesteal = (a.lifesteal ?? 0) + 20;
    },
  },
  "Needle point": {
    companion: "pip",
    skill: "pierce",
    rarity: "common",
    text: "Needle strike deals 3 more damage.",
    change: (a) => {
      a.power += 3;
    },
  },
  "Hollow needle": {
    companion: "pip",
    skill: "pierce",
    rarity: "epic",
    text: "Needle strike deals 4 more damage and costs 1 less energy.",
    change: (a) => {
      a.power += 4;
      a.cost = Math.max(1, a.cost - 1);
    },
  },
  "Killing edge": {
    companion: "pip",
    skill: "finish",
    rarity: "rare",
    text: "Finisher deals 6 more damage.",
    change: (a) => {
      a.power += 6;
    },
  },
  "Thick smoke": {
    companion: "pip",
    skill: "smoke",
    rarity: "rare",
    text: "Smoke bomb has no cooldown.",
    change: (a) => {
      delete a.cooldownTurns;
    },
  },

  // Mei
  "Sharper thorns": {
    companion: "clover",
    skill: "strike",
    rarity: "common",
    text: "Thorn swipe deals 2 more damage.",
    change: (a) => {
      a.power += 2;
    },
  },
  "Warm purr": {
    companion: "clover",
    skill: "heal",
    rarity: "common",
    text: "Healing purr heals 3 more.",
    change: (a) => {
      a.power += 3;
    },
  },
  "Brimming purr": {
    companion: "clover",
    skill: "heal",
    rarity: "epic",
    text: "Healing purr turns healing beyond full HP into a shield.",
    change: (a) => {
      a.overflowShield = true;
    },
  },
  "Wide circle": {
    companion: "clover",
    skill: "renewal",
    rarity: "common",
    text: "Circle of renewal heals 2 more to every ally.",
    change: (a) => {
      a.power += 2;
    },
  },
  "Easy circle": {
    companion: "clover",
    skill: "renewal",
    rarity: "rare",
    text: "Circle of renewal costs 1 less energy.",
    change: (a) => {
      a.cost = Math.max(1, a.cost - 1);
    },
  },
  "Warm hearth": {
    companion: "clover",
    skill: "revive",
    rarity: "rare",
    text: "Return to the hearth revives at 20% more HP.",
    change: (a) => {
      a.power += 20;
    },
  },
  "Deep bloom": {
    companion: "clover",
    skill: "bloom",
    rarity: "rare",
    text: "Thorn bloom deals 3 more damage.",
    change: (a) => {
      a.power += 3;
    },
  },
  "Four-leaf charm": {
    companion: "clover",
    skill: "charm",
    rarity: "epic",
    text: "Clover charm gives 1 more damage and can be used once more each turn.",
    change: (a) => {
      a.power += 1;
      a.turnLimit = (a.turnLimit ?? 1) + 1;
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
  return order.filter((name) => boonFits(run, name)).slice(0, 3);
}

/** A Boon the Run does not hold, for a skill a Companion has equipped. */
export function boonFits(run: Run, name: string): boolean {
  const boon = BOONS[name]!;
  return (
    !run.boons.includes(name) &&
    run.party.some(
      (u) =>
        u.id === boon.companion && u.abilities.some((a) => a.id === boon.skill),
    )
  );
}

/** Applies a picked Boon to its Companion's skill in the Run. */
export function applyBoon(run: Run, name: string) {
  const boon = BOONS[name]!;
  const ability = run.party
    .find((u) => u.id === boon.companion)
    ?.abilities.find((a) => a.id === boon.skill);
  if (ability) boon.change(ability);
}
