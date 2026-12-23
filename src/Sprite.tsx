import { createContext, useContext, type CSSProperties } from "react";
/** The Skin each Companion wears (see `Progress.skins`); the App provides it so every Sprite reads it. */
export const SkinsContext = createContext<Record<string, number>>({});
const indices: Record<string, number> = {
  miso: 0,
  luna: 1,
  pip: 2,
  clover: 3,
  ember: 4,
  "Crypt rat": 5,
  "Moss slime": 6,
  "Bone sentry": 7,
  "Cave bat": 8,
  "Spore imp": 6,
  "The Hollow King": 9,
  "Royal wisp": 8,
  "Bone squire": 7,
  "Grave charger": 7,
  "Bone caller": 7,
};
/** Enemies of the Expeditions with their own one-row atlas, in atlas order. */
const ATLASES: Record<string, string[]> = {
  warrens: ["Moss slime", "Spore imp", "Cave bat", "Bone squire", "Royal wisp"],
  vault: [
    "Bone sentry",
    "Bone squire",
    "Cave bat",
    "Spore imp",
    "Royal wisp",
    "Bone captain",
  ],
  hall: [
    "Bone sentry",
    "Bone squire",
    "Cave bat",
    "Spore imp",
    "Royal wisp",
    "Dr. Soggybottom",
    "Rubber duck",
  ],
};
/** Enemies of the Vault and the Hall that wear the art of another one. */
const VAULT_ALIAS: Record<string, string> = {
  "Bone caller": "Bone squire",
  "Grave charger": "Bone sentry",
};
export function Sprite({
  id,
  name,
  className = "",
  expedition,
}: {
  /** Picks the enemy art of an Expedition that has its own. */
  expedition?: string;
  id: string;
  name?: string;
  className?: string;
}) {
  const atlas = expedition ? ATLASES[expedition] : undefined;
  const own = atlas
    ? atlas.indexOf(
        ((expedition === "vault" || expedition === "hall") &&
          VAULT_ALIAS[id]) ||
          id,
      )
    : -1;
  const i = own >= 0 ? own : (indices[id] ?? 0);
  const skin = useContext(SkinsContext)[id];
  return (
    <span
      role={name ? "img" : undefined}
      aria-label={name}
      aria-hidden={name ? undefined : true}
      className={`sprite ${skin ? `skin-${skin}` : ""} ${own >= 0 ? expedition : ""} ${className}`}
      style={
        {
          "--sprite-x": `${own >= 0 ? (i * 100) / (atlas!.length - 1) : (i % 5) * 25}%`,
          "--sprite-y": `${own >= 0 ? 0 : Math.floor(i / 5) * 100}%`,
        } as CSSProperties
      }
    />
  );
}
export default Sprite;
