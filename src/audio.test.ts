import { describe, expect, it } from "vitest";
import {
  DEFAULT_AUDIO,
  armAudio,
  TONES,
  loadAudio,
  parseAudio,
  playSound,
  runSound,
  soundFor,
  type SoundId,
} from "./audio";
import { createRun, initialProgress, type CombatEvent, type Run } from "./game";

const hit = (extra: Partial<CombatEvent> = {}): CombatEvent =>
  ({
    type: "hit",
    targetId: "x",
    damage: 3,
    absorbed: 0,
    ...extra,
  }) as CombatEvent;

describe("soundFor", () => {
  it("maps each combat event to its sound", () => {
    expect(soundFor(hit(), false)).toBe("hit");
    expect(soundFor(hit({ crit: true }), false)).toBe("crit");
    expect(soundFor(hit({ damage: 0, absorbed: 4 }), false)).toBe("block");
    expect(soundFor(hit(), true)).toBe("defeat");
    expect(soundFor({ type: "heal", targetId: "x", amount: 2 }, false)).toBe(
      "heal",
    );
    expect(
      soundFor({ type: "avoid", targetId: "x", kind: "miss" }, false),
    ).toBe("miss");
    expect(
      soundFor({ type: "avoid", targetId: "x", kind: "evade" }, false),
    ).toBe("evade");
    expect(
      soundFor({ type: "ready", targetId: "x", name: "Pounce" }, false),
    ).toBe("ready");
    expect(soundFor({ type: "act", targetId: "x" }, false)).toBeNull();
  });

  it("has a tone recipe for every sound it can return", () => {
    const ids: SoundId[] = [
      "round",
      "roomWon",
      "runWon",
      "runLost",
      "buy",
      "equip",
      "click",
      "hit",
      "crit",
      "block",
      "heal",
      "miss",
      "evade",
      "defeat",
      "ready",
    ];
    for (const id of ids) expect(TONES[id].length).toBeGreaterThan(0);
  });
});

describe("audio settings", () => {
  it("defaults to effects at 50%, music off, not muted", () => {
    expect(DEFAULT_AUDIO).toEqual({ effects: 0.5, music: 0, muted: false });
    expect(parseAudio(null)).toEqual(DEFAULT_AUDIO);
    expect(loadAudio()).toEqual(DEFAULT_AUDIO);
  });

  it("keeps valid values and replaces bad ones with defaults", () => {
    expect(parseAudio({ effects: 0.2, music: 1, muted: true })).toEqual({
      effects: 0.2,
      music: 1,
      muted: true,
    });
    expect(parseAudio({ effects: 9, music: "loud", muted: "yes" })).toEqual(
      DEFAULT_AUDIO,
    );
  });
});

describe("playSound", () => {
  it("does nothing, without errors, when no gesture opened the audio context", () => {
    expect(() => playSound("hit")).not.toThrow();
  });
});

describe("runSound", () => {
  const base = createRun(initialProgress(), ["miso", "luna", "pip"], 1);
  const at = (patch: Partial<Run>): Run => ({ ...base, ...patch });

  it("marks a Room won, the end of a Run and a new round", () => {
    const fight = at({ status: "combat", room: 0, round: 1 });
    expect(runSound(fight, at({ status: "boon" }))).toBe("roomWon");
    expect(runSound(fight, at({ status: "victory" }))).toBe("runWon");
    expect(runSound(fight, at({ status: "defeat" }))).toBe("runLost");
    expect(runSound(fight, at({ status: "combat", room: 0, round: 2 }))).toBe(
      "round",
    );
    expect(runSound(fight, at({ status: "combat", room: 0, round: 1 }))).toBe(
      null,
    );
  });

  it("marks a Vendor purchase but not leaving the Vendor", () => {
    const shop = at({ status: "vendor", gold: 50 });
    expect(runSound(shop, at({ status: "vendor", gold: 20 }))).toBe("buy");
    expect(runSound(shop, at({ status: "vendor", gold: 50 }))).toBeNull();
  });
});

describe("armAudio", () => {
  it("listens for the first click or key press as soon as it is called, before any sound plays", () => {
    const heard: string[] = [];
    const real = globalThis.window;
    globalThis.window = {
      addEventListener: (type: string) => heard.push(type),
    } as unknown as Window & typeof globalThis;
    try {
      armAudio();
    } finally {
      globalThis.window = real;
    }
    expect(heard).toEqual(
      expect.arrayContaining(["pointerdown", "keydown", "click"]),
    );
  });
});

describe("runSound at a Vendor", () => {
  it("stays silent for a reroll, which also spends gold", () => {
    const base = createRun(initialProgress(), ["miso", "luna", "pip"], 1);
    const shop = (rerolls: number) => ({ items: [], rerolls });
    const before: Run = { ...base, status: "vendor", gold: 50, shop: shop(0) };
    const after: Run = { ...before, gold: 40, shop: shop(1) };
    expect(runSound(before, after)).toBeNull();
  });
});
