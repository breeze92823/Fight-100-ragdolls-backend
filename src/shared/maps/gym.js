import { glass, room, roomFinder, wall } from '../geo.js'

const PI = Math.PI
// --- The practice room (dev: ?gym): one plain room, a few ragdolls, the first six objects ----------------
const gymPlaces = []
;[['table', 0, 0, -2, 0], ['table', 4, 0, 1, 0], ['chair', 0, 0, -0.9, PI], ['chair', 4, 0, 2.1, PI], ['chair', -4, 0, 2, 1], ['bottle', 0, 0, 0, 0]].forEach(([t, x, y, z, r]) => t !== 'bottle' && gymPlaces.push({ t, x, y, z, r, room: 'gym' }))
for (let i = 0; i < 5; i++) gymPlaces.push({ t: ['soda', 'plate', 'pan', 'plate', 'soda'][i], x: -0.4 + i * 0.2, y: 0.78, z: -2.2 + (i % 2) * 0.35, r: 0, room: 'gym' }, { t: ['pan', 'plate', 'soda', 'plate', 'pan'][i], x: 3.6 + i * 0.2, y: 0.78, z: 0.8 + (i % 2) * 0.35, r: 0, room: 'gym' })
gymPlaces.push({ t: 'fan', x: -3, y: 4.1, z: -2, r: 0, room: 'gym' }, { t: 'fan', x: 3, y: 4.1, z: -4, r: 0, room: 'gym' })
gymPlaces.forEach((p, i) => (p.i = i))
// With a side room behind a glass wall, and a window to throw somebody out of
const ROOMS = [room('gym', 'Practice Room', -9, -9, 9, 9), room('side', 'Side Room', 9, -5, 17, 5)]
for (const x of [-4, -1.6, 0.8, 3.2]) gymPlaces.push({ t: 'bookcase', x, y: 0, z: 7, r: 0, room: 'gym' })
for (const z of [-1, 0, 1]) gymPlaces.push({ t: 'dodgeball', x: -7, y: 0, z, r: 0, room: 'gym' })
gymPlaces.push({ t: 'traystack', x: 0.4, y: 0.78, z: -1.6, r: 0, room: 'gym' })
gymPlaces.forEach((p, i) => (p.i = i))
const LAYOUT = {
  id: 'gym', sees: { gym: ['side'], side: ['gym'] }, main: 'gym', raised: [], doors: [], machines: [], rooms: ROOMS,
  walls: [wall('x', -9, -9, 9, ['out', 'gym']), wall('x', 9, -9, 9, ['gym', 'out']), wall('z', -9, -9, 9, ['out', 'gym'], [glass(-5)]), wall('z', 9, -9, -5, ['gym', 'out']), wall('z', 9, -5, 5, ['gym', 'side'], [glass(0, 4)]), wall('z', 9, 5, 9, ['gym', 'out']),
  wall('x', -5, 9, 17, ['out', 'side']), wall('x', 5, 9, 17, ['side', 'out']), wall('z', 17, -5, 5, ['side', 'out'])],
  fix: [], places: gymPlaces, stations: [[-1.5, -4], [1.5, -4.5], [0, -6], [-5, -1], [5.5, -2]].map(([x, z], i) => ({ i, role: 'guest', act: 'stand', room: 'gym', x, z, a: 0, y: 0 })),
  entries: [{ id: 'a', room: 'gym', x: 0, z: -8, inX: 0, inZ: -7 }], spawn: { x: 0, z: 5, a: PI }, food: [{ t: 'burger', x: 7, z: 7, room: 'gym' }], stands: [], floorY: () => 0, roomAt: roomFinder(ROOMS), bounds: [-10, -10, 18, 10], alive: 5, drop: true,
}
export const GYM = { id: 'gym', floors: [LAYOUT], bosses: [], events: [], smash: true }
