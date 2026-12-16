import type { CombatEvent, Run } from "./game";

/** Every sound the game can make; each is synthesized, never loaded from a file. */
export type SoundId =
  | "hit"
  | "crit"
  | "block"
  | "heal"
  | "miss"
  | "evade"
  | "defeat"
  | "ready"
  | "round"
  | "roomWon"
  | "runWon"
  | "runLost"
  | "buy"
  | "equip"
  | "click";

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

/** The sound a Run transition makes, or null: a round starting, a Room won, the Run ending, a Vendor purchase. */
export function runSound(prev: Run, next: Run): SoundId | null {
  if (next.status === "victory" && prev.status !== "victory") return "runWon";
  if (next.status === "defeat" && prev.status !== "defeat") return "runLost";
  if (
    prev.status === "combat" &&
    next.status !== "combat" &&
    next.status !== "victory" &&
    next.status !== "defeat"
  )
    return "roomWon";
  if (
    next.status === "combat" &&
    next.room === prev.room &&
    next.round > prev.round
  )
    return "round";
  if (
    prev.status === "vendor" &&
    next.gold < prev.gold &&
    (next.shop?.rerolls ?? 0) === (prev.shop?.rerolls ?? 0)
  )
    return "buy";
  return null;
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
  round: [{ wave: "triangle", from: 330, to: 330, length: 0.18, gain: 0.3 }],
  roomWon: [
    { wave: "triangle", from: 520, to: 520, length: 0.12, gain: 0.45 },
    {
      wave: "triangle",
      from: 660,
      to: 660,
      length: 0.12,
      gain: 0.45,
      at: 0.12,
    },
    { wave: "triangle", from: 780, to: 780, length: 0.2, gain: 0.45, at: 0.24 },
  ],
  runWon: [
    { wave: "square", from: 520, to: 520, length: 0.14, gain: 0.4 },
    { wave: "square", from: 660, to: 660, length: 0.14, gain: 0.4, at: 0.14 },
    { wave: "square", from: 780, to: 780, length: 0.14, gain: 0.4, at: 0.28 },
    { wave: "square", from: 1040, to: 1040, length: 0.4, gain: 0.4, at: 0.42 },
  ],
  runLost: [
    { wave: "sawtooth", from: 330, to: 300, length: 0.25, gain: 0.4 },
    { wave: "sawtooth", from: 262, to: 220, length: 0.25, gain: 0.4, at: 0.25 },
    { wave: "sawtooth", from: 196, to: 120, length: 0.5, gain: 0.4, at: 0.5 },
  ],
  buy: [
    { wave: "square", from: 880, to: 880, length: 0.06, gain: 0.3 },
    { wave: "square", from: 1320, to: 1320, length: 0.1, gain: 0.3, at: 0.06 },
  ],
  equip: [{ wave: "triangle", from: 300, to: 450, length: 0.1, gain: 0.4 }],
  click: [{ wave: "sine", from: 700, to: 600, length: 0.04, gain: 0.2 }],
};

let context: AudioContext | null = null;
let settings: AudioSettings | null = null;
let armed = false;

/** Browsers refuse sound before a click: the first gesture creates the context. */
export function armAudio() {
  if (armed || typeof window === "undefined") return;
  armed = true;
  const open = () => {
    if (typeof AudioContext === "undefined" || navigator.webdriver) return;
    context ??= new AudioContext();
    void context.resume();
  };
  window.addEventListener("pointerdown", open, { once: true });
  window.addEventListener("keydown", open, { once: true });
  // A soft click on any enabled button, played after the control's own sound.
  window.addEventListener("click", (event) => {
    const button = (event.target as Element | null)?.closest?.("button");
    if (button && !button.disabled) playSound("click");
  });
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
  armAudio();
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
