import { describe, expect, it } from "vitest";
import {
  DEFAULT_AUDIO,
  TONES,
  loadAudio,
  parseAudio,
  playSound,
  soundFor,
  type SoundId,
} from "./audio";
import type { CombatEvent } from "./game";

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
