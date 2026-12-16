import type { CombatEvent } from "./game";

/** Every sound the game can make; each is synthesized, never loaded from a file. */
export type SoundId =
  "hit" | "crit" | "block" | "heal" | "miss" | "evade" | "defeat" | "ready";

/**
 * Which sound an event makes, or null for silence. `defeated` says the event's
 * target ended the action at 0 HP, so its last hit plays the defeat sound.
 */
export function soundFor(
  event: CombatEvent,
  defeated: boolean,
): SoundId | null {
  switch (event.type) {
    case "hit":
      if (defeated) return "defeat";
      if (event.crit) return "crit";
      return event.absorbed > 0 && event.damage === 0 ? "block" : "hit";
    case "heal":
      return "heal";
    case "avoid":
      return event.kind === "miss" ? "miss" : "evade";
    case "ready":
      return "ready";
    case "act":
      return null;
  }
}

export interface AudioSettings {
  /** 0-1. */
  effects: number;
  /** 0-1; music is off by default. */
  music: number;
  muted: boolean;
}

export const AUDIO_KEY = "catacomb-cats2.audio";
export const DEFAULT_AUDIO: AudioSettings = {
  effects: 0.5,
  music: 0,
  muted: false,
};

const level = (x: unknown, fallback: number) =>
  typeof x === "number" && x >= 0 && x <= 1 ? x : fallback;

/** Settings, not progress: kept next to the language so a progress reset leaves them alone. */
export function parseAudio(raw: unknown): AudioSettings {
  const o = typeof raw === "object" && raw !== null ? raw : {};
  const r = o as Record<string, unknown>;
  return {
    effects: level(r.effects, DEFAULT_AUDIO.effects),
    music: level(r.music, DEFAULT_AUDIO.music),
    muted: r.muted === true,
  };
}

export function loadAudio(): AudioSettings {
  try {
    return parseAudio(JSON.parse(localStorage.getItem(AUDIO_KEY) ?? "null"));
  } catch {
    return DEFAULT_AUDIO;
  }
}

export function saveAudio(settings: AudioSettings) {
  try {
    localStorage.setItem(AUDIO_KEY, JSON.stringify(settings));
  } catch {
    /* The choice still works for this visit. */
  }
}

interface Tone {
  wave: OscillatorType;
  from: number;
  to: number;
  /** Seconds. */
  length: number;
  gain: number;
  /** Seconds before the tone starts. */
  at?: number;
}

/** Each sound is a few short tones; frequencies in Hz. */
export const TONES: Record<SoundId, Tone[]> = {
  hit: [{ wave: "square", from: 220, to: 110, length: 0.12, gain: 0.5 }],
  crit: [
    { wave: "square", from: 330, to: 140, length: 0.14, gain: 0.5 },
    {
      wave: "triangle",
      from: 880,
      to: 1320,
      length: 0.16,
      gain: 0.4,
      at: 0.05,
    },
  ],
  block: [{ wave: "triangle", from: 520, to: 400, length: 0.1, gain: 0.45 }],
  heal: [
    { wave: "sine", from: 520, to: 520, length: 0.12, gain: 0.5 },
    { wave: "sine", from: 780, to: 780, length: 0.16, gain: 0.5, at: 0.1 },
  ],
  miss: [{ wave: "sine", from: 600, to: 300, length: 0.12, gain: 0.25 }],
  evade: [{ wave: "sine", from: 300, to: 700, length: 0.12, gain: 0.25 }],
  defeat: [{ wave: "sawtooth", from: 260, to: 50, length: 0.32, gain: 0.5 }],
  ready: [{ wave: "triangle", from: 660, to: 990, length: 0.1, gain: 0.3 }],
};

let context: AudioContext | null = null;
let settings: AudioSettings | null = null;
let armed = false;

/** Browsers refuse sound before a click: the first gesture creates the context. */
function arm() {
  if (armed || typeof window === "undefined") return;
  armed = true;
  const open = () => {
    if (typeof AudioContext === "undefined" || navigator.webdriver) return;
    context ??= new AudioContext();
    void context.resume();
  };
  window.addEventListener("pointerdown", open, { once: true });
  window.addEventListener("keydown", open, { once: true });
}

const listeners = new Set<(next: AudioSettings) => void>();

/** The settings in force: what was last applied, or the saved ones. */
export function getAudio(): AudioSettings {
  return (settings ??= loadAudio());
}

/** Calls `fn` whenever new settings are applied; returns how to stop. */
export function onAudioChange(fn: (next: AudioSettings) => void) {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Applies new settings to what plays from now on. */
export function setAudio(next: AudioSettings) {
  settings = next;
  listeners.forEach((fn) => fn(next));
}

/** Plays a sound after `delay` seconds; does nothing before the first click, when muted, or under test. */
export function playSound(id: SoundId, delay = 0) {
  arm();
  settings ??= loadAudio();
  if (!context || settings.muted || settings.effects <= 0) return;
  const ctx = context;
  const volume = settings.effects;
  for (const tone of TONES[id]) {
    const start = ctx.currentTime + delay + (tone.at ?? 0);
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = tone.wave;
    osc.frequency.setValueAtTime(tone.from, start);
    osc.frequency.exponentialRampToValueAtTime(tone.to, start + tone.length);
    amp.gain.setValueAtTime(tone.gain * volume * 0.4, start);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + tone.length);
    osc.connect(amp).connect(ctx.destination);
    osc.start(start);
    osc.stop(start + tone.length);
  }
}
