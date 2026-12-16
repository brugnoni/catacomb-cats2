import { type AudioSettings } from "./audio";

export type MusicContext = "camp" | "run" | "boss";

export interface Track {
  /** File name inside `public/music`. */
  file: string;
  title: string;
  author: string;
  source: string;
  license: "CC0";
}

/** Tracks per context, the first one plays. Empty until the owner adds CC0 files (ticket #102). */
export const TRACKS: Record<MusicContext, readonly Track[]> = {
  camp: [],
  run: [],
  boss: [],
};

export function pickTrack(
  tracks: Record<MusicContext, readonly Track[]>,
  context: MusicContext,
): Track | undefined {
  return tracks[context][0];
}

let player: HTMLAudioElement | null = null;
let playing = "";

/** Plays the context's track on a loop at the music volume, or stops when there is none, music is off or muted. Silent under browser automation. */
export function playMusic(
  context: MusicContext,
  settings: AudioSettings,
  tracks = TRACKS,
) {
  if (typeof Audio === "undefined" || navigator.webdriver) return;
  const track = pickTrack(tracks, context);
  if (!track || settings.muted || settings.music <= 0) {
    player?.pause();
    playing = "";
    return;
  }
  if (playing !== track.file || !player) {
    player?.pause();
    player = new Audio(`${import.meta.env.BASE_URL}music/${track.file}`);
    player.loop = true;
    playing = track.file;
  }
  player.volume = settings.music;
  // The browser refuses sound before a click: try again on the first one.
  void player.play().catch(() => {
    window.addEventListener("pointerdown", () => void player?.play(), {
      once: true,
    });
  });
}
