// The restaurant as data: rooms, walls, doorways, furniture, where every object stands and what
// every ragdoll does while calm. Metres, +x east, +z south. Angles: 0 looks south (+z), PI/2 east.
const PI = Math.PI
export const CEILING = 5
export const DOOR_H = 2.7
export const STAGE_H = 0.6

const room = (id, name, x0, z0, x1, z1, x = {}) => ({ id, name, x0, z0, x1, z1, ...x })
export const ROOMS = [
  room('store', 'Storeroom', -27, -19, -15, -7),
  room('kitchen', 'Kitchen', -15, -19, 5, -7),
  room('freezer', 'Freezer', 5, -19, 13, -7),
  room('office', "Manager's Office", 13, -19, 27, -7),
  room('corridor', 'Corridor', -27, -7, -17, 4),
  room('toilets', 'Toilets', -27, 4, -17, 17),
  room('dining', 'Dining Hall', -17, -7, 10, 17),
  room('party', 'Party Area', 10, -7, 20, 17),
  room('stage', 'Stage', 20, -7, 27, 17, { y: STAGE_H }),
]
export const ROOM = Object.fromEntries(ROOMS.map((r) => [r.id, r]))
// Rooms that see each other through doorways or openings (the browser hides the others).
export const SEES = {
  store: ['corridor', 'kitchen'],
  kitchen: ['store', 'freezer', 'dining', 'party', 'stage'],
  freezer: ['kitchen', 'dining', 'office', 'store'],
  office: ['party', 'freezer', 'stage', 'dining'],
  corridor: ['store', 'toilets', 'dining', 'party', 'stage'],
  toilets: ['corridor', 'dining', 'party'],
  dining: ['party', 'stage', 'kitchen', 'corridor', 'toilets', 'freezer', 'office'],
  party: ['dining', 'stage', 'office', 'kitchen', 'corridor', 'toilets'],
  stage: ['dining', 'party', 'office', 'corridor'],
}

// axis 'x' = the wall runs along x at z = at. a..b = where it runs. gaps: [from, to, kind, sill, top]
const wall = (axis, at, a, b, sides, gaps = []) => ({ axis, at, a, b, sides, gaps })
const door = (c, w = 2.4) => [c - w / 2, c + w / 2, 'door', 0, DOOR_H]
export const WALLS = [
  // North side
  wall('x', -19, -27, -15, ['out', 'store'], [[-22.2, -19.8, 'backdoor', 0, DOOR_H]]),
  wall('x', -19, -15, 5, ['out', 'kitchen']),
  wall('x', -19, 5, 13, ['out', 'freezer']),
  wall('x', -19, 13, 27, ['out', 'office']),
  // Between the back rooms and the front
  wall('x', -7, -27, -17, ['store', 'corridor'], [door(-22)]),
  wall('x', -7, -17, -15, ['store', 'dining']),
  wall('x', -7, -15, 5, ['kitchen', 'dining'], [door(-12.6), [-9.6, 1.0, 'pass', 1.12, 2.5], door(3.1)]),
  wall('x', -7, 5, 10, ['freezer', 'dining'], [door(8)]),
  wall('x', -7, 10, 13, ['freezer', 'party']),
  wall('x', -7, 13, 20, ['office', 'party'], [door(16.6)]),
  wall('x', -7, 20, 27, ['office', 'stage']),
  // South side: windows and the entrance
  wall('x', 17, -27, -17, ['toilets', 'out'], [[-23.4, -21.4, 'high', 2.4, 3.4]]),
  wall('x', 17, -17, 10, ['dining', 'out'], [[-15.6, -11.6, 'window', 1.15, 3.1], [-11.0, -7.0, 'window', 1.15, 3.1], [-5.2, -0.8, 'entrance', 0, 3.1], [1.0, 5.0, 'window', 1.15, 3.1], [5.6, 9.6, 'window', 1.15, 3.1]]),
  wall('x', 17, 10, 20, ['party', 'out'], [[11.4, 15.2, 'window', 1.15, 3.1], [15.8, 19.4, 'window', 1.15, 3.1]]),
  wall('x', 17, 20, 27, ['stage', 'out']),
  // West, running north-south
  wall('z', -27, -19, -7, ['out', 'store']),
  wall('z', -27, -7, 4, ['out', 'corridor']),
  wall('z', -27, 4, 17, ['out', 'toilets']),
  wall('z', -15, -19, -7, ['store', 'kitchen'], [door(-13)]),
  wall('z', 5, -19, -7, ['kitchen', 'freezer'], [door(-12.6)]),
  wall('z', 13, -19, -7, ['freezer', 'office'], [door(-10)]),
  wall('z', 27, -19, -7, ['office', 'out'], [[-13.4, -10.6, 'picture', 1.9, 3.4]]),
  wall('z', 27, -7, 17, ['stage', 'out']),
  wall('x', 4, -27, -17, ['corridor', 'toilets'], [door(-20.6)]),
  wall('z', -17, -7, 4, ['corridor', 'dining'], [door(-1.4, 2.8)]),
  wall('z', -17, 4, 17, ['toilets', 'dining'], [door(13.6)]),
]

// --- Furniture that never moves -------------------------------------------------------------------
// t = kind, x/z centre, w/d footprint before turning, h height, r quarter turns, solid = blocks walking.
export const FIX = []
const fix = (t, room, x, z, w, d, h, r = 0, extra = {}) => FIX.push({ t, room, x, z, w, d, h, r, solid: true, ...extra })
// Dining
fix('counter', 'dining', -4.3, -3.7, 11.4, 0.9, 1.08)
fix('backbar', 'dining', -4.3, -6.55, 10.8, 0.55, 1.1, 0, { solid: true })
const BOOTHS = [
  [-13.6, 15.9, 0], [-9.0, 15.9, 0], [3.0, 15.9, 0], [7.6, 15.9, 0], // along the windows
  [-12.4, 4.3, 0], [-7.8, 4.3, 0], [-3.2, 4.3, 0], // the island
]
for (const [x, z, r] of BOOTHS) fix('booth', 'dining', x, z, 3.3, 1.7, 1.15, r)
// Party
fix('boothwall', 'party', 10.4, -2.6, 0.7, 6.2, 1.2)
fix('boothwall', 'party', 10.4, 12.4, 0.7, 6.4, 1.2)
fix('partytable', 'party', 15.4, 4.6, 6.4, 1.5, 0.78)
fix('balloons', 'party', 11.6, 15.8, 0.3, 0.3, 0.3, 0, { solid: false })
fix('balloons', 'party', 18.6, -6.1, 0.3, 0.3, 0.3, 0, { solid: false })
fix('balloons', 'dining', 9.2, -4.6, 0.3, 0.3, 0.3, 0, { solid: false })
// Stage
fix('riser', 'stage', 25.1, 5, 2.6, 3.4, 0.22, 0, { solid: false, y: STAGE_H })
fix('amp', 'stage', 26.2, 0.4, 0.6, 1.1, 1.0, 0, { y: STAGE_H })
fix('amp', 'stage', 26.2, 10.2, 0.6, 1.1, 1.0, 0, { y: STAGE_H })
// Kitchen
fix('stove', 'kitchen', -6.6, -18.3, 7.2, 1.1, 0.95)
fix('fryer', 'kitchen', -1.4, -18.3, 2.4, 1.1, 0.95)
fix('kcounter', 'kitchen', 1.9, -18.3, 3.6, 1.1, 0.95)
fix('hood', 'kitchen', -5.2, -18.0, 10.6, 1.9, 1.1, 0, { solid: false, y: 2.7 })
fix('prep', 'kitchen', -5.4, -13.1, 8.6, 1.5, 0.95)
fix('passcounter', 'kitchen', -4.3, -7.65, 10.4, 0.8, 1.05)
fix('lockers', 'kitchen', -14.45, -16.2, 0.8, 3.6, 2.3)
fix('fridge', 'kitchen', 4.4, -9.6, 0.9, 1.9, 2.2)
fix('ksink', 'kitchen', 4.35, -16.4, 0.9, 2.2, 0.95)
// Freezer
fix('frack', 'freezer', 6.0, -18.35, 1.8, 0.9, 1.9)
fix('frack', 'freezer', 10.4, -18.35, 4.2, 0.9, 1.9)
fix('chest', 'freezer', 12.3, -13.9, 0.95, 2.6, 0.9)
fix('meatrail', 'freezer', 9, -14.6, 6.4, 0.2, 0.2, 0, { solid: false, y: 3.2 })
fix('meatrail', 'freezer', 9, -11.4, 5.4, 0.2, 0.2, 0, { solid: false, y: 3.2 })
// Storeroom
fix('pallet', 'store', -17, -8.4, 2.6, 1.5, 0.16, 0, { solid: false })
fix('pallet', 'store', -25.4, -8.6, 2.2, 1.6, 0.16, 0, { solid: false })
fix('rack', 'store', -26.45, -13.4, 0.8, 4.4, 2.2)
// Corridor
fix('bench', 'corridor', -26.4, -3.0, 0.6, 2.4, 0.5)
fix('noticeboard', 'corridor', -26.8, 1.6, 0.08, 2, 1.2, 0, { solid: false, y: 1.3 })
// Toilets: four cubicles on the west wall, basins on the east wall
for (let i = 0; i < 4; i++) fix('cubicle', 'toilets', -25.9, 6.1 + i * 1.9, 2.1, 1.9, 2.2, 0, { solid: false, n: i })
fix('vanity', 'toilets', -17.5, 7.9, 0.7, 5.2, 0.82)
// Office
fix('desk', 'office', 20.4, -13.6, 3.6, 1.3, 0.82)
fix('bookshelf', 'office', 18.2, -18.6, 3.4, 0.6, 2.7)
fix('cabinets', 'office', 14.6, -18.45, 2.4, 0.8, 1.45)
fix('safe', 'office', 26.3, -8.4, 1.1, 1.1, 1.2)
fix('panicroom', 'office', 25, -17.2, 3.8, 3.4, 3.2)
fix('sofa', 'office', 21.6, -7.75, 2.6, 0.9, 0.9)
// Weapon stands: owned weapons for Cash
export const STANDS = [
  { id: 'flamethrower', room: 'kitchen', x: 3.6, z: -11.2 },
  { id: 'freezeray', room: 'corridor', x: -26, z: 3.0 },
  { id: 'spikedclub', room: 'office', x: 14.4, z: -14.2 },
  { id: 'hammer', room: 'dining', x: -15.9, z: -5.7 },
]
for (const s of STANDS) fix('stand', s.room, s.x, s.z, 0.95, 0.95, 0.85, 0, { weapon: s.id })

// --- Objects ----------------------------------------------------------------------------------------
export const PLACES = [] // { t, x, y, z, r (angle), room, hang }
const put = (t, room, x, y, z, r = 0) => PLACES.push({ t, room, x, y, z, r })
const T_Y = 0.78
const C_Y = 1.08
// Booth tables: plate, cutlery and two things from a rotating list.
const CONDIMENTS = ['mustard', 'soda', 'ketchup', 'hotsauce', 'soda', 'mustard', 'ketchup', 'milkshake']
BOOTHS.forEach(([x, z], i) => {
  put('plate', 'dining', x - 0.32, T_Y, z + 0.32, 0)
  put(i % 2 ? 'knife' : 'fork', 'dining', x - 0.05, T_Y, z + 0.34, 0.2)
  put('plate', 'dining', x + 0.3, T_Y, z - 0.25, 0)
  put(CONDIMENTS[i], 'dining', x - 0.12, T_Y, z - 0.55, 0)
  put(CONDIMENTS[(i + 3) % 8], 'dining', x + 0.2, T_Y, z - 0.6, 0)
  if (i % 2 === 0) put('cushion', 'dining', x - 1.1, 0.72, z + 0.6, PI / 2)
  if (i % 3 === 0) put('napkins', 'dining', x + 0.02, T_Y, z - 0.75, 0)
})
// Round tables with three chairs
const ROUND = [[-13.6, 9.4, 0], [-9.0, 10.0, 1], [-3.9, 9.3, 2], [1.0, 8.6, 0.5], [5.9, 9.8, 1.4], [2.4, 3.2, 2.2], [6.9, 4.2, 0.9], [6.4, -1.2, 1.8], [-13.2, 0.2, 0.3]]
ROUND.forEach(([x, z, a], i) => {
  put('table', 'dining', x, 0, z, a)
  for (let k = 0; k < 3; k++) {
    const b = a + (k * 2 * PI) / 3
    put('chair', 'dining', x + Math.sin(b) * 1.08, 0, z + Math.cos(b) * 1.08, b + PI)
  }
  put('plate', 'dining', x + 0.25, T_Y, z + 0.2, 0)
  put('fork', 'dining', x + 0.02, T_Y, z + 0.32, 0.4)
  put(['ketchup', 'coffeepot', 'soda', 'hotsauce', 'milkshake', 'mustard', 'glass', 'coffeepot', 'salt'][i], 'dining', x - 0.22, T_Y, z - 0.12, 0)
  put(i % 2 ? 'glass' : 'salt', 'dining', x + 0.1, T_Y, z - 0.32, 0)
})
// Counter
for (let i = 0; i < 7; i++) put('stool', 'dining', -8.9 + i * 1.45, 0, -2.75, 0)
put('register', 'dining', 0.7, C_Y, -3.75, PI)
put('gumball', 'dining', -9.4, C_Y, -3.75, 0)
put('soda', 'dining', -6.8, C_Y, -3.6)
put('napkins', 'dining', -5.6, C_Y, -3.7)
put('burgerprop', 'dining', -4.5, C_Y, -3.7)
put('mustard', 'dining', -3.6, C_Y, -3.55)
put('ketchup', 'dining', -3.35, C_Y, -3.7)
put('coffeepot', 'dining', -2.2, C_Y, -3.65)
put('glass', 'dining', -1.4, C_Y, -3.6)
put('tray', 'dining', -7.8, C_Y, -3.7)
put('tray', 'dining', -0.4, C_Y, -3.75)
put('milkshake', 'dining', -2.8, 1.1, -6.5)
put('glass', 'dining', -4.1, 1.1, -6.5)
put('glass', 'dining', -4.35, 1.1, -6.45)
put('coffeepot', 'dining', -6.2, 1.1, -6.5)
put('hoststand', 'dining', 0.4, 0, 14.6, -PI / 2)
put('menuboard', 'dining', -6.1, 0, 14.8, 0.5)
put('wetfloor', 'dining', -15.6, 0, 12.4, 0.7)
put('wetfloor', 'dining', 4.2, 0, -4.4, 0.2)
put('jukebox', 'dining', 5.9, 0, -6.55, 0)
put('vending', 'dining', -16.45, 0, 7.2, PI / 2)
put('trolley', 'dining', 8.6, 0, 0.6, 0.4)
put('bucket', 'dining', 8.6, 0.97, 0.9, 0)
put('bin', 'dining', -16.4, 0, 2.2, 0)
for (const [x, z] of [[-13.4, 9.5], [-8.8, 9.8], [-3.6, 9.2], [1.2, 8.8], [6, 9.6], [-10.2, 4.3], [-5.4, 4.3], [6.8, 3.9]]) put('lamp', 'dining', x, 3.35, z, 0)
put('fan', 'dining', -6.2, 4.1, 1.1, 0)
put('fan', 'dining', 2.6, 4.1, 5.9, 0.6)
put('fan', 'dining', -11.4, 4.1, 12.6, 0.3)
// Party
for (let i = 0; i < 5; i++) {
  put('woodstool', 'party', 12.9 + i * 1.25, 0, 3.15, 0)
  put('woodstool', 'party', 12.9 + i * 1.25, 0, 6.05, 0)
  put('plate', 'party', 12.9 + i * 1.25, T_Y, 4.1, 0)
  put('plate', 'party', 12.9 + i * 1.25, T_Y, 5.1, 0)
}
put('cake', 'party', 15.4, T_Y, 4.6, 0)
put('cakeknife', 'party', 16.0, T_Y, 4.75, 1.2)
put('cakeslice', 'party', 14.3, T_Y + 0.03, 5.1, 0)
put('partyhat', 'party', 13.5, T_Y, 4.6, 0)
put('partyhat', 'party', 17.2, T_Y, 4.5, 0)
put('partyhorn', 'party', 14.7, T_Y, 4.5, 0.5)
put('partyhorn', 'party', 16.8, T_Y, 4.9, 2)
put('candle', 'party', 14.9, T_Y, 4.35, 0)
put('soda', 'party', 17.7, T_Y, 4.65, 0)
for (const [x, y, z, r] of [[18.4, 0, 10.6, 0.3], [18.9, 0, 11.1, 0.9], [18.3, 0, 11.3, 0.1], [18.6, 0.43, 10.95, 0.5], [12.2, 0, -5.9, 0.4], [12.8, 0, -6.1, 0]]) put('present', 'party', x, y, z, r)
for (const [x, z] of [[12.0, 8.4], [18.8, 2.2], [13.4, -2.2], [18.8, 7.4], [11.7, 1.6]]) put('balloon', 'party', x, 1.7, z, 0)
put('pinata', 'party', 14.6, 2.2, 11.4, 0.6)
put('pinatastick', 'party', 15.8, 0.02, 12.6, 1)
put('bunting', 'party', 13.2, 3.6, 0.4, 0.2)
put('bunting', 'party', 16.4, 3.6, 8.9, -0.3)
put('trolley', 'party', 18.7, 0, -3.4, 0.2)
put('cakeslice', 'party', 18.7, 0.97, -3.2, 0)
// Stage
const S = STAGE_H
put('guitar', 'stage', 22.2, S, -3.2, -PI / 2)
put('bassdrum', 'stage', 24.4, S + 0.22, 5, -PI / 2)
put('drum', 'stage', 24.6, S + 0.72, 4.1, 0)
put('drum', 'stage', 24.6, S + 0.72, 5.9, 0)
put('cymbal', 'stage', 24.7, S + 1.35, 3.6, 0)
put('cymbal', 'stage', 24.7, S + 1.35, 6.4, 0)
put('drumstick', 'stage', 25.4, S + 0.22, 4.3, 0.4)
put('micstand', 'stage', 21.4, S, 5, 0)
put('micstand', 'stage', 21.8, S, 0.7, 0)
put('keyboard', 'stage', 22.6, S + 0.92, 11.2, -PI / 2)
put('speaker', 'stage', 21.1, S, -5.6, -PI / 2)
put('speaker', 'stage', 21.1, S, 15.6, -PI / 2)
put('speaker', 'stage', 26.2, S, -4.2, -PI / 2)
put('speaker', 'stage', 26.2, S, 14.0, -PI / 2)
put('curtainpole', 'stage', 20.75, 4.05, 6.2, 0)
for (const z of [-3, 1.5, 8.5, 13]) put('stagelight', 'stage', 20.8, 4.25, z, PI / 2)
// Kitchen
const K = 0.95
for (const [t, x] of [['pan', -9.2], ['pan', -7.6], ['pot', -6.2], ['pan', -4.6], ['pot', -8.4]]) put(t, 'kitchen', x, K, -18.15, 0)
put('fryerbasket', 'kitchen', -1.9, K, -18.1, 0)
put('fryerbasket', 'kitchen', -1.1, K, -18.1, 0)
put('microwave', 'kitchen', 1.2, K, -18.3, 0)
put('toaster', 'kitchen', 2.1, K, -18.2, 0)
put('mixer', 'kitchen', 3.0, K, -18.3, 0)
put('oil', 'kitchen', 0.5, K, -18.2, 0)
put('ovendoor', 'kitchen', -8.6, 0.42, -17.72, 0)
put('ovendoor', 'kitchen', -6.0, 0.42, -17.72, 0)
put('ovendoor', 'kitchen', -4.2, 0.42, -17.72, 0)
for (const [t, x, z, r] of [['rollingpin', -9.0, -13.0, 1.5], ['cuttingboard', -8.0, -13.2, 1.5], ['flour', -7.0, -13.3, 0], ['mallet', -6.1, -12.9, 1.2], ['chefknife', -7.9, -12.8, 1.4], ['cheese', -5.0, -13.2, 0], ['cleaver', -4.1, -13.0, 1.3], ['cuttingboard', -3.3, -13.2, 1.5], ['flour', -2.4, -13.3, 0.4], ['rollingpin', -1.7, -12.9, 1.6], ['whisk', -5.6, -12.8, 1.1], ['ladle', -2.9, -12.7, 1.5], ['spatula', -8.7, -12.7, 1.6]]) put(t, 'kitchen', x, K, z, r)
for (const [t, x] of [['burgerprop', -8.4], ['tray', -7.2], ['plate', -6.0], ['plate', -5.4], ['ladle', -4.4], ['pan', -3.2], ['plate', -2.0], ['tray', -0.8]]) put(t, 'kitchen', x, 1.05, -7.65, 0)
put('extinguisher', 'kitchen', -14.3, 0, -11.0, PI / 2)
put('extinguisher', 'kitchen', 0.9, 0, -9.2, 0)
put('gasbottle', 'kitchen', -10.9, 0, -18.3, 0)
put('gasbottle', 'kitchen', 4.2, 0, -14.6, 0)
put('flour', 'kitchen', -14.3, 0, -9.4, 0.3)
put('broom', 'kitchen', -11.0, 0, -7.6, 0)
put('mop', 'kitchen', -14.4, 0, -18.4, 0)
put('bin', 'kitchen', 1.7, 0, -7.8, 0)
put('pot', 'kitchen', 4.3, K, -16.8, 0)
// Freezer
for (const [x, z] of [[6.6, -14.6], [8.2, -14.6], [9.8, -14.6], [11.4, -14.6], [7.2, -11.4], [9.0, -11.4], [10.8, -11.4]]) put('meat', 'freezer', x, 1.75, z, PI / 2)
put('ham', 'freezer', 9.4, 0.95, -18.3, 0)
put('ham', 'freezer', 6.0, 0.95, -18.3, 0)
put('fish', 'freezer', 10.4, 0.95, -18.2, 0)
put('fish', 'freezer', 11.0, 0.95, -18.3, 0.3)
put('fish', 'freezer', 11.6, 1.5, -18.3, 0)
put('sausages', 'freezer', 9.8, 1.5, -18.3, 0)
put('icecream', 'freezer', 12.3, 0.9, -14.6, 0)
put('icecream', 'freezer', 12.3, 0.9, -13.8, 0)
put('icecream', 'freezer', 8.8, 1.5, -18.3, 0)
put('peas', 'freezer', 12.3, 0.9, -13.1, 0)
put('peas', 'freezer', 10.6, 1.5, -18.3, 0)
put('iceblock', 'freezer', 5.7, 0, -9.2, 0.2)
put('iceblock', 'freezer', 5.8, 0, -8.6, 0.5)
put('iceblock', 'freezer', 5.75, 0.43, -8.9, 0.3)
for (const [x, z] of [[7.4, -17.6], [8.1, -17.7], [9.0, -17.6], [12.4, -16.6], [12.5, -11.6], [5.5, -15.8]]) put('icicle', 'freezer', x, 4.35, z, 0)
// Storeroom: four shelves stand close together, so one push topples the row
for (const x of [-24.4, -23.0]) put('shelf', 'store', x, 0, -16.6, 0)
for (const x of [-18.6, -17.2]) put('shelf', 'store', x, 0, -16.6, 0)
for (const [x, y, z, r] of [[-17.6, 0.16, -8.5, 0], [-16.7, 0.16, -8.3, 0.2], [-17.2, 0.72, -8.4, 0.4], [-25.6, 0.16, -8.7, 0.1]]) put('crate', 'store', x, y, z, r)
for (const [x, y, z, r] of [[-25.0, 0.16, -8.3, 0.4], [-26.3, 0.05, -10.2, 0], [-26.3, 0.5, -10.2, 0.3], [-16, 0, -11, 0.3], [-24.8, 0.62, -8.5, 0.2], [-15.7, 0, -15.4, 0]]) put('box', 'store', x, y, z, r)
for (const [y, z] of [[1.0, -14.9], [1.0, -14.5], [1.0, -14.1], [1.6, -12.6], [1.6, -12.2], [1.6, -14.6]]) put('can', 'store', -26.4, y, z, 0)
put('barrel', 'store', -20.3, 0, -8.2, 0)
put('barrel', 'store', -23.9, 0, -11.6, 0)
put('barrel', 'store', -15.8, 0, -17.9, 0)
put('broom', 'store', -15.5, 0, -9.6, 0)
put('mop', 'store', -15.5, 0, -9.2, 0)
put('bucket', 'store', -16.0, 0, -9.9, 0)
put('ladder', 'store', -19.3, 0, -18.75, 0)
put('handtruck', 'store', -23.2, 0, -18.4, 0)
put('tyre', 'store', -26.4, 0.45, -12.0, PI / 2)
put('tyre', 'store', -21.2, 0, -14.0, 0.4)
put('oil', 'store', -26.4, 1.6, -13.4, 0)
// Corridor
put('bin', 'corridor', -26.5, 0, -5.4, 0)
put('extinguisher', 'corridor', -17.45, 0, 1.6, -PI / 2)
put('wetfloor', 'corridor', -20.2, 0, 2.4, 0.4)
put('mop', 'corridor', -17.5, 0, -6.4, 0)
put('bucket', 'corridor', -17.9, 0, -6.2, 0)
put('box', 'corridor', -26.3, 0, -0.9, 0.2)
put('painting', 'corridor', -26.86, 1.9, -3.0, PI / 2)
// Toilets
for (let i = 0; i < 4; i++) {
  const z = 6.1 + i * 1.9
  put('toilet', 'toilets', -26.55, 0, z, PI / 2)
  put('toiletroll', 'toilets', -26.7, 0.95, z + 0.62, 0)
  put('cubicledoor', 'toilets', -24.86, 0.2, z, PI / 2)
}
put('toiletseat', 'toilets', -24.2, 0, 15.9, 0.6)
put('plunger', 'toilets', -26.6, 0, 6.8, 0)
put('plunger', 'toilets', -24.6, 0, 15.6, 0)
put('toiletbrush', 'toilets', -26.6, 0, 10.6, 0)
put('toiletbrush', 'toilets', -26.6, 0, 12.4, 0)
for (const z of [6.2, 7.9, 9.6]) {
  put('sink', 'toilets', -17.5, 0.72, z, -PI / 2)
  put('mirror', 'toilets', -17.19, 1.75, z, -PI / 2)
  put('soap', 'toilets', -17.5, 0.84, z + 0.6, 0)
}
put('handdryer', 'toilets', -17.3, 1.2, 11.2, -PI / 2)
put('handdryer', 'toilets', -18.8, 1.2, 16.75, PI)
put('bin', 'toilets', -17.5, 0, 16.4, 0)
put('pipe', 'toilets', -26.8, 1.6, 14.6, 0)
put('pipe', 'toilets', -26.8, 1.6, 15.2, 0)
put('pipe', 'toilets', -23.9, 1.2, 4.25, 0)
put('wetfloor', 'toilets', -21.4, 0, 9.4, 0.8)
// Office
put('desklamp', 'office', 19.2, 0.82, -13.8, 0)
put('typewriter', 'office', 20.0, 0.82, -13.5, 0)
put('monitor', 'office', 21.6, 0.82, -13.7, PI)
put('phone', 'office', 20.9, 0.82, -13.3, 0)
put('trophy', 'office', 22.05, 0.82, -13.3, 0)
put('officechair', 'office', 20.4, 0, -14.9, 0)
put('chair', 'office', 19.5, 0, -12.1, PI)
put('chair', 'office', 21.3, 0, -12.1, PI)
for (const [x, y] of [[17.0, 1.0], [17.4, 1.0], [18.2, 1.6], [18.8, 1.6], [19.3, 1.0]]) put('book', 'office', x, y, -18.5, 0)
put('trophy', 'office', 17.6, 2.14, -18.5, 0)
put('globe', 'office', 14.2, 1.45, -18.4, 0)
for (const x of [13.95, 14.6, 15.25]) put('drawer', 'office', x, 0.75, -18.1, 0)
put('plant', 'office', 13.6, 0, -7.6, 0)
put('plant', 'office', 26.4, 0, -14.6, 0)
put('plant', 'office', 22.6, 0, -18.4, 0)
put('golfclub', 'office', 13.5, 0, -12.6, 0)
put('golfclub', 'office', 13.7, 0, -12.9, 0)
put('painting', 'office', 23.4, 2.3, -7.18, PI)
put('painting', 'office', 13.18, 2.3, -16.4, PI / 2)
put('desklamp', 'office', 23.3, 0.9, -7.8, 0)
PLACES.forEach((p, i) => (p.i = i))

// --- What calm ragdolls do ----------------------------------------------------------------------------
// act: sit | stand | talk | clap | dance | cook | cashier | serve | queue | play | sing | drum | keys | work | stuck
export const STATIONS = []
const st = (role, act, room, x, z, a, extra = {}) => STATIONS.push({ i: STATIONS.length, role, act, room, x, z, a, y: 0, ...extra })
BOOTHS.forEach(([x, z], i) => {
  st('guest', 'sit', 'dining', x - 1.05, z + 0.4, PI / 2, { seat: 0.5 })
  st('guest', 'sit', 'dining', x + 1.05, z - 0.4, -PI / 2, { seat: 0.5 })
  if (i % 2) st('family', 'sit', 'dining', x + 1.05, z + 0.4, -PI / 2, { seat: 0.5 })
})
ROUND.forEach(([x, z, a], i) => {
  for (let k = 0; k < (i % 3 ? 2 : 3); k++) {
    const b = a + (k * 2 * PI) / 3
    st(i % 4 ? 'guest' : 'family', 'sit', 'dining', x + Math.sin(b) * 1.02, z + Math.cos(b) * 1.02, b + PI, { seat: 0.5 })
  }
})
for (const i of [1, 2, 4, 5]) st('guest', 'sit', 'dining', -8.9 + i * 1.45, -2.75, PI, { seat: 0.72 })
st('waitress', 'cashier', 'dining', 0.7, -4.9, 0)
st('waitress', 'serve', 'dining', -5.2, -5.2, 0, { route: [[-5.2, -5.2], [-11, -5], [-11.2, 7], [-6.2, 7.2]] })
st('waitress', 'serve', 'dining', 3.6, 0.6, 0, { route: [[3.6, -3], [4.2, 6.6], [-1.2, 6.7], [-1.4, 0.8]] })
st('waitress', 'serve', 'party', 17.6, 1.4, 0, { route: [[17.6, 1.4], [12.2, 1.2], [9, 6.8], [12.2, 7.9]] })
st('guest', 'talk', 'dining', -2.6, 12.2, PI / 2)
st('guest', 'talk', 'dining', -1.3, 12.2, -PI / 2)
st('biker', 'talk', 'dining', 7.0, -4.2, PI / 2)
st('biker', 'dance', 'dining', 8.2, -4.0, -PI / 2)
for (let i = 0; i < 5; i++) {
  st('party', 'clap', 'party', 12.9 + i * 1.25, 3.15, 0, { seat: 0.6 })
  st('party', 'clap', 'party', 12.9 + i * 1.25, 6.05, PI, { seat: 0.6 })
}
st('party', 'dance', 'party', 17.4, 9.6, PI / 2)
st('party', 'dance', 'party', 18.0, 8.6, PI / 2)
st('party', 'talk', 'party', 13.4, 12.8, 0.6)
st('party', 'talk', 'party', 14.4, 13.6, -2.4)
st('band', 'sing', 'stage', 21.8, 5, -PI / 2, { y: S })
st('band', 'guitar', 'stage', 22.4, 1.6, -PI / 2, { y: S, hold: 'guitar' })
st('band', 'bass', 'stage', 22.4, 8.3, -PI / 2, { y: S, hold: 'bass' })
st('band', 'drum', 'stage', 25.5, 5, -PI / 2, { y: S + 0.22, seat: 0.5, hold: 'drumstick' })
st('band', 'keys', 'stage', 23.2, 11.2, -PI / 2, { y: S })
st('chef', 'cook', 'kitchen', -8.4, -17.0, PI)
st('chef', 'cook', 'kitchen', -5.0, -17.0, PI)
st('chef', 'cook', 'kitchen', -7.4, -11.9, PI)
st('chef', 'cook', 'kitchen', -3.4, -14.4, 0)
st('worker', 'talk', 'kitchen', -11.6, -15.2, PI / 2)
st('chef', 'talk', 'kitchen', -10.4, -15.2, -PI / 2)
st('chef', 'work', 'kitchen', -2.6, -8.7, 0)
st('worker', 'work', 'freezer', 8.6, -16.4, PI)
st('worker', 'talk', 'store', -21.6, -11.6, PI / 2)
st('worker', 'talk', 'store', -20.3, -11.6, -PI / 2)
st('worker', 'work', 'store', -24.8, -13.6, -PI / 2)
st('office', 'sit', 'office', 19.5, -12.05, PI, { seat: 0.5 })
st('office', 'stand', 'office', 17.2, -17.2, PI)
st('office', 'talk', 'office', 23.6, -10.2, PI / 2)
st('office', 'talk', 'office', 24.9, -10.2, -PI / 2)
st('guest', 'queue', 'toilets', -23.6, 8.0, -PI / 2)
st('guest', 'queue', 'toilets', -22.6, 8.0, -PI / 2)
st('guest', 'work', 'toilets', -18.3, 7.9, PI / 2)
st('guest', 'stuck', 'toilets', -26.1, 11.8, PI / 2, { seat: 0.45 })
st('guest', 'talk', 'corridor', -23.2, -2.2, PI / 2)
st('worker', 'talk', 'corridor', -22.0, -2.2, -PI / 2)

// Where new ragdolls come in, where players start, where food waits.
export const ENTRIES = [
  { id: 'entrance', room: 'dining', x: -3, z: 18.6, inX: -3, inZ: 14.2 },
  { id: 'backdoor', room: 'store', x: -21, z: -20.4, inX: -21, inZ: -17.4 },
  { id: 'toilets', room: 'toilets', x: -25.9, z: 6.1, inX: -23.4, inZ: 6.1 },
]
export const SPAWN = { x: -3, z: 14.4, a: PI }
export const FOOD = [
  { t: 'burger', x: 6.9, z: 13.0, room: 'dining' }, { t: 'pancakes', x: 0.2, z: 1.0, room: 'dining' }, { t: 'pie', x: 11.8, z: -4.2, room: 'party' }, { t: 'burger', x: 19.0, z: 13.8, room: 'party' },
  { t: 'pizza', x: -12.2, z: -9.0, room: 'kitchen' }, { t: 'pancakes', x: 1.6, z: -15.6, room: 'kitchen' }, { t: 'icepop', x: 11.6, z: -8.4, room: 'freezer' }, { t: 'burger', x: -24.8, z: -5.8, room: 'corridor' },
  { t: 'pizza', x: -19.0, z: -13.4, room: 'store' }, { t: 'pancakes', x: 16.4, z: -11.2, room: 'office' }, { t: 'burger', x: -20.0, z: 15.4, room: 'toilets' }, { t: 'pie', x: -15.8, z: -1.0, room: 'dining' },
]

export const roomAt = (x, z) => {
  for (const r of ROOMS) if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return r.id
  return ''
}
// Floor height: the stage is raised, with one step in front of it and a riser for the drums.
export function floorY(x, z) {
  if (x >= 20 && x <= 27 && z >= -7 && z <= 17) return x > 23.8 && x < 26.4 && z > 3.3 && z < 6.7 ? STAGE_H + 0.22 : STAGE_H
  if (x >= 19.35 && x < 20 && z >= -7 && z <= 17) return STAGE_H / 2
  return 0
}
export const footprint = (f) => (f.r % 2 ? [f.d, f.w] : [f.w, f.d])

// Solid parts of a wall: the pieces beside, under and over its gaps. [x0, y0, z0, x1, y1, z1]
export const WALL_T = 0.24
export function wallBoxes(w, height = CEILING) {
  const out = []
  const box = (a, b, y0, y1) => {
    if (b - a < 0.01 || y1 - y0 < 0.01) return
    const t = WALL_T / 2
    out.push(w.axis === 'x' ? [a, y0, w.at - t, b, y1, w.at + t] : [w.at - t, y0, a, w.at + t, y1, b])
  }
  let at = w.a
  for (const [a, b, , sill, top] of [...w.gaps].sort((p, q) => p[0] - q[0])) {
    box(at, a, 0, height)
    box(a, b, 0, sill)
    box(a, b, top, height)
    at = b
  }
  box(at, w.b, 0, height)
  return out
}
export const RESTAURANT = { id: 'restaurant', rooms: ROOMS, walls: WALLS, fix: FIX, places: PLACES, stations: STATIONS, entries: ENTRIES, spawn: SPAWN, food: FOOD, stands: STANDS, floorY, roomAt, bounds: [-28, -21, 28, 20] }

// --- The practice room (dev: ?gym): one plain room, a few ragdolls, the first six objects ----------------
const gymPlaces = []
;[['table', 0, 0, -2, 0], ['table', 4, 0, 1, 0], ['chair', 0, 0, -0.9, PI], ['chair', 4, 0, 2.1, PI], ['chair', -4, 0, 2, 1], ['bottle', 0, 0, 0, 0]].forEach(([t, x, y, z, r]) => t !== 'bottle' && gymPlaces.push({ t, x, y, z, r, room: 'gym' }))
for (let i = 0; i < 5; i++) gymPlaces.push({ t: ['soda', 'plate', 'pan', 'plate', 'soda'][i], x: -0.4 + i * 0.2, y: 0.78, z: -2.2 + (i % 2) * 0.35, r: 0, room: 'gym' }, { t: ['pan', 'plate', 'soda', 'plate', 'pan'][i], x: 3.6 + i * 0.2, y: 0.78, z: 0.8 + (i % 2) * 0.35, r: 0, room: 'gym' })
gymPlaces.push({ t: 'fan', x: -3, y: 4.1, z: -2, r: 0, room: 'gym' }, { t: 'fan', x: 3, y: 4.1, z: -4, r: 0, room: 'gym' })
gymPlaces.forEach((p, i) => (p.i = i))
export const GYM = {
  id: 'gym', rooms: [room('gym', 'Practice Room', -9, -9, 9, 9)],
  walls: [wall('x', -9, -9, 9, ['out', 'gym']), wall('x', 9, -9, 9, ['gym', 'out']), wall('z', -9, -9, 9, ['out', 'gym']), wall('z', 9, -9, 9, ['gym', 'out'])],
  fix: [], places: gymPlaces, stations: [[-1.5, -4], [1.5, -4.5], [0, -6], [-5, -1], [5.5, -2]].map(([x, z], i) => ({ i, role: 'guest', act: 'stand', room: 'gym', x, z, a: 0, y: 0 })),
  entries: [{ id: 'a', room: 'gym', x: 0, z: -8, inX: 0, inZ: -7 }], spawn: { x: 0, z: 5, a: PI }, food: [{ t: 'burger', x: 7, z: 7, room: 'gym' }], stands: [], floorY: () => 0, roomAt: (x, z) => (Math.abs(x) < 9 && Math.abs(z) < 9 ? 'gym' : ''), bounds: [-10, -10, 10, 10], alive: 5,
}
