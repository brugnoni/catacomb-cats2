import { type EnemySpec } from "../expeditions";
import { type Run } from "./model";

/** What an Event choice can do. A boon, relic or fight outcome starts after the result is read. */
export type Outcome =
  | { kind: "heal"; percent: number }
  | { kind: "harm"; percent: number }
  | { kind: "boon"; mode: "offer" | "grant" }
  | { kind: "relic" }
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

/** The Events of the Catacombs. Ids and choice ids never change; the texts are translated. */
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
      { id: "walk", label: "Pad quietly past", fixed: [] },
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
          lose: [{ kind: "curse", curse: "Restless paws" }],
        },
      },
      {
        id: "curl",
        label: "Curl up and wait for it to tire",
        fixed: [{ kind: "heal", percent: 10 }],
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
  curse: -25,
  fight: -15,
};
const worth = (o: Outcome) =>
  o.kind === "heal"
    ? o.percent
    : o.kind === "harm"
      ? -o.percent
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
