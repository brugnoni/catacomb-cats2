import { useEffect, useRef } from "react";
import { playSound, soundFor } from "./audio";
import type { Run } from "./game";
import type { useEnemyPhase } from "./useEnemyPhase";

/** Plays the sound of each combat event once, when it first becomes visible, in step with its flash. */
export function useCombatSounds(
  run: Run,
  { eventView }: ReturnType<typeof useEnemyPhase>,
) {
  const played = useRef(new Set<string>());
  useEffect(() => {
    const units = [...run.party, ...run.enemies];
    run.events.forEach((event, index) => {
      const key = `${run.eventId}:${index}`;
      const view = eventView(index);
      if (view.hidden || played.current.has(key)) return;
      played.current.add(key);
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
