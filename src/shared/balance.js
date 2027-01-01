// Every number of the game rules. Read by the browser and the server.
export const RULES_VERSION = 7 // 7: several maps; 6: traps; 2: the hub, several fights in one room; 3: doors, difficulty, saved runs; 4: classes, keys, levels; 5: one 100 for the whole fight
export const TICK = 1 / 15 // s per stage step
// setup = s a leader may think, wait = s others may join, doors = s from "go" until everybody is inside
// reconnect = s a lost connection keeps its place in a fight, reconnectHub = in the hub
// late = knockouts somebody who joined a running fight needs for the clear
// fight = players in one fight, bays = garage doors in the hub, hubStep = s per hub step
export const ROOM = { maxClients: 16, fight: 6, bays: 4, hubStep: 0.1, setup: 45, wait: 15, doors: 0.45, reconnect: 120, reconnectHub: 20, late: 10, holdMax: 150, maxAlive: 40 }

export const PLAYER = {
  hp: 200,
  walk: 4.4,
  sprint: 7.2,
  heavyMul: 0.86, // move speed while carrying a heavy / huge object
  hugeMul: 0.62,
  blockMul: 0.55,
  slack: 2.2, // m/s the server allows above the fastest legal speed
  radius: 0.38,
  safe: 3, // s of protection after coming back
  outTime: 4, // s on the floor before "return" is possible
  regenDelay: 9, // s without damage before slow healing starts
  regen: 2.2, // hp/s up to regenTo
  regenTo: 90,
  foodHeal: 75,
  foodBack: 40, // s until food returns
  blockCut: 0.18, // share of damage that gets through a block
  perfect: 0.24, // s before the strike a block counts as perfect
  power: { need: 100, perHit: 3.2, perKo: 10, radius: 4.4, dmg: 55, cooldown: 1.5 },
}

// Fists and body moves. reach in metres, time = seconds until the next one.
export const MOVES = {
  jab: { dmg: 10, reach: 2.15, time: 0.27, at: 0.09, force: 2.4, arc: 0.5 },
  upper: { dmg: 16, reach: 2.15, time: 0.46, at: 0.13, force: 4.6, arc: 0.5, up: 1.4 }, // ends every combo of four
  hard: { dmg: 25, reach: 2.45, time: 0.55, at: 0.12, force: 6.5, arc: 0.62, charge: 0.36 },
  kick: { dmg: 26, reach: 2.7, time: 0.8, at: 0.12, force: 8, arc: 0.7 }, // drop kick
  shoulder: { dmg: 22, reach: 2.2, time: 0.8, at: 0.06, force: 8.5, arc: 0.8, max: 3 },
  shove: { dmg: 3, reach: 2.0, time: 0.5, at: 0.08, force: 5, arc: 0.7 },
}
export const COMBO = { keep: 4.2, step: 0.006, max: 0.15 } // s between hits; bonus damage per hit
export const PART_MUL = { head: 1.2, body: 1, armL: 0.9, armR: 0.9, legL: 0.9, legR: 0.9 }
export const CRIT_EVERY = 11 // about one hit in this many is a critical hit
export const CRIT_MUL = 1.6
export const SIDE_MUL = 0.6
export const DOWN_MUL = 0.5 // damage against somebody on the floor

// How heavy each weapon class feels. time = swing time, at = when it connects.
export const CLASS = {
  light: { time: 0.34, at: 0.11, reach: 2.25, arc: 0.55, max: 1, force: 3, wear: 1, throwSpeed: 19, throwMul: 1.5, freeze: 45 },
  medium: { time: 0.52, at: 0.17, reach: 2.5, arc: 0.85, max: 2, force: 5.4, wear: 1, throwSpeed: 16, throwMul: 1.2, freeze: 65 },
  heavy: { time: 0.92, at: 0.34, reach: 2.75, arc: 1.15, max: 4, force: 9, wear: 1, throwSpeed: 12, throwMul: 1.15, freeze: 90 },
  huge: { time: 1.35, at: 0.55, reach: 3.1, arc: 1.4, max: 8, force: 12, wear: 1, throwSpeed: 8.5, throwMul: 1.1, freeze: 110 },
}
export const HARD_MUL = 1.45 // held-down swing
export const GRAB_REACH = 3
export const OWNED = { recharge: 60, bonus: 1.2 }

// Enemies. hp = total by how many the attacker has left: [from left, hp, segments].
export const ENEMY = {
  hpSteps: [[100, 70, 1], [96, 88, 2], [93, 260, 2], [84, 330, 2], [75, 390, 3], [65, 420, 3], [55, 435, 3], [45, 445, 3], [35, 455, 3], [25, 460, 3], [12, 460, 3]],
  perExtraPlayer: 0.55, // more health per extra attacker, applied to what is left
  speed: 3.1,
  walk: 1.35,
  flee: 4,
  tokens: [2, 3, 4], // attackers per player at the start, below 65 left, below 35 left
  angryMax: 7, // enemies angry at one player at a time
  downTime: 1.6,
  getup: 0.9,
  dazed: 1.6,
  calmAfter: 24,
  respawnEvery: 3.2,
  assist: 0.18, // share of the health a player must have taken off to get the knockout
}
// Enemy moves: wind = visible warning in seconds, range, damage, rest afterwards.
export const ATTACKS = {
  punch: { wind: 0.62, range: 1.75, dmg: 12, rest: 1.1 },
  hook: { wind: 0.78, range: 1.8, dmg: 17, rest: 1.3 },
  kick: { wind: 0.85, range: 2.1, dmg: 19, rest: 1.4 },
  tackle: { wind: 0.95, range: 4.4, dmg: 23, rest: 1.9, dash: 9.5 },
  headbutt: { wind: 0.8, range: 1.7, dmg: 16, rest: 1.4 },
  swing: { wind: 0.85, range: 2.3, dmg: 22, rest: 1.4 },
  throw: { wind: 0.95, range: 13, dmg: 18, rest: 1.5 },
}
export const KD_FORCE = 6.2 // a stagger becomes a knockdown from this force on (weak enemies)

export const CASH = { ko: 42, boss: 320, trick: 6, tooth: 1, smash: 2, firstUse: 15, set: 300, fullClear: 600, star: 250, noKo: 500 }
export const PRICES = { knuckles: 600, recharge: 150, swap: 50, blackhole: 900, nuke: 1500, freezeray: 7500, spikedclub: 12000, flamethrower: 18000 }
export const KNUCKLES_KOS = 50
export const POWERS = {
  nuke: { cooldown: 180, radius: 9, dmg: 120, finish: 5 },
  blackhole: { cooldown: 120, radius: 7.5, time: 3.2, dmg: 80, finish: 3 },
}
export const GIFT_AFTER = 15 * 60 // s of play until the free gift
// Difficulty: health and damage of the ragdolls, length of their warnings, Cash. Each one is unlocked by
// clearing the one before. Night Shift keeps its name: its ribbon is permanent.
export const LEVELS = [
  { name: 'Normal', hp: 1, dmg: 1, wind: 1, cash: 1 },
  { name: 'Night Shift', hp: 1.35, dmg: 1.3, wind: 0.86, cash: 1.5 },
  { name: 'Insane', hp: 1.55, dmg: 1.45, wind: 0.8, cash: 2 },
  { name: 'Nightmare', hp: 1.75, dmg: 1.6, wind: 0.75, cash: 2.75 },
]
export const lv = (n) => LEVELS[n] ?? LEVELS[0]
// Cash by the number of players in the fight, from one to six: the fewer, the more. Health is the same.
export const TEAM_CASH = [2, 1.6, 1.4, 1.2, 1.1, 1]
export const teamCash = (n) => TEAM_CASH[Math.max(1, Math.min(TEAM_CASH.length, Math.round(n) || 1)) - 1]
