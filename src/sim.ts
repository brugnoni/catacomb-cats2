import {
  CATS,
  abilityTargetUnavailableReason,
  abilityUnavailableReason,
  act,
  BOONS,
  pickBoon,
  chooseNode,
  buyVendorItem,
  rerollVendor,
  leaveVendor,
  GEAR,
  chooseEventOption,
  continueEvent,
  EVENTS,
  choiceValue,
  choiceIsSafe,
  rest,
  study,
  pickRelic,
  createRun,
  currentUnit,
  damagePreview,
  endTurn,
  equipGear,
  initialProgress,
  runPayout,
  isDamaging,
  nextRoom,
  type Ability,
  type Progress,
  type Run,
} from "./game";
import { type Difficulty } from "./progression";
import { EXPEDITIONS } from "./expeditions";

/**
 * Balance simulator: plays whole expeditions with a bot and reports what happened.
 * Two bots: **casual** (`casualAction`, one greedy move at a time like a normal player;
 * target about 85% wins on Normal) and **tryhard** (`tryhardPlan`, a beam search over the
 * rest of each round; wins nearly everything).
 */
export type BotName = "casual" | "tryhard";
export interface Action {
  /** Undefined means "End turn". */
  abilityId?: string;
  targetId?: string;
}
export interface RunResult {
  won: boolean;
  /** Room (0-2) where the run ended; 3 when the boss fell. */
  endRoom: number;
  rounds: number[];
  /** Lowest living-cat count seen. */
  fewestAlive: number;
  /** Party HP percent when each room was cleared, before the room recovery. */
  hpAtClear: number[];
  /** Turns each Companion took, and how many of them used no skill at all. */
  turns: Record<string, number>;
  idleTurns: Record<string, number>;
  /** Most skills one Companion used in a single turn. */
  maxActionsInTurn: number;
  /** Most rounds any one fight lasted. */
  maxFightRounds: number;
  /** Fights won while no cat lost any HP. */
  flawlessFights: number;
  /** Events met, as "event:choice". */
  events: string[];
  /** Gear worn when the Run ended, Vendor stops visited, and gold spent there. */
  gearWorn: number;
  vendorVisits: number;
  goldSpent: number;
  /** Gold the Run held at its end plus what it spent: the most it took in (Event losses count as spent). */
  goldEarned: number;
  /** The Fishbones the finished Run pays through `runPayout`. */
  payout: number;
}

export const ALL_TEAMS: string[][] = CATS.flatMap((a, i) =>
  CATS.slice(i + 1).flatMap((b, j) =>
    CATS.slice(i + j + 2).map((c) => [a.id, b.id, c.id]),
  ),
);

const alive = <T extends { hp: number }>(units: T[]) =>
  units.filter((u) => u.hp > 0);

/** Every legal skill and target for the cat whose turn it is. */
export function legalActions(run: Run): Required<Action>[] {
  const actor = currentUnit(run)!;
  const out: Required<Action>[] = [];
  for (const ability of actor.abilities) {
    if (abilityUnavailableReason(run, ability)) continue;
    const ids =
      ability.target === "enemy"
        ? alive(run.enemies).map((u) => u.id)
        : ability.target === "ally"
          ? alive(run.party).map((u) => u.id)
          : ability.target === "fallen-ally"
            ? run.party.filter((u) => u.hp <= 0).map((u) => u.id)
            : [actor.id];
    for (const id of ids)
      if (!abilityTargetUnavailableReason(run, ability, id))
        out.push({ abilityId: ability.id, targetId: id });
  }
  return out;
}
const apply = (run: Run, action: Action): Run =>
  action.abilityId
    ? act(run, action.abilityId, action.targetId!)
    : endTurn(run);

/** Casual bot: a reasonable player: greedy damage per energy, heals when hurt, protects and revives. */
export function casualAction(run: Run): Action {
  const actor = currentUnit(run)!;
  const legal = legalActions(run);
  const byId = (a: Required<Action>) =>
    actor.abilities.find((x) => x.id === a.abilityId)!;
  const allies = alive(run.party);
  const wounded = [...allies].sort(
    (a, b) => b.maxHp - b.hp - (a.maxHp - a.hp),
  )[0];
  const pick = (test: (ability: Ability) => boolean, target?: string) =>
    legal.find((a) => test(byId(a)) && (!target || a.targetId === target));
  const revive = pick((x) => x.effect === "revive");
  if (revive) return revive;
  // Moonwell: lend energy to a later ally that has none waiting.
  const later = new Set(run.order.slice(run.turn + 1));
  const moon = legal.find(
    (a) =>
      byId(a).effect === "ap" &&
      a.targetId !== actor.id &&
      later.has(a.targetId) &&
      run.party.find((u) => u.id === a.targetId)!.bonusEnergy === 0,
  );
  if (moon) return moon;
  if (wounded && wounded.hp <= wounded.maxHp * 0.6) {
    const group = allies.filter((c) => c.hp <= c.maxHp * 0.7).length >= 2;
    const heal =
      (group && pick((x) => x.effect === "heal-all")) ||
      pick((x) => x.effect === "heal", wounded.id);
    if (heal) return heal;
  }
  // Read the threads: shield the cat that the strongest enemy has marked.
  const threat = new Map<string, number>();
  for (const e of alive(run.enemies))
    if (e.plan?.targetId)
      threat.set(
        e.plan.targetId,
        (threat.get(e.plan.targetId) ?? 0) + e.abilities[0]!.power,
      );
  const marked = [...threat].sort((a, b) => b[1] - a[1])[0]?.[0];
  const shielded = allies.find((c) => c.id === marked && c.guard === 0);
  const shield = shielded && pick((x) => x.effect === "guard", shielded.id);
  if (shield) return shield;
  // Newer skills, each with a simple trigger a casual player would also use.
  const attackers = alive(run.enemies).filter((e) =>
    ["attack", "slam"].includes(e.plan?.kind ?? ""),
  );
  const wall =
    attackers.length >= 2 &&
    allies.filter((c) => c.guard === 0).length >= 2 &&
    pick((x) => x.effect === "guard" && x.target === "all-allies");
  if (wall) return wall;
  const hunted = allies.find((c) => c.id === marked);
  const smoke =
    hunted && !hunted.smoke && pick((x) => x.effect === "smoke", hunted.id);
  if (smoke) return smoke;
  const ward =
    wounded &&
    wounded.wardTurns === 0 &&
    wounded.hp <= wounded.maxHp * 0.8 &&
    pick((x) => x.effect === "ward", wounded.id);
  if (ward) return ward;
  const roar =
    attackers.length >= 2 && !run.roar && pick((x) => x.effect === "roar");
  if (roar) return roar;
  const counter =
    attackers.some((e) => e.plan?.targetId === actor.id) &&
    actor.reflectTurns === 0 &&
    pick((x) => x.effect === "counter");
  if (counter) return counter;
  const strongest = [...attackers].sort(
    (a, b) => b.abilities[0]!.power - a.abilities[0]!.power,
  )[0];
  const mirage =
    strongest &&
    alive(run.enemies).length >= 2 &&
    strongest.plan?.kind === "attack" &&
    pick((x) => x.effect === "mirage", strongest.id);
  if (mirage) return mirage;
  const toBurn = [...alive(run.enemies)].sort((a, b) => b.hp - a.hp)[0];
  const burn =
    toBurn &&
    toBurn.burnTurns === 0 &&
    toBurn.hp > 20 &&
    pick((x) => x.effect === "burn", toBurn.id);
  if (burn) return burn;
  const toMark = [...alive(run.enemies)].sort((a, b) => b.hp - a.hp)[0];
  const markIt =
    toMark &&
    !toMark.marked &&
    actor.energy >= 3 &&
    pick((x) => x.effect === "mark", toMark.id);
  if (markIt) return markIt;
  const bless = legal.find(
    (a) =>
      byId(a).effect === "fury" &&
      allies.some((c) => c.id === a.targetId && c.furyTurns === 0),
  );
  if (bless) return bless;
  const rally =
    allies.filter((c) => c.furyTurns === 0).length >= 2 &&
    pick((x) => x.effect === "rally");
  if (rally) return rally;
  // Thorn bloom and Shield bash: a hit that also tends to the team.
  const lowest = [...alive(run.enemies)].sort((a, b) => a.hp - b.hp)[0];
  const bloom =
    lowest &&
    wounded &&
    wounded.hp < wounded.maxHp &&
    pick((x) => x.effect === "bloom", lowest.id);
  if (bloom) return bloom;
  const bash =
    lowest && actor.guard === 0 && pick((x) => x.effect === "bash", lowest.id);
  if (bash) return bash;
  const taunt = pick((x) => x.effect === "taunt");
  if (taunt && allies.some((c) => c.hp < c.maxHp * 0.7)) return taunt;
  const enemies = [...alive(run.enemies)].sort((a, b) => a.hp - b.hp);
  let best: Required<Action> | undefined;
  let bestScore = -1;
  for (const action of legal) {
    const ability = byId(action);
    if (!isDamaging(ability)) continue;
    for (const enemy of ability.target === "enemy" ? enemies : [enemies[0]!]) {
      let dealt = damagePreview(run, actor, ability, enemy).damage;
      if (ability.effect === "cleave")
        dealt = enemies.reduce(
          (sum, e) => sum + damagePreview(run, actor, ability, e).damage,
          0,
        );
      const score = dealt / ability.cost + (enemy.hp <= dealt ? 3 : 0);
      if (score > bestScore) {
        bestScore = score;
        best = { abilityId: ability.id, targetId: action.targetId };
        if (ability.target === "enemy") best.targetId = enemy.id;
      }
    }
  }
  const guardLast = best ? undefined : pick((x) => x.effect === "guard");
  return best ?? guardLast ?? {};
}

function evaluate(run: Run): number {
  if (run.status === "defeat") return -1000;
  const hp = run.party.reduce((s, u) => s + u.hp / u.maxHp, 0);
  const up = alive(run.party).length;
  if (run.status === "victory") return 2000 + hp * 50;
  if (run.status === "reward") return 1000 + run.room * 400 + hp * 50 + up * 20;
  const foe = run.enemies.reduce((s, u) => s + u.hp / u.maxHp, 0);
  // Setup the search cannot see as hp: shields, damage boosts and wards held by cats, marks and curses on foes, energy lent forward.
  const held = alive(run.party).reduce(
    (s, u) =>
      s +
      (u.fury > 0 ? 0.15 : 0) +
      (u.wardTurns > 0 ? 0.2 : 0) +
      u.bonusEnergy * 0.1,
    0,
  );
  const hexed = alive(run.enemies).reduce(
    (s, u) => s + (u.marked ? 0.2 : 0) + (u.curse > 0 ? 0.15 : 0),
    0,
  );
  return (
    (held + hexed) * 30 +
    hp * 40 +
    up * 25 -
    foe * 45 -
    alive(run.enemies).length * 12
  );
}

/** Tryhard bot: beam search over the rest of the round; the engine is deterministic without crits. */
export function tryhardPlan(run: Run, width = 24, maxDepth = 14): Action[] {
  interface Node {
    state: Run;
    path: Action[];
    score: number;
  }
  const round = run.round;
  const room = run.room;
  let beam: Node[] = [{ state: run, path: [], score: 0 }];
  const done: Node[] = [];
  for (let depth = 0; depth < maxDepth && beam.length; depth++) {
    const next: Node[] = [];
    for (const node of beam) {
      const options: Action[] = [...legalActions(node.state), {}];
      for (const action of options) {
        const state = apply(node.state, action);
        if (state === node.state) continue;
        const child = {
          state,
          path: [...node.path, action],
          score: evaluate(state),
        };
        if (
          state.status !== "combat" ||
          state.round !== round ||
          state.room !== room
        )
          done.push(child);
        else next.push(child);
      }
    }
    beam = next.sort((a, b) => b.score - a.score).slice(0, width);
  }
  const pool = done.length ? done : beam;
  pool.sort((a, b) => b.score - a.score);
  return pool[0]?.path ?? [{}];
}

const RARITY_RANK = { common: 0, rare: 1, epic: 2 } as const;

/** Casual takes the first Boon offered; tryhard takes the rarest (the first of equals). */
export function boonChoice(run: Run, bot: BotName): string {
  const offer = run.boonOffer;
  if (bot === "casual") return offer[0]!;
  return offer.reduce((best, name) =>
    RARITY_RANK[BOONS[name]!.rarity] > RARITY_RANK[BOONS[best]!.rarity]
      ? name
      : best,
  );
}

export interface PlayOptions {
  difficulty?: Difficulty;
  /** The Run map is on unless false; the bot routes by party HP. "elite" and "stop" fix the node kind instead. */
  route?: "hp" | "elite" | "stop";
  map?: boolean;
  /** Offers Relics (the bots take the first one); off by default until the M2 re-tune models them. */
  relics?: boolean;
  /** Takes this Boon whenever it is offered (to measure it); otherwise the bot's usual pick. */
  boon?: string;
  /** Starts the Run with this Gear in the bag (to measure one piece); the bot wears it as usual. */
  gear?: string;
  /** A fixed Vendor strategy: buys only this kind of stock ("none" buys nothing); otherwise the bot's own rule. */
  buy?: BuyStrategy;
}

export type BuyStrategy = "gear" | "relic" | "heal" | "none";

const partyPercent = (run: Run) =>
  Math.round(
    (100 * run.party.reduce((s, u) => s + u.hp, 0)) /
      run.party.reduce((s, u) => s + u.maxHp, 0),
  );

/** Party HP share (0-1) above which each bot takes an Elite instead of a stop. */
const ELITE_HP = { casual: 0.8, tryhard: 0.6 } as const;

/** Which node of the open step a bot takes: Elite when healthy enough (casual only above 80%, tryhard from 60%). */
export function nodeChoice(
  run: Run,
  bot: BotName,
  route: PlayOptions["route"] = "hp",
): number {
  const nodes = run.map[run.room]!.nodes;
  const elite = nodes.findIndex((n) => n.kind === "elite");
  const stop = nodes.findIndex((n) => n.kind === "stop");
  if (route === "elite") return elite;
  if (route === "stop") return stop;
  // Each bot detours to a Vendor once it carries enough gold (40 each: Step 2 holds at most 40 gold without Events, so the spec's 60 never fires).
  const vendor = (nodes[stop] as { stop?: string }).stop === "vendor";
  if (vendor && run.gold >= VENDOR_GOLD[bot]) return stop;
  const share = partyPercent(run) / 100;
  const healthy =
    bot === "casual" ? share > ELITE_HP.casual : share >= ELITE_HP.tryhard;
  return healthy ? elite : stop;
}

/** Gold each bot needs before it takes a Vendor stop. */
const VENDOR_GOLD = { casual: 40, tryhard: 40 } as const;
/** Party HP share below which a bot buys the heal at a Vendor. */
const VENDOR_HEAL_BELOW = { casual: 0.5, tryhard: 0.8 } as const;
const GEAR_RANK = { common: 0, rare: 1, mythic: 2 } as const;

/**
 * Shops at a Vendor. Casual buys the cheapest Gear first, then a Relic, then a Boon, heals
 * when the party is under half HP and never rerolls. Tryhard buys the best Gear first, then
 * Relic and Boon, and rerolls once when no Rare or Mythic Gear is on offer.
 */
function shop(run: Run, bot: BotName, buy?: BuyStrategy): Run {
  if (buy) return leaveVendor(wearAll(fixedBuys(run, buy)));
  const items = () => run.shop!.items.filter((i) => !i.sold);
  const order = (kind: string) =>
    items()
      .filter((i) => i.kind === kind && i.price <= run.gold)
      .sort((a, b) =>
        kind === "gear" && bot === "tryhard"
          ? GEAR_RANK[GEAR[b.id]!.rarity] - GEAR_RANK[GEAR[a.id]!.rarity]
          : a.price - b.price,
      );
  if (
    bot === "tryhard" &&
    run.shop!.rerolls === 0 &&
    !items().some((i) => i.kind === "gear" && GEAR[i.id]!.rarity !== "common")
  )
    run = rerollVendor(run);
  if (bot === "tryhard") return leaveVendor(wearAll(simulatedBuys(run)));
  for (;;) {
    const hurt = partyPercent(run) / 100 < VENDOR_HEAL_BELOW[bot];
    const pick =
      (hurt ? order("heal")[0] : undefined) ??
      order("gear")[0] ??
      order("relic")[0] ??
      order("boon")[0];
    const bought = pick && buyVendorItem(run, run.shop!.items.indexOf(pick));
    if (!bought || bought === run) break;
    run = bought;
  }
  return leaveVendor(wearAll(run));
}

/** Scores a Run after leaving the Vendor: plays the next fight's first round with a narrow beam. */
function lookahead(run: Run): number {
  let state = leaveVendor(wearAll(run));
  if (state.status === "map") {
    const nodes = state.map[state.room]!.nodes;
    const fight = nodes.findIndex((n) => n.kind !== "stop");
    state = chooseNode(state, fight < 0 ? 0 : fight);
  }
  if (state.status !== "combat") return evaluate(state);
  for (const action of tryhardPlan(state, 4, 8)) {
    const next = apply(state, action);
    if (next === state) break;
    state = next;
    if (state.status !== "combat") break;
  }
  return evaluate(state);
}

/**
 * Tryhard shopping: simulates every affordable purchase (and keeping the gold) with
 * `lookahead`, buys the best one and repeats until nothing beats keeping the gold.
 */
/** A fixed strategy: buy every affordable item of one kind, cheapest first. */
function fixedBuys(run: Run, buy: BuyStrategy): Run {
  if (buy === "none") return run;
  for (;;) {
    const pick = run
      .shop!.items.filter(
        (i) =>
          !i.sold &&
          i.kind === buy &&
          i.price <= run.gold &&
          (buy !== "heal" || run.party.some((u) => u.hp > 0 && u.hp < u.maxHp)),
      )
      .sort((a, b) => a.price - b.price)[0];
    const bought = pick && buyVendorItem(run, run.shop!.items.indexOf(pick));
    if (!bought || bought === run) return run;
    run = bought;
  }
}

function simulatedBuys(run: Run): Run {
  for (;;) {
    const hurt = partyPercent(run) < VENDOR_HEAL_BELOW.tryhard * 100;
    let best: { run: Run; score: number } | undefined;
    const keep = lookahead(run);
    for (const [i, item] of run.shop!.items.entries()) {
      if (item.sold || item.price > run.gold) continue;
      const bought = buyVendorItem(run, i);
      if (!bought || bought === run) continue;
      // A tie goes to the heal when hurt, else to the cheaper item (items are in slot order).
      const score = lookahead(bought) + (hurt && item.kind === "heal" ? 1 : 0);
      if (score > keep && (!best || score > best.score))
        best = { run: bought, score };
    }
    if (!best) return run;
    run = best.run;
  }
}

/** Party HP share below which each bot rests at a Campfire instead of studying. */
const REST_BELOW = { casual: 0.6, tryhard: 0.45 } as const;

/** Rest when the party is hurt enough, else Study (Rest when there is nothing to study). */
function campChoice(run: Run, bot: BotName): Run {
  const hurt = partyPercent(run) / 100 < REST_BELOW[bot];
  const studied = hurt ? run : study(run);
  return studied !== run ? studied : rest(run);
}

/** The Event choice a bot takes: casual the first safe one, tryhard the best expected value. */
export function eventChoice(run: Run, bot: BotName): number {
  const choices = EVENTS[run.scene!.id]!.choices;
  if (bot === "casual") {
    const safe = choices.findIndex(choiceIsSafe);
    if (safe >= 0) return safe;
  }
  const values = choices.map(choiceValue);
  return values.indexOf(Math.max(...values));
}

/** Plays one expedition from the first turn to victory or defeat. */
export function playRun(
  progress: Progress,
  party: string[],
  seed: number,
  bot: BotName,
  expedition?: string,
  options: PlayOptions = {},
): RunResult {
  let run = createRun(progress, party, seed, {
    expedition,
    difficulty: options.difficulty,
    map: options.map ?? true,
    relics: options.relics ?? false,
    boons: true,
  });
  if (options.gear) run = { ...run, gear: [...run.gear, options.gear] };
  const rounds: number[] = [];
  const hpAtClear: number[] = [];
  let fewestAlive = 3;
  const turns: Record<string, number> = {};
  const idleTurns: Record<string, number> = {};
  // A turn is idle when its Companion used no skill before the turn passed.
  let used = false;
  // The last state of a fight: the Room recovery is applied when it ends, so measure before it.
  let lastFight = run;
  let actionsInTurn = 0;
  let maxActionsInTurn = 0;
  let maxFightRounds = 0;
  let flawlessFights = 0;
  let vendorVisits = 0;
  let goldSpent = 0;
  const hpTotal = (r: Run) => r.party.reduce((s, u) => s + u.hp, 0);
  let fightStartHp = hpTotal(run);
  let lowestHp = fightStartHp;
  for (let guard = 0; guard < 4000; guard++) {
    fewestAlive = Math.min(fewestAlive, alive(run.party).length);
    if (run.status === "map") {
      run = wearAll(run);
      run = chooseNode(run, nodeChoice(run, bot, options.route));
      continue;
    }
    if (run.status === "event") {
      run = run.scene!.result
        ? continueEvent(run)
        : chooseEventOption(run, eventChoice(run, bot));
      continue;
    }
    if (run.status === "vendor") {
      const gold = run.gold;
      run = shop(run, bot, options.buy);
      vendorVisits++;
      goldSpent += gold - run.gold;
      continue;
    }
    if (run.status === "campfire") {
      run = campChoice(run, bot);
      continue;
    }
    if (run.status === "relic") {
      run = pickRelic(run, run.offer[0]!);
      continue;
    }
    if (run.status === "boon") {
      run = pickBoon(
        run,
        options.boon && run.boonOffer.includes(options.boon)
          ? options.boon
          : boonChoice(run, bot),
      );
      continue;
    }
    if (run.status === "reward") {
      rounds.push(run.round);
      hpAtClear.push(partyPercent(lastFight));
      maxFightRounds = Math.max(maxFightRounds, run.round);
      if (lowestHp >= fightStartHp) flawlessFights++;
      run = nextRoom(run);
      fightStartHp = hpTotal(run);
      lowestHp = fightStartHp;
      continue;
    }
    if (run.status !== "combat") break;
    const plan = bot === "tryhard" ? tryhardPlan(run) : [casualAction(run)];
    for (const action of plan) {
      const before = run;
      const actor = currentUnit(run)!;
      lastFight = run;
      run = apply(run, action);
      if (run === before) run = endTurn(run);
      if (action.abilityId && run !== before) {
        used = true;
        actionsInTurn++;
        maxActionsInTurn = Math.max(maxActionsInTurn, actionsInTurn);
      }
      lowestHp = Math.min(lowestHp, hpTotal(run));
      const passed =
        run.status !== "combat" ||
        run.room !== before.room ||
        run.round !== before.round ||
        run.turn !== before.turn;
      if (passed) {
        turns[actor.id] = (turns[actor.id] ?? 0) + 1;
        if (!used) idleTurns[actor.id] = (idleTurns[actor.id] ?? 0) + 1;
        used = false;
        actionsInTurn = 0;
      }
      if (run.status !== "combat") break;
    }
  }
  if (run.status === "victory") {
    rounds.push(run.round);
    maxFightRounds = Math.max(maxFightRounds, run.round);
    if (lowestHp >= fightStartHp) flawlessFights++;
  }
  if (run.status === "combat")
    maxFightRounds = Math.max(maxFightRounds, run.round);
  return {
    won: run.status === "victory",
    endRoom: run.status === "victory" ? 3 : run.room,
    rounds,
    fewestAlive,
    hpAtClear,
    turns,
    idleTurns,
    maxActionsInTurn,
    maxFightRounds,
    flawlessFights,
    events: run.tales,
    gearWorn: Object.values(run.worn).flat().length,
    vendorVisits,
    goldSpent,
    goldEarned: run.gold + goldSpent,
    payout: runPayout(run),
  };
}

/** A typical player's save after `wins` expedition victories: only the win count grows. */
export function playerAfter(wins: number): Progress {
  return {
    ...initialProgress(),
    expeditionWins: { [EXPEDITIONS[0]!.id]: wins },
  };
}

/** A save that just opened Bone Vault: 3 Catacombs wins and 5 Warrens wins. */
export function playerAtVault(): Progress {
  return {
    ...playerAfter(3),
    expeditionWins: { catacombs: 3, warrens: 5 },
  };
}

/** A save that just opened The Final Hall: 3 Catacombs, 5 Warrens and 5 Vault wins. */
export function playerAtHall(): Progress {
  return {
    ...playerAfter(3),
    expeditionWins: { catacombs: 3, warrens: 5, vault: 5 },
  };
}

/**
 * Wears every Gear in the Run bag, highest rarity first, on a Companion its hint names
 * (any Companion with a free slot when none of them is in the party or all are full).
 */
function wearAll(run: Run): Run {
  const bag = [...run.gear]
    .filter((id) => !Object.values(run.worn).flat().includes(id))
    .sort((a, b) => GEAR_RANK[GEAR[b]!.rarity] - GEAR_RANK[GEAR[a]!.rarity]);
  for (const id of bag) {
    const hint = GEAR[id]!.suits;
    const units = [
      ...run.party.filter((u) => hint.includes(u.id)),
      ...run.party.filter((u) => !hint.includes(u.id)),
    ];
    for (const unit of units) {
      const next = equipGear(run, unit.id, id);
      if (next !== run) {
        run = next;
        break;
      }
    }
  }
  return run;
}

export type Loadout = "free" | "bought" | "mixed";

/** The same save with every skill owned and each cat carrying this pair of its pool. */
export function withLoadout(
  progress: Progress,
  party: string[],
  kind: Loadout,
): Progress {
  const pools = party.map((id) =>
    CATS.find((c) => c.id === id)!.abilities.slice(1),
  );
  const bought = pools.flatMap((pool, i) =>
    pool
      .filter((a) => !CATS.find((c) => c.id === party[i])!.free.includes(a.id))
      .map((a) => a.id),
  );
  const skills = Object.fromEntries(
    party.map((id, i) => {
      const free = CATS.find((c) => c.id === id)!.free;
      const extra = pools[i]!.map((a) => a.id).filter((x) => !free.includes(x));
      const pair =
        kind === "free"
          ? [...free]
          : kind === "bought"
            ? extra.slice(-2)
            : [free[0]!, extra[0]!];
      return [id, pair];
    }),
  );
  return { ...progress, boughtSkills: bought, skills, unlockedDifficulty: 2 };
}

export interface Summary {
  runs: number;
  winRate: number;
  avgRounds: number;
  /** Mean rounds of each Room that was cleared. */
  roundsByRoom: number[];
  avgFewestAlive: number;
  avgHpAtClear: number[];
  lostInRoom: number[];
  /** Share of each Companion's turns that used no skill (0-1), over the given runs. */
  idleRate: Record<string, number>;
  /** Per Run: Gear worn at the end, Vendor stops visited, gold spent at Vendors. */
  avgGearWorn: number;
  avgVendorVisits: number;
  avgGoldSpent: number;
}
export function summarize(results: RunResult[]): Summary {
  const n = results.length;
  const avg = (f: (r: RunResult) => number) =>
    results.reduce((s, r) => s + f(r), 0) / n;
  const roomAvg = (room: number) => {
    const hits = results.filter((r) => r.hpAtClear[room] !== undefined);
    return hits.length
      ? hits.reduce((s, r) => s + r.hpAtClear[room]!, 0) / hits.length
      : NaN;
  };
  return {
    runs: n,
    winRate: results.filter((r) => r.won).length / n,
    avgRounds: avg((r) => r.rounds.reduce((s, x) => s + x, 0)),
    roundsByRoom: [0, 1, 2].map((room) => {
      const hits = results.filter((r) => r.rounds[room] !== undefined);
      return hits.length
        ? hits.reduce((s, r) => s + r.rounds[room]!, 0) / hits.length
        : NaN;
    }),
    avgFewestAlive: avg((r) => r.fewestAlive),
    avgHpAtClear: [0, 1, 2].map(roomAvg),
    lostInRoom: [0, 1, 2].map(
      (room) => results.filter((r) => !r.won && r.endRoom === room).length,
    ),
    idleRate: idleRates(results),
    avgGearWorn: avg((r) => r.gearWorn),
    avgVendorVisits: avg((r) => r.vendorVisits),
    avgGoldSpent: avg((r) => r.goldSpent),
  };
}

/** Idle-turn rate per Companion: turns with no skill used over turns taken. */
export function idleRates(results: RunResult[]): Record<string, number> {
  const turns: Record<string, number> = {};
  const idle: Record<string, number> = {};
  for (const r of results)
    for (const id of Object.keys(r.turns)) {
      turns[id] = (turns[id] ?? 0) + r.turns[id]!;
      idle[id] = (idle[id] ?? 0) + (r.idleTurns[id] ?? 0);
    }
  return Object.fromEntries(
    Object.keys(turns).map((id) => [id, idle[id]! / turns[id]!]),
  );
}

/**
 * Dominant-combination detector. Feed it a win rate per named combination (a loadout, a Boon,
 * later a Gear or Relic); it returns the names whose rate beats the median of the others by
 * more than `margin`. Ticket authors add a new axis by building one more record.
 */
export function dominantEntries(
  rates: Record<string, number>,
  margin = 0.25,
): string[] {
  const names = Object.keys(rates);
  return names.filter((name) => {
    const rest = names
      .filter((n) => n !== name)
      .map((n) => rates[n]!)
      .sort((a, b) => a - b);
    if (!rest.length) return false;
    const median = rest[Math.floor(rest.length / 2)]!;
    return rates[name]! - median > margin;
  });
}

/** Gap between the best and the worst rate of a record: the buy-strategy check of the M3 exploit tests. */
export function spread(rates: Record<string, number>): number {
  const values = Object.values(rates);
  return values.length ? Math.max(...values) - Math.min(...values) : 0;
}
