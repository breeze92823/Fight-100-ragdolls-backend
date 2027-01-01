// Doors, combos and everything else about traps that is only data and the same on every map. Where doors
// and machines stand is in the maps. The rules are in traps.js.
export const DOOR = { hp: 100, rate: 5, more: 1 / 3, crowd: 5, hold: 8, barricade: 40, back: 60, wedge: 5 } // 20 s against one ragdoll, 12 s against three
export const DSTATE = ['open', 'closed', 'jam', 'gone']

export const FREEZER = { time: 12, run: 26, cooldown: 45, solid: 10, hurt: 4 }
// Seconds until a machine works again
export const COOLDOWN = { oven: 14, fryer: 9, rail: 10, cubicle: 6, panic: 25, amp: 40, winch: 50, fuse: 60, burst: 90, locker: 8, benches: 25, revolve: 12, pool: 8, winlift: 30, liftbox: 9 }
export const HOLD_IN = { fryer: 2.2, oven: 2, cubicle: 7, rail: 12, panic: 8, locker: 7, benches: 5, revolve: 1.6, pool: 2, winlift: 1.6, liftbox: 4 }
// Objects that can hold somebody down, or get stuck on somebody: seconds
export const PINS = { table: 6, shelf: 8, vending: 8, jukebox: 8, trolley: 4, barrel: 5, bassdrum: 6, ladder: 5, meat: 4, bigdoor: 4, bookcase: 7, schooldesk: 5, locker: 7, vaultingbox: 6, grandpiano: 8, hoop: 6, gymmat: 3, whiteboard: 4, pianolid: 4, statue: 8, serverrack: 7, cubewall: 3, giantsafe: 8, lounger: 5, mattress: 4, copier: 6, satdish: 5, luggagetrolley: 4, chandelier: 4, gate: 5 }
export const STANDING = ['bassdrum', 'ladder', 'barrel', 'hoop'] // worn, not lain under
export const BOSS_PIN = 1.5
export const TIPS = ['vending', 'jukebox'] // machines that are objects: hit them, or tip them over with a hard hit

// What ragdolls remember, and what a player gets better at
export const TACTICS = { freezer: 'Lock-in rooms', slam: 'Doors', pin: 'Pinning', hot: 'Hot splashes', slip: 'Slippery floors', fire: 'Fire', zap: 'Electricity', machine: 'Machines' }
export const MEMORY = { add: 0.15, fade: 90, cap: [0.35, 0.5, 0.6, 0.7], dodge: [0.15, 0.25, 0.3, 0.35], again: 6 }
export const MASTERY = [10, 40, 120, 300] // uses for levels 1 to 4
export const masteryOf = (n = 0) => MASTERY.filter((m) => n >= m).length

export const COMBOS = {
  flambe: { name: 'FLAMBÉ!', cash: 20, hint: 'Oil on the floor meets a flame' },
  shocking: { name: 'SHOCKING!', cash: 20, hint: 'Sparks and standing water' },
  icerink: { name: 'ICE RINK!', cash: 20, hint: 'A wet floor in a very cold room' },
  shattered: { name: 'SHATTERED!', cash: 20, hint: 'Freeze somebody solid, then hit hard' },
  dustboom: { name: 'DUST BOOM!', cash: 30, hint: 'A cloud of flour and a flame' },
  steambath: { name: 'STEAM BATH!', cash: 20, hint: 'Foam on a fire' },
  sandwich: { name: 'DOOR SANDWICH!', cash: 20, hint: 'Slam the door twice on the same ragdoll' },
  deepfried: { name: 'DEEP FRIED!', cash: 30, hint: 'Hot oil on somebody who cannot get up' },
  tableforone: { name: 'TABLE FOR ONE!', cash: 30, hint: 'Electricity for somebody who is pinned down' },
  goingdown: { name: 'GOING DOWN!', cash: 30, hint: 'A broken window and a good throw', map: 'tower' },
  dominoday: { name: 'DOMINO DAY!', cash: 30, hint: 'Four tall things fall onto each other', map: 'school' },
  slamdunk: { name: 'SLAM DUNK!', cash: 30, hint: 'A ball or a ragdoll through the hoop', map: 'school' },
  chemistry: { name: 'CHEMISTRY!', cash: 30, hint: 'Two different flasks on one spot', map: 'school' },
  detention: { name: 'DETENTION!', cash: 30, hint: 'Two ragdolls locked in lockers at once', map: 'school' },
  schooldinner: { name: 'SCHOOL DINNER!', cash: 30, hint: 'Gravy first, then jelly', map: 'school' },
  paperjam: { name: 'PAPER JAM!', cash: 30, hint: 'The same face in the copier twice', map: 'tower' },
  bluescreen: { name: 'BLUE SCREEN!', cash: 30, hint: 'Water and a server rack', map: 'tower' },
  roomservice: { name: 'ROOM SERVICE!', cash: 30, hint: 'A dome on the head, then a heavy hit', map: 'tower' },
  spaday: { name: 'SPA DAY!', cash: 30, hint: 'Steam first, then ice', map: 'tower' },
  coldfeet: { name: 'COLD FEET!', cash: 30, hint: 'Stuck in the freezer door while it is freezing' },
}
export const FIRST_COMBO = 80 // Cash for finding a combo
export const VARIETY = { step: 2, max: 20 } // Cash per different kind of knockout in a row

export const UPGRADES = {
  cold: { name: 'Colder Freezer', price: 4000, text: 'The freezer and every other lock-in room work 25% faster.', of: 'freezer' },
  oil: { name: 'Stickier Oil', price: 3000, text: 'Oil lasts longer and burns 25% hotter.', of: 'hot' },
  pin: { name: 'Longer Pins', price: 3500, text: 'Ragdolls stay pinned 25% longer.', of: 'pin' },
  shock: { name: 'Stronger Shocks', price: 5000, text: 'Electricity hurts 25% more.', of: 'zap' },
}
export const TWISTS = [
  { id: 'slippery', name: 'SLIPPERY WEEK', text: 'Every puddle is bigger and lasts longer.' },
  { id: 'cold', name: 'DOUBLE COLD WEEK', text: 'The freezer works twice as fast.' },
  { id: 'heavy', name: 'HEAVY WEEK', text: 'Pinned ragdolls stay pinned 50% longer.' },
  { id: 'spark', name: 'SPARK WEEK', text: 'Electricity hurts 50% more.' },
]
// Weeks start on Monday, by the server's clock.
export const twistOf = (now) => TWISTS[Math.floor((now / 86_400_000 + 3) / 7) % TWISTS.length]

// Ragdolls with a job of their own. from = shows up once fewer than this many are left
export const SPECIALS = {
  leader: { name: 'Leader', from: 88, scale: 1.08 }, fireman: { name: 'Fireman', from: 84, scale: 1.04 }, electrician: { name: 'Electrician', from: 80, scale: 1 },
  coward: { name: 'Coward', from: 92, scale: 0.92 }, big: { name: 'Big Guy', from: 75, scale: 1.24 }, trickster: { name: 'Trickster', from: 70, scale: 0.96, level: 1 },
}
export const WEAK_MUL = 1.6
