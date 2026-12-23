import type { Translate } from "./i18n";

/**
 * The rules engine writes its log lines and refusal reasons in English. Each rule
 * matches one message shape and names the English template whose Spanish version
 * lives in the dictionary; captured groups fill {1}, {2}... and are translated
 * themselves when they are names (enemies, skills, items, labels).
 */
export const RULES: [RegExp, string][] = [
  [/^The descent begins\.$/, "The descent begins."],
  [
    /^Room rewards: \+(\d+) Fishbones\. Spoils are banked when the boss is defeated\.$/,
    "Room rewards: +{1} Fishbones. Spoils are banked when the boss is defeated.",
  ],
  [/^Room gold: \+(\d+)\.$/, "Room gold: +{1}."],
  [/^Relic chosen: (.+)\.$/, "Relic chosen: {1}."],
  [/^Boon chosen: (.+)\.$/, "Boon chosen: {1}."],
  [/^You take the Elite node\.$/, "You take the Elite node."],
  [/^You stop at a Treasure\.$/, "You stop at a Treasure."],
  [/^You stop at a Campfire\.$/, "You stop at a Campfire."],
  [/^You stop at an Event\.$/, "You stop at an Event."],
  [/^You stop at a Vendor\.$/, "You stop at a Vendor."],
  [/^You buy (.+)\.$/, "You buy {1}."],
  [/^The Vendor lays out new stock\.$/, "The Vendor lays out new stock."],
  [
    /^Something stirs\. An extra fight begins\.$/,
    "Something stirs. An extra fight begins.",
  ],
  [
    /^The extra fight is won\. The Room's own fight begins\.$/,
    "The extra fight is won. The Room's own fight begins.",
  ],
  [/^You study by the fire\.$/, "You study by the fire."],
  [/^Nothing new to study\.$/, "Nothing new to study."],
  [
    /^(.+) rises at 50% HP \((\d+)\/(\d+)\)\.$/,
    "{1} rises at 50% HP ({2}/{3}).",
  ],
  [
    /^(.+) rests and recovers (\d+) HP \((\d+)\/(\d+)\)\.$/,
    "{1} rests and recovers {2} HP ({3}/{4}).",
  ],
  [
    /^(.+) overheats: -(\d+) HP \((\d+)\/(\d+) HP\)\.$/,
    "{1} overheats: -{2} HP ({3}/{4} HP).",
  ],
  [/^Gear found: (.+)\.$/, "Gear found: {1}."],
  [/^(.+) wears (.+)\.$/, "{1} wears {2}."],
  [/^(.+) takes off (.+)\.$/, "{1} takes off {2}."],
  [
    /^(.+) fully recovers after expedition victory \((\d+)\/(\d+) HP\)\.$/,
    "{1} fully recovers after expedition victory ({2}/{3} HP).",
  ],
  [
    /^(.+) resurrects at 25% HP \((\d+)\/(\d+)\); no additional room recovery\.$/,
    "{1} resurrects at 25% HP ({2}/{3}); no additional room recovery.",
  ],
  [
    /^(.+) recovers (\d+) HP \((\d+)\/(\d+)\)\.$/,
    "{1} recovers {2} HP ({3}/{4}).",
  ],
  [/^The Hollow King is defeated!$/, "The Hollow King is defeated!"],
  [/^Dr\. Soggybottom is defeated!$/, "Dr. Soggybottom is defeated!"],
  [
    /^Room cleared\. Choose your next descent\.$/,
    "Room cleared. Choose your next descent.",
  ],
  [
    /^Your expedition has fallen\. Banked treasures remain\.$/,
    "Your expedition has fallen. Banked treasures remain.",
  ],
  [/^(.+)'s Guard fades\.$/, "{1}'s Guard fades."],
  [/^(.+) is no longer cursed\.$/, "{1} is no longer cursed."],
  [
    /^(.+) poisons (.+): (\d+) damage at the start of each of its next (\d+) turns\.$/,
    "{1} poisons {2}: {3} damage at the start of each of its next {4} turns.",
  ],
  [
    /^(.+) suffers poison: (\d+) damage \((\d+)\/(\d+) HP\)\.$/,
    "{1} suffers poison: {2} damage ({3}/{4} HP).",
  ],
  [/^(.+) lifts the curse on (.+)\.$/, "{1} lifts the curse on {2}."],
  [
    /^(.+) is warded: recovers (\d+) HP and returns (\d+) damage for (\d+) turns\.$/,
    "{1} is warded: recovers {2} HP and returns {3} damage for {4} turns.",
  ],
  [
    /^(.+) recovers (\d+) HP from the Bramble ward \((\d+)\/(\d+) HP\)\.$/,
    "{1} recovers {2} HP from the Bramble ward ({3}/{4} HP).",
  ],
  [
    /^The Bramble ward lifts the curse on (.+)\.$/,
    "The Bramble ward lifts the curse on {1}.",
  ],
  [/^(.+) raises (.+) \((\d+)\/(\d+)\)\.$/, "{1} raises {2} ({3}/{4})."],
  [/^(.+) has no one left to help\.$/, "{1} has no one left to help."],
  [
    /^(.+)'s taunt ends at the start of their turn\.$/,
    "{1}'s taunt ends at the start of their turn.",
  ],
  [
    /^(.+) restores a (\d+) shield for (\d+) turns\.$/,
    "{1} restores a {2} shield for {3} turns.",
  ],
  [
    /^(.+) gains a (\d+) shield for (\d+) turns\.$/,
    "{1} gains a {2} shield for {3} turns.",
  ],
  [
    /^(.+) renews Inspired \+(\d+) for (\d+) turns\.$/,
    "{1} renews Inspired +{2} for {3} turns.",
  ],
  [
    /^(.+) gains Inspired \+(\d+) for (\d+) turns\.$/,
    "{1} gains Inspired +{2} for {3} turns.",
  ],
  [
    /^(.+) hits (.+): (\d+) damage \((\d+) attack power, (\d+) armor, (\d+) Guard blocked; (\d+)\/(\d+) HP\)\.$/,
    "{1} hits {2}: {3} damage ({4} attack power, {5} armor, {6} Guard blocked; {7}/{8} HP).",
  ],
  [
    /^(.+) reflects (\d+) damage to (.+) \((\d+)\/(\d+) HP\)\.$/,
    "{1} reflects {2} damage to {3} ({4}/{5} HP).",
  ],
  [
    /^(.+) heals (.+): \+(\d+) HP \((\d+) healing power; (\d+)\/(\d+) HP\)\.$/,
    "{1} heals {2}: +{3} HP ({4} healing power; {5}/{6} HP).",
  ],
  [
    /^(.+) heals (.+): \+(\d+) HP \((\d+)\/(\d+)\)\.$/,
    "{1} heals {2}: +{3} HP ({4}/{5}).",
  ],
  [
    /^(.+) raises Mirror spores: reflect (\d+) damage for 2 turns \(does not stack\)\.$/,
    "{1} raises Mirror spores: reflect {2} damage for 2 turns (does not stack).",
  ],
  [/^(.+) calls a (.+)\.$/, "{1} calls for help: {2}."],
  [/^(.+) begins its second phase!$/, "{1} begins its second phase!"],
  [
    /^(.+) gathers its strength: a blow to the whole team comes next round.$/,
    "{1} gathers its strength: a blow to the whole team comes next round.",
  ],
  [/^(.+) shatters (.+)'s Guard\.$/, "{1} shatters {2}'s Guard."],
  [
    /^(.+) reassembles (.+) \((\d+)\/(\d+)\)\.$/,
    "{1} reassembles {2} ({3}/{4}).",
  ],
  [
    /^(.+) winds up a heavy blow at (.+)\.$/,
    "{1} winds up a heavy blow at {2}.",
  ],
  [
    /^(.+) curses (.+): -(\d+) to all skill output for 2 turns \(active -(\d+)\)\.$/,
    "{1} curses {2}: -{3} to all skill output for 2 turns (active -{4}).",
  ],
  [
    /^(.+) revives (.+) at (\d+)% HP \((\d+)\/(\d+)\)\. They act next round\.$/,
    "{1} revives {2} at {3}% HP ({4}/{5}). They act next round.",
  ],
  [
    /^(.+) has a snack: \+(\d+) HP \((\d+)\/(\d+) HP\)\.$/,
    "{1} has a snack: +{2} HP ({3}/{4} HP).",
  ],
  [
    /^(.+) braces: attackers take (d+) damage back until their next turn.$/,
    "{1} braces: attackers take {2} damage back until their next turn.",
  ],
  [
    /^(.+) taunts: enemies attack this cat until its next turn\.$/,
    "{1} taunts: enemies attack this cat until its next turn.",
  ],
  [
    /^(.+) opens the Moonwell: (.+) gets \+(\d+) energy this turn\.$/,
    "{1} opens the Moonwell: {2} gets +{3} energy this turn.",
  ],
  [
    /^(.+) opens the Moonwell: (.+) gets \+(\d+) energy next turn\.$/,
    "{1} opens the Moonwell: {2} gets +{3} energy next turn.",
  ],
  [
    /^(.+) conjures a Mirage: (.+)'s attack will land on (.+)\.$/,
    "{1} conjures a Mirage: {2}'s attack will land on {3}.",
  ],
  [
    /^(.+) marks (.+): \+(\d+) damage per hit until the round ends\.$/,
    "{1} marks {2}: +{3} damage per hit until the round ends.",
  ],
  [/^(.+)'s attack finds no one\.$/, "{1}'s attack finds no one."],
  [/^Entering room (\d+)\.$/, "Entering room {1}."],
  [
    /^(.+) passes: no usable skills left this turn\.$/,
    "{1} passes: no usable skills left this turn.",
  ],
  [
    /^(.+) automatically passes: no energy remains\.$/,
    "{1} automatically passes: no energy remains.",
  ],
  [
    /^(.+) has no usable skills left and passes\.$/,
    "{1} has no usable skills left and passes.",
  ],
  [
    /^(.+) scores a critical hit on (.+)!$/,
    "{1} scores a critical hit on {2}!",
  ],
  [
    /^(.+) lands a critical heal on (.+)!$/,
    "{1} lands a critical heal on {2}!",
  ],
  [/^(.+) misses (.+)!$/, "{1} misses {2}!"],
  [/^(.+) evades (.+)'s attack!$/, "{1} evades {2}'s attack!"],
  [/^(.+) drains (\d+) HP from (.+)\.$/, "{1} drains {2} HP from {3}."],
  [/^(.+) uses (.+)\.$/, "{1} uses {2}."],
  // Refusal reasons shown on skill buttons.
  [/^Not your turn$/, "Not your turn"],
  [/^Not enough energy$/, "Not enough energy"],
  [/^Turn limit reached$/, "Turn limit reached"],
  [
    /^Mirage needs a second living enemy$/,
    "Mirage needs a second living enemy",
  ],
  [
    /^Mirage needs a single announced attack$/,
    "Mirage needs a single announced attack",
  ],
  [/^Already marked this round$/, "Already marked this round"],
  [/^Already used this room$/, "Already used this room"],
  [/^No living caster$/, "No living caster"],
  [
    /^This skill targets the caster or whole group$/,
    "This skill targets the caster or whole group",
  ],
  [
    /^All living allies are already at full HP$/,
    "All living allies are already at full HP",
  ],
  [/^Choose a fallen ally to revive$/, "Choose a fallen ally to revive"],
  [/^Choose a living (enemy|ally)$/, "Choose a living {1}"],
  [/^Already at full HP$/, "Already at full HP"],
  [/^Guard is already at full duration$/, "Guard is already at full duration"],
  [
    /^Inspired is already at full duration$/,
    "Inspired is already at full duration",
  ],
  [/^Cooldown: ready in (\d+) turn$/, "Cooldown: ready in {1} turn"],
  [/^Cooldown: ready in (\d+) turns$/, "Cooldown: ready in {1} turns"],
];
function name(t: Translate, text: string): string {
  return t(text);
}
/** The English template for a message, or undefined if no rule covers it. */
export function engineTemplate(text: string): string | undefined {
  for (const [pattern, template] of RULES)
    if (pattern.test(text)) return template;
  return undefined;
}
export function translateEngine(t: Translate, text: string): string {
  for (const [pattern, template] of RULES) {
    const match = pattern.exec(text);
    if (!match) continue;
    const params: Record<string, string> = {};
    match.slice(1).forEach((group, index) => {
      params[String(index + 1)] = name(t, group);
    });
    return t(template, params);
  }
  return text;
}
