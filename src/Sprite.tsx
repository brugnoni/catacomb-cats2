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
/** Enemies of Moss Warrens, in the order of their own one-row atlas. */
const WARRENS = [
  "Moss slime",
  "Spore imp",
  "Cave bat",
  "Bone squire",
  "Royal wisp",
];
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
  const warrens = expedition === "warrens" ? WARRENS.indexOf(id) : -1;
  const i = warrens >= 0 ? warrens : (indices[id] ?? 0);
  const skin = useContext(SkinsContext)[id];
  return (
    <span
      role={name ? "img" : undefined}
      aria-label={name}
      aria-hidden={name ? undefined : true}
      className={`sprite ${skin ? `skin-${skin}` : ""} ${warrens >= 0 ? "warrens" : ""} ${className}`}
      style={
        {
          "--sprite-x": `${(i % 5) * 25}%`,
          "--sprite-y": `${Math.floor(i / 5) * 100}%`,
        } as CSSProperties
      }
    />
  );
}
export default Sprite;
