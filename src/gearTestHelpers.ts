import { equipGear, type Run } from "./game";

/** Puts `item` in the Run bag and on `catId`, leaving the Run's status as it was. */
export function wearing(run: Run, catId: string, item: string): Run {
  if (!item) return run;
  const open: Run = { ...run, status: "map", gear: [...run.gear, item] };
  const worn = equipGear(open, catId, item);
  if (worn === open) throw new Error(`${catId} cannot wear ${item}`);
  return { ...worn, status: run.status };
}
