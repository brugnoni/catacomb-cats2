import { useEffect } from "react";
import { getAudio, onAudioChange } from "./audio";
import { EXPEDITIONS } from "./expeditions";
import type { Run } from "./game";
import { playMusic, type MusicContext } from "./music";

/** Keeps the music for where the player is (camp, a Run, the boss room) in step with the audio settings. */
export function useMusic(run: Run | null) {
  const rooms = run
    ? EXPEDITIONS.find((e) => e.id === run.expedition)?.rooms.length
    : undefined;
  const context: MusicContext = !run
    ? "camp"
    : run.room === (rooms ?? Infinity) - 1
      ? "boss"
      : "run";
  useEffect(() => {
    const apply = () => playMusic(context, getAudio());
    apply();
    return onAudioChange(apply);
  }, [context]);
}
