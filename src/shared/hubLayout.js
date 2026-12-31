// The Game Hub as data, in the format of layout.js. Metres, +x east, +z south. The plan with all
// distances is in GAME_SPEC.md ("Game Hub"); test/hub.test.js checks that it stays walkable.
const PI = Math.PI
export const HUB_H = 8 // ceiling
const X = 17
const Z = 13
const wall = (axis, at, a, b, sides) => ({ axis, at, a, b, sides, gaps: [] })

// Every stand: the solid parts players walk round ([x, z, width, depth, height]), the ring in which
// E / USE works. open = the window it opens today.
export const HUB_STANDS = [
  { id: 'crate', name: 'CLASS CRATE', color: '#f0a020', solid: [[-12.8, -10.2, 2.4, 2.4, 2]], ring: [-12.8, -10.2, 1.9], open: ['crate', ''] },
  { id: 'showcase', name: 'THE LANDLORD', color: '#2fbf6b', solid: [[12.8, -10.2, 1.8, 1.8, 0.4]], ring: [12.8, -10.2, 1.9], open: ['classes', 'landlord'] },
  { id: 'class', name: 'YOUR CLASS', color: '#f08a1c', solid: [[-16.65, -3.2, 0.5, 5.6, 4.7], [-15.3, -3.2, 1.4, 1.4, 0.4]], ring: [-14.2, -3.2, 2], open: ['classes', ''] },
  { id: 'weapons', name: 'WEAPONS', color: '#2f8cff', solid: [[16.65, -3.2, 0.5, 5.6, 4.7], [15.3, -3.2, 0.9, 0.9, 1]], ring: [14.2, -3.2, 2], open: ['shop', 'weapons'] },
  { id: 'spin', name: 'DAILY SPIN', color: '#22b35a', solid: [[-15.7, 7, 2.2, 4.4, 3.2]], ring: [-12.9, 7, 1.9], open: ['star', 'spin'] },
  { id: 'shop', name: 'SHOP', color: '#e0304a', solid: [[15.6, 7, 2.6, 6, 3.2]], ring: [12.9, 7, 1.9], open: ['shop', ''] },
  { id: 'event', name: 'NEXT MAP: COMING SOON', color: '#d8343c', solid: [[-6, 7.2, 2.2, 2.2, 2.6]], ring: [-6, 7.2, 1.9] },
  { id: 'packs', name: 'PACKS', color: '#b04ad8', solid: [[6, 7.2, 2.2, 2.2, 1]], ring: [6, 7.2, 1.9], open: ['packs', ''] },
  { id: 'b-kos', name: 'KNOCKOUTS', color: '#c79a1e', solid: [[-6.6, 12.75, 2.8, 0.4, 3.4]] },
  { id: 'b-week', name: 'THIS WEEK', color: '#c79a1e', solid: [[-3.4, 12.75, 2.8, 0.4, 3.4]] },
  { id: 'b-teeth', name: 'TEETH', color: '#c79a1e', solid: [[3.4, 12.75, 2.8, 0.4, 3.4]] },
  { id: 'b-fastest', name: 'FASTEST', color: '#c79a1e', solid: [[6.6, 12.75, 2.8, 0.4, 3.4]] },
  { id: 'statue', name: '', color: '#c79a1e', solid: [[0, 12.1, 1.4, 1.4, 2.4]] },
]
// Things along the walls: [kind, x, z, width, depth, height, turn]
export const HUB_PROPS = [
  ['barrels', -16.1, -11.9, 1.4, 1.6, 1, 0], ['crates', 15.9, -12.2, 2, 1.3, 1.8, 0], ['crates', -15.7, 12, 2.1, 1.4, 1.8, PI], ['barrels', 16.1, 11.9, 1.5, 1.6, 1, PI],
  ['jukebox', -16.55, 2.1, 0.8, 1.2, 1.8, PI / 2], ['vending', 16.5, 1.9, 0.9, 1.25, 2, -PI / 2],
]
// The garage doors in the north wall: walk onto the pad to go to the fight.
export const HUB_BAYS = [-6, -2, 2, 6].map((x, i) => ({ i, name: `BAY ${i + 1}`, x, z: -10.8, w: 3.4, d: 3.2 }))
export const RING_EXTRA = 0.3 // m outside the edge that still count as inside

// Sixteen places to start, four by four, looking north.
export const HUB_SPAWN = { x: 0, z: 4.7, a: PI, gap: 1.1 }
export const hubSpawn = (n) => ({ x: ((((n - 1) % 4) + 4) % 4 - 1.5) * HUB_SPAWN.gap, z: HUB_SPAWN.z + (Math.floor(((n - 1) % 16) / 4) - 1.5) * HUB_SPAWN.gap, a: HUB_SPAWN.a })

const inside = (x, z) => Math.abs(x) <= X && Math.abs(z) <= Z
export const HUB = {
  id: 'hub',
  height: HUB_H,
  rooms: [{ id: 'hub', name: 'Game Hub', x0: -X, z0: -Z, x1: X, z1: Z }],
  walls: [wall('x', -Z, -X, X, ['out', 'hub']), wall('x', Z, -X, X, ['hub', 'out']), wall('z', -X, -Z, Z, ['out', 'hub']), wall('z', X, -Z, Z, ['hub', 'out'])],
  fix: HUB_STANDS.flatMap((s) => s.solid.map(([x, z, w, d, h]) => ({ t: s.id, room: 'hub', x, z, w, d, h, r: 0, solid: true }))).concat(HUB_PROPS.map(([t, x, z, w, d, h]) => ({ t, room: 'hub', x, z, w, d, h, r: 0, solid: true }))),
  places: [], stations: [], entries: [], food: [], stands: [],
  spawn: { x: HUB_SPAWN.x, z: HUB_SPAWN.z, a: HUB_SPAWN.a },
  floorY: () => 0,
  roomAt: (x, z) => (inside(x, z) ? 'hub' : ''),
  bounds: [-X, -Z, X, Z],
}
export function bayAt(x, z) {
  for (const b of HUB_BAYS) if (Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2) return b
  return null
}
export function ringAt(x, z) {
  for (const s of HUB_STANDS) if (s.ring && Math.hypot(x - s.ring[0], z - s.ring[1]) < s.ring[2] + RING_EXTRA) return s
  return null
}
