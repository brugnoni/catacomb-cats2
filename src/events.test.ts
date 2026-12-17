import { describe, expect, it } from "vitest";
import {
  act,
  currentUnit,
  CURSES,
  EVENTS,
  chooseEventOption,
  chooseNode,
  choiceIsSafe,
  choiceValue,
  continueEvent,
  createRun,
  generateMap,
  initialProgress,
  pickBoon,
  pickRelic,
  type Run,
} from "./game";
import { makeT } from "./i18n";
import { eventChoice, playRun } from "./sim";

const PARTY = ["miso", "luna", "pip"];
/** A loot seed whose Step 1 stop is an Event. */
const SEED = Array.from({ length: 200 }, (_, i) => i + 1).find((s) =>
  generateMap("catacombs", s ^ 0x6a09e667)[0]!.nodes.some(
    (n) => n.kind === "stop" && n.stop === "event",
  ),
)!;
const open = (seed = SEED, options = {}): Run => {
  const run = createRun(initialProgress(), PARTY, 1, {
    map: true,
    boons: true,
    relics: true,
    lootSeed: seed,
    ...options,
  });
  const started = run.status === "relic" ? pickRelic(run, run.offer[0]!) : run;
  return chooseNode(
    started,
    started.map[0]!.nodes.findIndex((n) => n.kind === "stop"),
  );
};
/** The Run at Event `id`, as if the stop had drawn it. */
const scene = (id: string, options = {}): Run => {
  const run = structuredClone(open(SEED, options));
  run.scene = { id };
  return run;
};
const choice = (id: string, key: string) =>
  EVENTS[id]!.choices.findIndex((c) => c.id === key);

describe("Event stop", () => {
  it("opens an Event before the fight, the same for the same seed", () => {
    const run = open();
    expect(run.status).toBe("event");
    expect(EVENTS[run.scene!.id]).toBeDefined();
    expect(open().scene!.id).toBe(run.scene!.id);
  });
  it("has sixteen Events with 2 to 3 choices and at most one follow-up each", () => {
    expect(Object.keys(EVENTS)).toHaveLength(16);
    for (const e of Object.values(EVENTS)) {
      expect(e.choices.length).toBeGreaterThanOrEqual(2);
      expect(e.choices.length).toBeLessThanOrEqual(3);
      for (const c of e.choices)
        for (const list of c.roll ? [c.roll.win, c.roll.lose] : [c.fixed!])
          expect(
            list.filter((o) => ["boon", "relic", "fight"].includes(o.kind))
              .length,
          ).toBeLessThanOrEqual(1);
    }
  });
  it("has English and Spanish text for every Event and curse", () => {
    const es = makeT("es");
    const texts = [
      ...Object.values(EVENTS).flatMap((e) => [
        e.title,
        e.story,
        ...e.choices.map((c) => c.label),
      ]),
      ...Object.entries(CURSES).flatMap(([name, c]) => [name, c.text]),
    ];
    for (const text of texts) expect(es(text), text).not.toBe(text);
  });
});

describe("Event outcomes", () => {
  it("heal: every living Companion heals, rounded up, and the fallen stay down", () => {
    const run = scene("saucer");
    run.party.forEach((c) => (c.hp = 1));
    run.party[1]!.hp = 0;
    const r = chooseEventOption(run, choice("saucer", "share"));
    expect(r.status).toBe("event");
    expect(r.party[0]!.hp).toBe(1 + Math.ceil(run.party[0]!.maxHp * 0.2));
    expect(r.party[1]!.hp).toBe(0);
    expect(r.scene!.result!.applied).toEqual([{ kind: "heal", percent: 20 }]);
  });
  it("harm: every living Companion loses HP but never the last point", () => {
    const run = scene("whispers");
    run.party[0]!.hp = 1;
    const r = chooseEventOption(run, choice("whispers", "listen"));
    expect(r.party[0]!.hp).toBe(1);
    expect(r.party[1]!.hp).toBe(
      run.party[1]!.hp - Math.ceil(run.party[1]!.maxHp * 0.2),
    );
  });
  it("Boon offer: continuing shows 1 of 3 Boons, and picking one starts the fight", () => {
    const r = continueEvent(
      chooseEventOption(scene("saucer"), choice("saucer", "leave")),
    );
    expect(r.status).toBe("boon");
    expect(r.boonOffer).toHaveLength(3);
    const picked = pickBoon(r, r.boonOffer[0]!);
    expect(picked.status).toBe("combat");
    expect(picked.boons).toHaveLength(1);
  });
  it("Boon grant: the Boon is added at once and the result names it", () => {
    const r = chooseEventOption(scene("basket"), choice("basket", "ribbon"));
    expect(r.boons).toHaveLength(1);
    expect(r.scene!.result!.applied[0]).toMatchObject({
      kind: "boon",
      name: r.boons[0],
    });
    expect(continueEvent(r).status).toBe("combat");
  });
  it("Boon outcomes are skipped when the Run has no Boons", () => {
    const r = chooseEventOption(
      scene("basket", { boons: false }),
      choice("basket", "ribbon"),
    );
    expect(r.scene!.result!.applied).toEqual([]);
    expect(continueEvent(r).status).toBe("combat");
  });
  it("a quiet choice only moves gold and leaves the party alone", () => {
    const run = scene("basket");
    const r = chooseEventOption(run, choice("basket", "walk"));
    expect(r.scene!.result!.applied).toEqual([{ kind: "gold", amount: 15 }]);
    expect(r.gold).toBe(run.gold + 15);
    expect(r.party.map((c) => c.hp)).toEqual(run.party.map((c) => c.hp));
    expect(continueEvent(r).status).toBe("combat");
  });
  it("Relic, curse and fight come from rolls; each can be reached", () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 120; seed++) {
      for (const [id, key] of [
        ["basket", "open"],
        ["whispers", "hiss"],
        ["saucer", "gulp"],
      ] as const) {
        const run = scene(id);
        run.eventRng = seed;
        const r = chooseEventOption(run, choice(id, key));
        for (const o of r.scene!.result!.applied) seen.add(o.kind);
      }
    }
    for (const kind of ["relic", "fight", "boon", "curse", "heal"])
      expect(seen.has(kind), kind).toBe(true);
  });
  it("Relic: continuing shows a 1-of-3 Relic offer, and picking one starts the fight", () => {
    const run = scene("basket");
    run.eventRng = 1;
    let r = chooseEventOption(run, choice("basket", "open"));
    for (let s = 2; r.scene!.result!.applied[0]!.kind !== "relic"; s++) {
      run.eventRng = s;
      r = chooseEventOption(run, choice("basket", "open"));
    }
    r = continueEvent(r);
    expect(r.status).toBe("relic");
    expect(r.offer).toHaveLength(3);
    const picked = pickRelic(r, r.offer[0]!);
    expect(picked.status).toBe("combat");
    expect(picked.relics).toHaveLength(r.relics.length + 1);
  });
  it("curse: Hollow chill makes enemies hit harder, Restless paws slows the cats", () => {
    const power = (cursed: boolean) => {
      const run = scene("basket");
      if (cursed) run.curses.push("Hollow chill");
      return continueEvent(chooseEventOption(run, choice("basket", "walk")))
        .enemies[0]!.abilities[0]!.power;
    };
    expect(power(true)).toBe(power(false) + 2);
    const run = scene("whispers");
    for (let s = 1; s < 200; s++) {
      run.eventRng = s;
      const r = chooseEventOption(run, choice("whispers", "hiss"));
      if (r.curses.includes("Restless paws")) {
        expect(r.party[0]!.initiative).toBe(run.party[0]!.initiative - 3);
        return;
      }
    }
    throw new Error("no curse found");
  });
  it("fight: an extra fight with the defined team comes first, then the Room's own fight", () => {
    const run = scene("basket");
    let r: Run | undefined;
    for (let s = 1; s < 200 && !r; s++) {
      run.eventRng = s;
      const c = chooseEventOption(run, choice("basket", "open"));
      if (c.scene!.result!.applied[0]!.kind === "fight") r = c;
    }
    const fight = structuredClone(continueEvent(r!));
    expect(fight.status).toBe("combat");
    expect(fight.extra).toBe(true);
    expect(fight.enemies.map((e) => e.name)).toEqual([
      "Crypt rat",
      "Crypt rat",
    ]);
    fight.enemies.forEach((e, i) => (e.hp = i ? 0 : 1));
    fight.enemies[0]!.armor = fight.enemies[0]!.guard = 0;
    fight.order = [
      ...fight.party.map((c) => c.id),
      ...fight.enemies.map((e) => e.id),
    ];
    fight.turn = 0;
    fight.round = 1;
    currentUnit(fight)!.energy = 6;
    const after = act(fight, "strike", "e0");
    expect(after.status).toBe("combat");
    expect(after.extra).toBeUndefined();
    expect(after.enemies.map((e) => e.name)).toEqual([
      "Crypt rat",
      "Moss slime",
    ]);
    expect(after.enemies.every((e) => e.hp > 0)).toBe(true);
    expect(after.route).toEqual([]);
  });
});

describe("The other five Events", () => {
  const first = (id: string, key: string, seed = 1) => {
    const run = scene(id);
    run.eventRng = seed;
    return chooseEventOption(run, choice(id, key));
  };
  const rollBoth = (id: string, key: string) => {
    let won: Run | undefined;
    let lost: Run | undefined;
    for (let s = 1; s < 200 && !(won && lost); s++) {
      const r = first(id, key, s);
      if (r.scene!.result!.roll!.won) won ??= r;
      else lost ??= r;
    }
    return { won: won!, lost: lost! };
  };
  it("yarn: pulling pays a Relic or costs 15%; batting trades 10% for a Boon offer", () => {
    const { won, lost } = rollBoth("yarn", "pull");
    expect(won.scene!.result!.applied[0]!.kind).toBe("relic");
    expect(lost.party[0]!.hp).toBe(
      scene("yarn").party[0]!.hp - Math.ceil(lost.party[0]!.maxHp * 0.15),
    );
    const bat = first("yarn", "bat");
    expect(bat.scene!.result!.applied.map((o) => o.kind)).toEqual([
      "harm",
      "boon",
    ]);
    expect(continueEvent(bat).status).toBe("boon");
  });
  it("sunbeam: basking heals 30%; chasing grants a Boon or costs 20%", () => {
    const run = scene("sunbeam");
    run.party.forEach((c) => (c.hp = 1));
    const r = chooseEventOption(run, choice("sunbeam", "bask"));
    expect(r.party[0]!.hp).toBe(1 + Math.ceil(run.party[0]!.maxHp * 0.3));
    const { won, lost } = rollBoth("sunbeam", "chase");
    expect(won.boons).toHaveLength(1);
    expect(lost.party[0]!.hp).toBeLessThan(scene("sunbeam").party[0]!.hp);
  });
  it("bell-mouse: pouncing wins a Relic or starts a slime fight; befriending grants a Boon", () => {
    const { won, lost } = rollBoth("bellmouse", "hunt");
    expect(continueEvent(won).status).toBe("relic");
    const fight = continueEvent(lost);
    expect(fight.extra).toBe(true);
    expect(fight.enemies.map((e) => e.name)).toEqual([
      "Moss slime",
      "Moss slime",
    ]);
    expect(first("bellmouse", "befriend").boons).toHaveLength(1);
  });
  it("post: sharpening trades 10% for a Boon offer; marking grants a Boon or Hollow chill", () => {
    const sharp = continueEvent(first("post", "sharpen"));
    expect(sharp.status).toBe("boon");
    const { won, lost } = rollBoth("post", "mark");
    expect(won.boons).toHaveLength(1);
    expect(lost.curses).toEqual(["Hollow chill"]);
  });
  it("tomcat: the tribute costs 15% for a Relic; the crown wins a Relic or Restless paws", () => {
    const bow = first("tomcat", "bow");
    expect(bow.party[0]!.hp).toBeLessThan(scene("tomcat").party[0]!.hp);
    expect(continueEvent(bow).status).toBe("relic");
    const { won, lost } = rollBoth("tomcat", "crown");
    expect(continueEvent(won).status).toBe("relic");
    expect(lost.curses).toEqual(["Restless paws"]);
    expect(first("tomcat", "story").status).toBe("event");
  });
});

describe("Event rolls and invalid actions", () => {
  it("the same seed gives the same roll, and the odds are on the choice", () => {
    const pick = () => {
      const run = scene("saucer");
      run.eventRng = 77;
      return chooseEventOption(run, choice("saucer", "gulp")).scene!.result;
    };
    expect(pick()).toEqual(pick());
    expect(pick()!.roll!.chance).toBe(50);
  });
  it("rolls follow their odds over many seeds", () => {
    let wins = 0;
    for (let s = 1; s <= 400; s++) {
      const run = scene("saucer");
      run.eventRng = s * 7919;
      if (
        chooseEventOption(run, choice("saucer", "gulp")).scene!.result!.roll!
          .won
      )
        wins++;
    }
    expect(wins).toBeGreaterThan(140);
    expect(wins).toBeLessThan(260);
  });
  it("invalid choices and actions out of turn return the same object", () => {
    const run = open();
    expect(chooseEventOption(run, -1)).toBe(run);
    expect(chooseEventOption(run, 9)).toBe(run);
    expect(continueEvent(run)).toBe(run);
    const done = chooseEventOption(run, 0);
    expect(chooseEventOption(done, 0)).toBe(done);
    const combat = continueEvent(done);
    expect(chooseEventOption(combat, 0)).toBe(combat);
    expect(continueEvent(combat)).toBe(combat);
  });
  it("records the Event and choice on the Run", () => {
    const run = open();
    const r = chooseEventOption(run, 0);
    expect(r.tales).toEqual([
      `${run.scene!.id}:${EVENTS[run.scene!.id]!.choices[0]!.id}`,
    ]);
  });
});

describe("Event bots", () => {
  it("casual takes the first safe choice, tryhard the best expected value", () => {
    for (const id of Object.keys(EVENTS)) {
      const run = scene(id);
      const choices = EVENTS[id]!.choices;
      expect(eventChoice(run, "casual")).toBe(choices.findIndex(choiceIsSafe));
      const values = choices.map(choiceValue);
      expect(values[eventChoice(run, "tryhard")]).toBe(Math.max(...values));
    }
  });
  it("both bots finish whole Runs that meet Events", () => {
    for (const bot of ["casual", "tryhard"] as const) {
      let met = 0;
      for (let seed = 1; seed <= 30 && met < 2; seed++) {
        const result = playRun(initialProgress(), PARTY, seed, bot, undefined, {
          route: "stop",
        });
        expect(result.endRoom).toBeGreaterThanOrEqual(0);
        if (result.events.length) met++;
      }
      expect(met).toBeGreaterThan(0);
    }
  });
});
