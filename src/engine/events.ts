import { type EnemySpec } from "../expeditions";
import { type Run } from "./model";

/** What an Event choice can do. A boon, relic or fight outcome starts after the result is read. */
export type Outcome =
  | { kind: "heal"; percent: number }
  | { kind: "harm"; percent: number }
  | { kind: "boon"; mode: "offer" | "grant" }
  | { kind: "relic" }
  | { kind: "fishbones"; amount: number }
  /** Run gold; negative takes, never below 0. */
  | { kind: "gold"; amount: number }
  | { kind: "curse"; curse: string }
  | { kind: "fight"; enemies: readonly EnemySpec[] };

/** A choice is fixed, or a roll: `chance` percent for `win`, otherwise `lose`. */
export interface EventChoice {
  id: string;
  /** English label; the interface translates it. */
  label: string;
  fixed?: readonly Outcome[];
  roll?: {
    chance: number;
    win: readonly Outcome[];
    lose: readonly Outcome[];
  };
}

export interface GameEvent {
  id: string;
  title: string;
  story: string;
  choices: readonly EventChoice[];
}

/** An outcome that happened, with the Boon's name when one was granted. */
export type Applied = Outcome & { name?: string };

export interface EventResult {
  choice: number;
  /** Set for a roll: its odds and how it fell. */
  roll?: { chance: number; won: boolean };
  applied: Applied[];
}

/** A curse a Run carries. Hollow chill is checked where a Room begins. */
export const CURSES: Record<string, { text: string }> = {
  "Hollow chill": { text: "Enemies deal 2 more damage." },
  "Restless paws": { text: "-3 initiative for every cat." },
};

const RATS: readonly EnemySpec[] = [
  ["Crypt rat", 43, 14, 10],
  ["Crypt rat", 43, 14, 10],
];

const SLIMES: readonly EnemySpec[] = [
  ["Moss slime", 53, 7, 10],
  ["Moss slime", 53, 7, 10],
];

const POND_SLIMES: readonly EnemySpec[] = [
  ["Moss slime", 55, 7, 10],
  ["Spore imp", 45, 9, 10],
];

const BATS: readonly EnemySpec[] = [
  ["Cave bat", 40, 22, 9],
  ["Cave bat", 40, 22, 9],
];

const VAULT_BONES: readonly EnemySpec[] = [
  ["Bone squire", 42, 8, 11],
  ["Bone sentry", 46, 13, 11],
];

const VAULT_SENTRIES: readonly EnemySpec[] = [
  ["Bone sentry", 46, 13, 11],
  ["Bone sentry", 46, 13, 11],
];

/** Every Event; `Expedition.events` says where each is met. Ids and choice ids never change; the texts are translated. */
export const EVENTS: Record<string, GameEvent> = {
  saucer: {
    id: "saucer",
    title: "A saucer of warm milk",
    story:
      "Between two sleeping tombs sits a little saucer of milk, still warm. Nobody is here to say whose it is. The candle beside it purrs.",
    choices: [
      {
        id: "share",
        label: "Share it, one lap each",
        fixed: [{ kind: "heal", percent: 20 }],
      },
      {
        id: "leave",
        label: "Leave it for whoever left it",
        fixed: [{ kind: "boon", mode: "offer" }],
      },
      {
        id: "gulp",
        label: "Lap up every drop",
        roll: {
          chance: 50,
          win: [{ kind: "heal", percent: 40 }],
          lose: [{ kind: "curse", curse: "Hollow chill" }],
        },
      },
    ],
  },
  basket: {
    id: "basket",
    title: "The ribboned basket",
    story:
      "A basket of tiny bones, tied with a faded ribbon and a bell. Something under the bones is breathing, slow and soft, like a cat pretending to sleep.",
    choices: [
      {
        id: "open",
        label: "Lift the lid with one careful paw",
        roll: {
          chance: 60,
          win: [{ kind: "relic" }],
          lose: [{ kind: "fight", enemies: RATS }],
        },
      },
      {
        id: "ribbon",
        label: "Take only the ribbon",
        fixed: [{ kind: "boon", mode: "grant" }],
      },
      {
        id: "walk",
        label: "Pad quietly past",
        fixed: [{ kind: "gold", amount: 15 }],
      },
    ],
  },
  whispers: {
    id: "whispers",
    title: "Whispers in the wall",
    story:
      "The stones hum in a voice that sounds almost like yours. It knows your names. It offers a trade, and it offers it kindly.",
    choices: [
      {
        id: "listen",
        label: "Press an ear to the stone and listen",
        fixed: [
          { kind: "harm", percent: 20 },
          { kind: "boon", mode: "offer" },
        ],
      },
      {
        id: "hiss",
        label: "Hiss back",
        roll: {
          chance: 50,
          win: [{ kind: "boon", mode: "grant" }],
          lose: [
            { kind: "curse", curse: "Restless paws" },
            { kind: "gold", amount: -20 },
          ],
        },
      },
      {
        id: "curl",
        label: "Curl up and wait for it to tire",
        fixed: [{ kind: "heal", percent: 10 }],
      },
    ],
  },
  yarn: {
    id: "yarn",
    title: "A tangle of red yarn",
    story:
      "Red yarn spills from a crack in the wall, unravelling into the dark. Every whisker in the party twitches at once.",
    choices: [
      {
        id: "pull",
        label: "Pull the thread, gently",
        roll: {
          chance: 55,
          win: [{ kind: "relic" }],
          lose: [{ kind: "harm", percent: 15 }],
        },
      },
      {
        id: "bat",
        label: "Bat it around until it gives",
        fixed: [
          { kind: "harm", percent: 10 },
          { kind: "boon", mode: "offer" },
        ],
      },
      {
        id: "nap",
        label: "Nap in the loops",
        fixed: [{ kind: "heal", percent: 15 }],
      },
    ],
  },
  sunbeam: {
    id: "sunbeam",
    title: "A stray sunbeam",
    story:
      "One golden beam falls through a crack in the ceiling and lands on the cold floor. Dust motes dance in it, begging to be chased.",
    choices: [
      {
        id: "bask",
        label: "Bask in it, all together",
        fixed: [{ kind: "heal", percent: 30 }],
      },
      {
        id: "chase",
        label: "Chase the dust motes",
        roll: {
          chance: 50,
          win: [{ kind: "boon", mode: "grant" }],
          lose: [{ kind: "harm", percent: 20 }],
        },
      },
      {
        id: "shade",
        label: "Stay in the shadows",
        fixed: [{ kind: "gold", amount: 20 }],
      },
    ],
  },
  bellmouse: {
    id: "bellmouse",
    title: "The bell-mouse",
    story:
      "A little mouse with a silver bell on its collar sits on a tomb, eating crumbs. It looks at you. It does not run.",
    choices: [
      {
        id: "hunt",
        label: "Pounce",
        roll: {
          chance: 50,
          win: [{ kind: "relic" }],
          lose: [{ kind: "fight", enemies: SLIMES }],
        },
      },
      {
        id: "befriend",
        label: "Offer it a crumb of your own",
        fixed: [{ kind: "boon", mode: "grant" }],
      },
      {
        id: "shoo",
        label: "Look away and let it go",
        fixed: [{ kind: "heal", percent: 10 }],
      },
    ],
  },
  post: {
    id: "post",
    title: "The scratching post",
    story:
      "A tall, shredded post stands in the middle of the hall, lovingly clawed by a hundred ghosts. It smells of home.",
    choices: [
      {
        id: "sharpen",
        label: "Sharpen your claws",
        fixed: [
          { kind: "harm", percent: 10 },
          { kind: "boon", mode: "offer" },
        ],
      },
      {
        id: "mark",
        label: "Leave your mark, loudly",
        roll: {
          chance: 40,
          win: [{ kind: "boon", mode: "grant" }],
          lose: [{ kind: "curse", curse: "Hollow chill" }],
        },
      },
      {
        id: "stretch",
        label: "Stretch and move on",
        fixed: [{ kind: "heal", percent: 10 }],
      },
    ],
  },
  tomcat: {
    id: "tomcat",
    title: "The old tomcat",
    story:
      "A grey tomcat in a tiny crown sits on a crumbling throne. His left ear is missing and he is very proud of it. He says he has been waiting for you.",
    choices: [
      {
        id: "bow",
        label: "Bow low and bring tribute",
        fixed: [{ kind: "harm", percent: 15 }, { kind: "relic" }],
      },
      {
        id: "story",
        label: "Sit and hear his old stories",
        fixed: [{ kind: "heal", percent: 20 }],
      },
      {
        id: "crown",
        label: "Swipe the crown",
        roll: {
          chance: 40,
          win: [{ kind: "relic" }],
          lose: [
            { kind: "curse", curse: "Restless paws" },
            { kind: "gold", amount: -25 },
          ],
        },
      },
    ],
  },
  toadstools: {
    id: "toadstools",
    title: "A ring of glowing toadstools",
    story:
      "Soft green toadstools grow in a perfect ring, humming to themselves. The air inside smells of rain and something sweet.",
    choices: [
      {
        id: "taste",
        label: "Nibble the biggest cap",
        roll: {
          chance: 50,
          win: [{ kind: "heal", percent: 40 }],
          lose: [{ kind: "harm", percent: 20 }],
        },
      },
      {
        id: "dance",
        label: "Dance inside the ring",
        fixed: [
          { kind: "harm", percent: 10 },
          { kind: "boon", mode: "offer" },
        ],
      },
      {
        id: "skirt",
        label: "Skirt the ring, nose held high",
        fixed: [{ kind: "gold", amount: 15 }],
      },
    ],
  },
  pond: {
    id: "pond",
    title: "The still green pond",
    story:
      "A pond as round as a saucer lies under a curtain of moss. Something silver turns lazily below the lily pads.",
    choices: [
      {
        id: "drink",
        label: "Lap a little water",
        fixed: [{ kind: "heal", percent: 20 }],
      },
      {
        id: "fish",
        label: "Fish for the silver thing",
        roll: {
          chance: 55,
          win: [{ kind: "relic" }],
          lose: [{ kind: "fight", enemies: POND_SLIMES }],
        },
      },
      {
        id: "gaze",
        label: "Gaze at your reflections",
        fixed: [{ kind: "boon", mode: "grant" }],
      },
    ],
  },
  roost: {
    id: "roost",
    title: "A roost of sleeping bats",
    story:
      "Little bats hang in a row above a mossy ledge, snoring softly. On the ledge, something glints.",
    choices: [
      {
        id: "sneak",
        label: "Creep up to the glint",
        roll: {
          chance: 60,
          win: [{ kind: "relic" }],
          lose: [{ kind: "fight", enemies: BATS }],
        },
      },
      {
        id: "lullaby",
        label: "Purr them a lullaby",
        roll: {
          chance: 50,
          win: [{ kind: "boon", mode: "grant" }],
          lose: [{ kind: "curse", curse: "Restless paws" }],
        },
      },
      {
        id: "tiptoe",
        label: "Tiptoe past and breathe easy",
        fixed: [{ kind: "heal", percent: 10 }],
      },
    ],
  },
  snail: {
    id: "snail",
    title: "The very old snail",
    story:
      "A snail the size of a footstool inches across the path, carrying a shell full of trinkets. It does not seem to be in a hurry.",
    choices: [
      {
        id: "share",
        label: "Share a quiet snack with it",
        fixed: [{ kind: "heal", percent: 25 }],
      },
      {
        id: "ride",
        label: "Hop on for a ride",
        roll: {
          chance: 50,
          win: [{ kind: "gold", amount: 30 }],
          lose: [{ kind: "curse", curse: "Hollow chill" }],
        },
      },
      {
        id: "shell",
        label: "Rummage in the shell",
        fixed: [{ kind: "harm", percent: 15 }, { kind: "relic" }],
      },
    ],
  },
  ossuary: {
    id: "ossuary",
    title: "The humming ossuary",
    story:
      "Skulls are stacked in tidy rows along the wall, humming a tune that is almost a lullaby. One bone at the top sticks out, just begging to be batted.",
    choices: [
      {
        id: "hum",
        label: "Hum along with the skulls",
        fixed: [{ kind: "heal", percent: 20 }],
      },
      {
        id: "bat",
        label: "Bat the loose bone down",
        roll: {
          chance: 55,
          win: [{ kind: "relic" }],
          lose: [{ kind: "fight", enemies: VAULT_BONES }],
        },
      },
      {
        id: "bow",
        label: "Bow politely and move on",
        fixed: [{ kind: "gold", amount: 20 }],
      },
    ],
  },
  coffin: {
    id: "coffin",
    title: "The coffin with a cat flap",
    story:
      "Someone has cut a neat little flap into a stone coffin. It swings gently, as if a very small paw has just left it.",
    choices: [
      {
        id: "peek",
        label: "Poke your head through the flap",
        roll: {
          chance: 50,
          win: [{ kind: "gold", amount: 30 }],
          lose: [{ kind: "curse", curse: "Hollow chill" }],
        },
      },
      {
        id: "nap",
        label: "Nap on the warm lid",
        fixed: [{ kind: "heal", percent: 15 }],
      },
      {
        id: "pry",
        label: "Pry the lid open",
        fixed: [{ kind: "harm", percent: 15 }, { kind: "relic" }],
      },
    ],
  },
  lantern: {
    id: "lantern",
    title: "A lantern that burns blue",
    story:
      "A lantern hangs in the dark with a cold blue flame. It does not flicker, and it does not seem to mind being watched.",
    choices: [
      {
        id: "warm",
        label: "Warm your paws beside it",
        fixed: [{ kind: "heal", percent: 20 }],
      },
      {
        id: "carry",
        label: "Carry it along",
        roll: {
          chance: 50,
          win: [{ kind: "boon", mode: "grant" }],
          lose: [{ kind: "curse", curse: "Restless paws" }],
        },
      },
      {
        id: "snuff",
        label: "Snuff the flame with a paw",
        fixed: [
          { kind: "harm", percent: 10 },
          { kind: "boon", mode: "offer" },
        ],
      },
    ],
  },
  crown: {
    id: "crown",
    title: "A tiny crown on a bone pillow",
    story:
      "On a pillow made of small bones rests a crown just big enough for a cat. Two sentries stand very still beside it, pretending not to look.",
    choices: [
      {
        id: "wear",
        label: "Try the crown on",
        roll: {
          chance: 55,
          win: [{ kind: "relic" }],
          lose: [{ kind: "fight", enemies: VAULT_SENTRIES }],
        },
      },
      {
        id: "polish",
        label: "Polish it with your sleeve",
        fixed: [{ kind: "gold", amount: 25 }],
      },
      {
        id: "pillow",
        label: "Sleep on the pillow instead",
        fixed: [{ kind: "boon", mode: "grant" }],
      },
    ],
  },
};

/** A rough worth of one outcome, in percent of a party's health, for the tryhard bot. */
const WORTH: Record<Outcome["kind"], number> = {
  heal: 0,
  harm: 0,
  boon: 25,
  relic: 30,
  fishbones: 10,
  gold: 0,
  curse: -25,
  fight: -15,
};
const worth = (o: Outcome) =>
  o.kind === "heal"
    ? o.percent
    : o.kind === "harm"
      ? -o.percent
      : o.kind === "gold"
        ? o.amount / 3
        : WORTH[o.kind];
const sum = (list: readonly Outcome[]) =>
  list.reduce((total, o) => total + worth(o), 0);

/** The expected value of a choice, the tryhard bot's measure. */
export const choiceValue = (choice: EventChoice): number =>
  choice.roll
    ? (choice.roll.chance * sum(choice.roll.win) +
        (100 - choice.roll.chance) * sum(choice.roll.lose)) /
      100
    : sum(choice.fixed ?? []);

/** A choice is safe when nothing about it can hurt: fixed, and no harm, curse or fight. */
export const choiceIsSafe = (choice: EventChoice): boolean =>
  !choice.roll &&
  (choice.fixed ?? []).every(
    (o) => o.kind !== "harm" && o.kind !== "curse" && o.kind !== "fight",
  );

/** Applies the immediate outcomes to `run`; returns what happened and the follow-up to start later. */
export function applyOutcomes(
  run: Run,
  outcomes: readonly Outcome[],
  grant: (run: Run) => string | undefined,
): { applied: Applied[]; next?: Outcome } {
  const applied: Applied[] = [];
  let next: Outcome | undefined;
  for (const o of outcomes) {
    if (o.kind === "heal") {
      for (const c of run.party)
        if (c.hp > 0)
          c.hp = Math.min(
            c.maxHp,
            c.hp + Math.ceil((c.maxHp * o.percent) / 100),
          );
      applied.push(o);
    } else if (o.kind === "harm") {
      for (const c of run.party)
        if (c.hp > 0)
          c.hp = Math.max(1, c.hp - Math.ceil((c.maxHp * o.percent) / 100));
      applied.push(o);
    } else if (o.kind === "fishbones") {
      // Never negative: an Event only gives, and what it gives is kept on defeat.
      const amount = Math.max(0, Math.floor(o.amount));
      run.fishbones += amount;
      run.keptFishbones += amount;
      applied.push(o);
    } else if (o.kind === "gold") {
      run.gold = Math.max(0, run.gold + Math.trunc(o.amount));
      applied.push(o);
    } else if (o.kind === "curse") {
      run.curses.push(o.curse);
      if (o.curse === "Restless paws")
        for (const c of run.party) c.initiative -= 3;
      applied.push(o);
    } else if (o.kind === "boon" && o.mode === "grant") {
      const name = run.useBoons ? grant(run) : undefined;
      if (name) applied.push({ ...o, name });
    } else if (o.kind === "boon" && run.useBoons) {
      next = o;
      applied.push(o);
    } else if (o.kind === "relic" && run.useRelics) {
      next = o;
      applied.push(o);
    } else if (o.kind === "fight") {
      next = o;
      applied.push(o);
    }
  }
  return { applied, next };
}
