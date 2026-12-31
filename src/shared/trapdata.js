// Doors, machines, combos and everything else about traps that is only data. The rules are in traps.js.
// Angles as everywhere: 0 looks south (+z), PI/2 east.
import { WALLS } from './layout.js'

const H = Math.PI / 2
// Every opening of the kind 'door' gets two leaves. n = the direction across the doorway (from rooms[0]
// to rooms[1]); s = the side on which the open leaves stand.
export const DOORS = WALLS.flatMap((w) => w.gaps.filter((g) => g[2] === 'door').map(([a, b]) => {
  const x = w.axis === 'x'
  const m = (a + b) / 2
  return { axis: w.axis, at: w.at, a, b, w: b - a, x: x ? m : w.at, z: x ? w.at : m, nx: x ? 0 : 1, nz: x ? 1 : 0, rooms: w.sides, s: w.sides[0] === 'store' && w.sides[1] === 'kitchen' ? -1 : 1, cold: w.sides.includes('freezer') }
})).map((d, i) => ({ i, id: 'd' + i, ...d }))
export const DOOR = { hp: 100, rate: 5, more: 1 / 3, crowd: 5, hold: 8, barricade: 40, back: 60, wedge: 5 } // 20 s against one ragdoll, 12 s against three
export const DSTATE = ['open', 'closed', 'jam', 'gone']

// at = where the hand reaches, in = where a ragdoll put inside is kept, out = where it comes out
export const MACHINES = [
  { id: 'dial1', k: 'dial', room: 'kitchen', x: 4.84, y: 1.4, z: -14.35, a: -H, name: 'FREEZER DIAL' },
  { id: 'dial2', k: 'dial', room: 'dining', x: 9.6, y: 1.4, z: -6.84, a: 0, name: 'FREEZER DIAL' },
  { id: 'sink', k: 'sink', room: 'kitchen', x: 4.1, y: 1, z: -16.4, a: -H, name: 'SINK' },
  { id: 'stove', k: 'stove', room: 'kitchen', x: -8.0, y: 1, z: -17.9, a: 0, name: 'STOVE', hp: 170 },
  { id: 'oven', k: 'oven', room: 'kitchen', x: -4.9, y: 0.9, z: -17.9, a: 0, name: 'OVEN', in: [-4.9, -18.0], out: [-4.9, -16.4] },
  { id: 'fryer', k: 'fryer', room: 'kitchen', x: -1.4, y: 1, z: -17.9, a: 0, name: 'FRYER', hp: 150, in: [-1.4, -18.1], out: [-1.4, -16.5] },
  { id: 'fridge', k: 'fridge', room: 'kitchen', x: 4.1, y: 1.2, z: -9.6, a: -H, name: 'FRIDGE', hp: 190 },
  { id: 'fuse', k: 'fuse', room: 'corridor', x: -26.84, y: 1.5, z: -5.4, a: H, name: 'FUSE BOX' },
  { id: 'rail', k: 'rail', room: 'freezer', x: 8.1, y: 1.9, z: -11.4, a: 0, name: 'MEAT HOOK', in: [8.1, -11.4], end: 11.6 },
  { id: 'cub0', k: 'cubicle', room: 'toilets', x: -24.9, y: 1.2, z: 6.1, a: H, name: 'CUBICLE', in: [-25.5, 6.1], out: [-24.1, 6.1] },
  { id: 'cub1', k: 'cubicle', room: 'toilets', x: -24.9, y: 1.2, z: 8.0, a: H, name: 'CUBICLE', in: [-25.5, 8.0], out: [-24.1, 8.0] },
  { id: 'cub2', k: 'cubicle', room: 'toilets', x: -24.9, y: 1.2, z: 9.9, a: H, name: 'CUBICLE', in: [-25.5, 9.9], out: [-24.1, 9.9] },
  { id: 'cub3', k: 'cubicle', room: 'toilets', x: -24.9, y: 1.2, z: 11.8, a: H, name: 'CUBICLE', in: [-25.5, 11.8], out: [-24.1, 11.8] },
  { id: 'panic', k: 'panic', room: 'office', x: 23.1, y: 1.3, z: -17.2, a: -H, name: 'PANIC ROOM', in: [24.8, -17.2], out: [22.3, -16.4] },
  { id: 'amp', k: 'amp', room: 'stage', x: 25.8, y: 1.3, z: 0.4, a: -H, name: 'AMP' },
  { id: 'winch', k: 'winch', room: 'stage', x: 21.2, y: 1.9, z: -6.84, a: 0, name: 'LIGHT WINCH' },
]
export const MACHINE = Object.fromEntries(MACHINES.map((m) => [m.id, m]))
export const FREEZER = { time: 12, run: 26, cooldown: 45, solid: 10, hurt: 4 }
// Seconds until a machine works again
export const COOLDOWN = { oven: 14, fryer: 9, rail: 10, cubicle: 6, panic: 25, amp: 40, winch: 50, fuse: 60, burst: 90 }
export const HOLD_IN = { fryer: 2.2, oven: 2, cubicle: 7, rail: 12, panic: 8 }
// Objects that can hold somebody down, or get stuck on somebody: seconds
export const PINS = { table: 6, shelf: 8, vending: 8, jukebox: 8, trolley: 4, barrel: 5, bassdrum: 6, ladder: 5, meat: 4, bigdoor: 4 }
export const STANDING = ['bassdrum', 'ladder', 'barrel'] // worn, not lain under
export const BOSS_PIN = 1.5
export const TIPS = ['vending', 'jukebox'] // machines that are objects: hit them, or tip them over with a hard hit

// What ragdolls remember, and what a player gets better at
export const TACTICS = { freezer: 'Freezer', slam: 'Doors', pin: 'Pinning', hot: 'Hot splashes', slip: 'Slippery floors', fire: 'Fire', zap: 'Electricity', machine: 'Machines' }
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
  coldfeet: { name: 'COLD FEET!', cash: 30, hint: 'Stuck in the freezer door while it is freezing' },
}
export const FIRST_COMBO = 80 // Cash for finding a combo
export const VARIETY = { step: 2, max: 20 } // Cash per different kind of knockout in a row

export const UPGRADES = {
  cold: { name: 'Colder Freezer', price: 4000, text: 'The freezer works 25% faster.', of: 'freezer' },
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
export const WEAK = { biker: 'slip', waiter: 'slam', chef: 'freezer', butcher: 'fire', plumber: 'zap', driver: 'pin', clown: 'hot', rockstar: 'zap', security: 'slip', manager: 'slam' }
export const WEAK_MUL = 1.6
