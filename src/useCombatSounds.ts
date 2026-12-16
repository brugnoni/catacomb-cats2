import { useEffect } from "react";
import { playSound, soundFor } from "./audio";
import type { Run } from "./game";
import type { useEnemyPhase } from "./useEnemyPhase";

/** Events already sounded; kept outside the component so a remounted Battle does not replay them. */
const played = new Set<string>();

/** Plays the sound of each combat event once, when it first becomes visible, in step with its flash. */
export function useCombatSounds(
  run: Run,
  { eventView }: ReturnType<typeof useEnemyPhase>,
) {
  useEffect(() => {
    const units = [...run.party, ...run.enemies];
    run.events.forEach((event, index) => {
      const key = `${run.id}:${run.eventId}:${index}`;
      const view = eventView(index);
      if (view.hidden || played.has(key)) return;
      played.add(key);
      const lastHit = Math.max(
        ...run.events.map((e, i) =>
          e.type === "hit" && e.targetId === event.targetId ? i : -1,
        ),
      );
      const dead =
        units.find((u) => u.id === event.targetId)?.hp === 0 &&
        index === lastHit;
      const sound = soundFor(event, dead);
      if (sound) playSound(sound, view.offset * 0.35);
    });
  });
}
