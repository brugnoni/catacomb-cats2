import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEFAULT_AUDIO, onAudioChange, setAudio } from "./audio";
import { TRACKS, pickTrack, playMusic, type Track } from "./music";

const track: Track = {
  file: "a.ogg",
  title: "A",
  author: "B",
  source: "https://example.com",
  license: "CC0",
};
const some = { camp: [track], run: [], boss: [] };

describe("music", () => {
  it("picks the first track of a context, or none", () => {
    expect(pickTrack(some, "camp")).toBe(track);
    expect(pickTrack(some, "run")).toBeUndefined();
    expect(pickTrack(TRACKS, "boss")).toBeUndefined();
  });

  it("does nothing, without errors, when there is no player or no track", () => {
    expect(() => playMusic("camp", DEFAULT_AUDIO)).not.toThrow();
    expect(() =>
      playMusic("camp", { ...DEFAULT_AUDIO, music: 1 }, some),
    ).not.toThrow();
  });

  it("lists only CC0 tracks whose file exists and whose license is recorded", () => {
    for (const t of Object.values(TRACKS).flat()) {
      expect(t.license).toBe("CC0");
      expect(t.source).toMatch(/^https:\/\//);
      expect(existsSync(`public/music/${t.file}`)).toBe(true);
    }
  });

  it("tells listeners when the audio settings change, until they stop", () => {
    const seen: number[] = [];
    const stop = onAudioChange((s) => seen.push(s.music));
    setAudio({ ...DEFAULT_AUDIO, music: 0.4 });
    stop();
    setAudio({ ...DEFAULT_AUDIO, music: 0.9 });
    expect(seen).toEqual([0.4]);
  });
});
