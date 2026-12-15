import { expeditionById, type StopKind } from "../expeditions";
import { type Run } from "./model";

/** A node of the Run map: an Elite fight, or a stop followed by a normal fight. */
export type MapNode = { kind: "elite" } | { kind: "stop"; stop: StopKind };

/** What a finished Room's node was, as the Run record keeps it. */
export type RouteKind = "elite" | StopKind;

/** One step of the map: the player takes one of two nodes, then fights. */
export interface MapStep {
  nodes: [MapNode, MapNode];
}

export const routeKind = (node: MapNode): RouteKind =>
  node.kind === "elite" ? "elite" : node.stop;

/** Seeded mulberry32 step, as in state.ts; the map has a stream of its own. */
function step(seed: number): [next: number, value: number] {
  const next = (seed + 0x6d2b79f5) >>> 0;
  let t = next;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [next, ((t ^ (t >>> 14)) >>> 0) / 4294967296];
}

/**
 * The map of an Expedition for a loot seed: every step before the boss offers an
 * Elite and a stop (drawn by the Expedition's stop weights), in a seeded order.
 * The same seed always gives the same map, and the stop of a step differs from
 * the previous one whenever the table has another kind.
 */
export function generateMap(expedition: string, seed: number): MapStep[] {
  const { rooms, stops } = expeditionById(expedition);
  let rng = seed >>> 0;
  const roll = () => {
    const [next, value] = step(rng);
    rng = next;
    return value;
  };
  const steps: MapStep[] = [];
  let previous: StopKind | undefined;
  for (let i = 0; i < rooms.length - 1; i++) {
    const table = stops.some((s) => s.kind !== previous)
      ? stops.filter((s) => s.kind !== previous)
      : stops;
    const total = table.reduce((sum, s) => sum + s.weight, 0);
    let at = roll() * total;
    const stop = (table.find((s) => (at -= s.weight) < 0) ?? table[0]!).kind;
    previous = stop;
    const nodes: [MapNode, MapNode] = [
      { kind: "elite" },
      { kind: "stop", stop },
    ];
    steps.push({ nodes: roll() < 0.5 ? nodes : [nodes[1], nodes[0]] });
  }
  return steps;
}

/** The node of `run`'s current step at `index`, when the Run has a map and a choice is open. */
export const mapNode = (run: Run, index: number): MapNode | undefined =>
  run.map[run.room]?.nodes[index];
