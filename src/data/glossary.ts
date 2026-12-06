import { BASE_CRIT_MULTI, ES_RECHARGE_DELAY, REPLENISH_SHARE, REPLENISH_WINDOW } from './constants';

/** What refills the worn flasks (kills do not; docs/ATTRITION.md): the flask's hover, its card and the first-time notes. */
export const FLASK_REFILL = 'Refilled by a Respite, a fallen boss or the Quartermaster.';

/**
 * Plain words for what a newcomer meets on the Character tab, the HUD and the cards (docs/NEWPLAYER.md N13): one line each,
 * saying what a thing is for, in our own words. Shown on hover or tap.
 */
export const GLOSSARY = {
  life: 'When it runs out, your character dies and the run is over.',
  es: `Energy shield: a second pool over life. Hits take it first, and it starts to refill ${ES_RECHARGE_DELAY} seconds after the last one.`,
  mana: 'Paid to use skills. It refills slowly by itself, and a mana flask refills some of it.',
  str: 'Strength: needed for heavy gear and gems. Each point adds life and melee physical damage.',
  dex: 'Dexterity: needed for nimble gear and gems. Each point adds accuracy and evasion.',
  int: 'Intelligence: needed for gear and gems of the mind. Each point adds mana and energy shield.',
  resist:
    'Takes this share off damage of its element. It cannot go past the maximum, 75% to begin with.',
  chaos: 'Takes this share off chaos damage (poison and rot). It cannot go past the maximum.',
  armour: 'Takes a share off physical hits: much off small hits, less off big ones.',
  evasion: "A chance for an enemy's attack to miss you.",
  block:
    'A chance to take no damage from a hit. A shield gives it, as do two weapons held at once.',
  stun: 'A stun stops a fighter for a moment. Big hits stun.',
  regen: 'Refills by itself every second.',
  leech: 'Part of the damage you deal comes back to you as mana or energy shield.',
  replenish: `Life won back in a fight (not flasks or regeneration): at most ${REPLENISH_SHARE}% of life lost in the last ${REPLENISH_WINDOW} seconds, more with gear or passives.`,
  onHit: 'Every hit that lands gives you a little mana, or life it can replenish.',
  onKill: 'Every kill gives back a little mana, or life it can replenish.',
  onBlock: 'Every hit your character blocks gives back a little mana, or life it can replenish.',
  flask:
    'Flasks are drunk by themselves (the Strategy tab says when). A Respite, a fallen boss, or gear that says so refills them.',
  descent:
    'A way down below a cleared map: small, deadly floors, each paying a prize. Life, mana and flasks carry from floor to floor.',
  knucklebone:
    'Waits at the end of a map that shows his mark. He adds to, re-rolls or gambles a piece you wear, paid with what that map dropped.',
  sister:
    'Waits at the end of a map that shows her mark. She sells any gem your level opens, for Bone Dust, up to three.',
  relic: 'Kept for the rest of the run. It changes how the game plays, not just a number.',
  heirloom:
    'A piece worn by a character who won, kept for good. A new run can take one, as it was but for its gems.',
  taken: 'Changes how much damage reaches you, after your other defences.',
  damage: 'How hard your character hits.',
  speed: 'How often your character attacks or casts.',
  crit: `A critical strike deals more damage: ${BASE_CRIT_MULTI}% of a normal hit to begin with.`,
  accuracy: "Lowers an enemy's chance to evade your attacks.",
  charges:
    'Short-lived stacks won in the fight (Grit, Fervour, Insight). Each kind gives its bonus once for every charge held.',
  penetration: "Your hits treat the enemy's resistance as this much lower.",
  area: 'How far an area skill reaches, how fast and far projectiles go, how long effects last.',
  ailments:
    'Ignite burns, chill slows, freeze stops, shock makes the target take more damage; poison and bleeding hurt over time.',
  dot: 'Damage over time: dealt little by little, not in one hit.',
  hexes: 'Curses your character puts on enemies.',
  upgrade:
    'In its best slot it raises DPS × effective HP by over 0.5%. A flask with a drink fills an empty or dry slot, or beats a worn one.',
  mire: 'A curse some monsters put on you: you walk much slower for a few seconds. What wards off curses wards it off.',
  minions: 'What your summoned allies, totems and lasting effects do.',
  move: 'How fast your character walks.',
  mult: 'A value of ×1.10 indicates a 10% increase to the value provided by your gear.',
  dps: "Damage per second: the game's estimate of what your character deals in a fight.",
  hit: 'The physical damage of each hit, before your modifiers.',
  aps: 'Attacks per second with this weapon, before your modifiers.',
  ilvl: 'Item level: the level of the map it came from. Higher ones can roll stronger modifiers.',
  ehp: 'Effective HP: how much damage your character can take, its defences counted.',
} as const;

export type Term = keyof typeof GLOSSARY;

/** Which line explains a stat of the character's totals, by the start of its stat id (the first that matches). */
const BY_STAT: [RegExp, Term][] = [
  [/^life$/, 'life'],
  [/^es$/, 'es'],
  [/^mana$/, 'mana'],
  [/^(armour|physReduction|globalDefences|shieldDefences)/, 'armour'],
  [/^evasion/, 'evasion'],
  [/^block/, 'block'],
  [/^(stun|avoid)/, 'stun'],
  [
    /^(replenish|leech\.life|leechRate|lifeOnHit|lifeOnKill|lifeOnBlock|recover(Pct)?\.\w+\.life$)/,
    'replenish',
  ],
  [/^(lifeRegen|manaRegen|esRecharge|recover|lifeOn|manaOn)/, 'regen'],
  [/^leech/, 'leech'],
  [/^flask/, 'flask'],
  [/^(resist|maxResist)/, 'resist'],
  [/^(damageTaken|hitTaken)/, 'taken'],
  [/^(damage|minDamage|maxDamage|pen)/, 'damage'],
  [/^(attackSpeed|castSpeed|actionSpeed|cooldownRecovery)/, 'speed'],
  [/^crit/, 'crit'],
  [/^accuracy/, 'accuracy'],
  [/^(aoe|projectile|skillDuration|chain|pierce|fork|buffDuration)/, 'area'],
  [/^moveSpeed/, 'move'],
];

/** The line for a stat of the character's totals (a Character tab row), by its stat id. */
export function glossFor(stat: string): string | undefined {
  const hit = BY_STAT.find(([re]) => re.test(stat));
  return hit ? GLOSSARY[hit[1]] : undefined;
}

/** What a gem's tags mean, for the ones a newcomer has to know (by the tag as the card shows it, lower case). */
export const TAG_GLOSSARY: Record<string, string> = {
  attack: "Swung or shot with your weapon: the weapon's damage and speed count.",
  spell: 'Cast, not swung: it has its own damage, and cast speed counts.',
  melee: 'Hits enemies within reach of your weapon.',
  projectile: 'Flies from your character to where it hits.',
  area: 'Hits everything in an area; area of effect makes it wider.',
  duration: 'Lasts a while; skill effect duration makes it last longer.',
  minion: 'Summons allies that fight beside your character.',
  totem: 'Puts down a totem that stands and uses the skill on its own.',
  trap: 'Thrown on the ground, it goes off when an enemy comes near.',
  mine: 'Laid on the ground; the mines go off together once enough enemies are near.',
  aura: 'Always on while it holds back part of your mana.',
  curse: 'Weakens the enemies it is put on.',
  warcry: 'A shout with an effect on enemies or your character, on a cooldown.',
  chaining: 'Jumps from the enemy it hits to others nearby.',
  dot: 'Deals its damage over time, not in one hit.',
};
