// Infinity Tower as data: five floors of 30 x 22 m, one at a time, with a lift between them (lift.js).
// The floor plans are in TOWER_FLOORPLAN.svg. Lift, stairs and service lift are at the same place on
// every floor. normals = how many normal ragdolls belong to this floor; together they are 90.
import { doorsOf, floorOf, layoutKit, room, roomFinder, wallsOf } from '../geo.js'

const PI = Math.PI
const H = PI / 2
const d = (axis, at, c, w = 2.4) => [axis, at, c, w, 'door']
const g = (axis, at, c, w = 3) => [axis, at, c, w, 'glass', 0.1, 2.7]
const open = (axis, at, c, w) => [axis, at, c, w, 'open', 0, 5]
const LIFT = room('lift', 'Lift', -18.6, -1.8, -15, 1.8)
const IN_LIFT = { x: -16.8, z: 0.45, a: H }

// One floor: its rooms, openings, and a function that fills it
function floor(n, o, fill) {
  const rooms = [...o.rooms, LIFT]
  const walls = wallsOf(rooms, [...o.gaps, d('z', -15, 0), ['z', -15, 7, 2, 'backdoor', 0, 2.7], ['z', 15, -7, 2, 'backdoor', 0, 2.7]])
  const k = layoutKit()
  const extra = fill(k) ?? {}
  for (const s of o.stands ?? []) k.fx('stand', s.room, s.x, s.z, 0.95, 0.95, 0.85, 0, { weapon: s.id })
  const at = roomFinder(rooms)
  return {
    id: 'tower' + n, name: o.name, normals: o.normals, alive: 22, fewer: n > 1 ? 1 : 0, drop: n > 1, street: n === 1, rooms, sees: Object.fromEntries(rooms.map((r) => [r.id, rooms.filter((q) => q !== r).map((q) => q.id)])), walls, fix: k.fix, places: k.places, stations: k.stations, stands: o.stands ?? [], bounds: [-20, -12.5, 16.5, 12.5],
    raised: [], floorY: floorOf([]), roomAt: at, main: o.rooms[0].id, crowd: ['visitor'], doors: doorsOf(walls, o.lock?.room), lock: o.lock ?? null, chat: o.chat, music: '',
    entries: [{ id: 'stairs', room: at(-13.2, 7), x: -16.4, z: 7, inX: -13.2, inZ: 7 }, { id: 'service', room: at(13.2, -7), x: 16.2, z: -7, inX: 13.2, inZ: -7 }],
    spawn: o.spawn ?? IN_LIFT, late: IN_LIFT, food: o.food,
    machines: [{ id: 'liftbox', k: 'liftbox', room: at(-14, 1.8), x: -14.86, y: 1.4, z: 1.75, a: H, name: 'LIFT', in: [-16.8, 0], out: [-13.4, 0] }, ...o.machines],
    points: { ice: [], fire: [], flood: null, food: ['cakeslice', 'burgerprop'], ...o.points },
    ...extra,
  }
}
const talk = (st, role, room, x, z) => (st(role, 'talk', room, x - 0.55, z, H), st(role, 'talk', room, x + 0.55, z, -H))

// --- Floor 1: lobby and mail room, at street level --------------------------------------------------------
const F1 = floor(1, {
  name: 'LOBBY AND MAIL ROOM', normals: 15,
  rooms: [room('lobby', 'Lobby', -15, -3, 7, 11), room('mail', 'Mail Room', -15, -11, 3, -3), room('guard', 'Security Office', 3, -11, 15, -3), room('lounge', 'Lounge', 7, -3, 15, 11)],
  gaps: [d('x', -3, -10.5), d('z', 3, -7), d('x', -3, 9), open('z', 7, 4, 6), ['x', 11, -4, 3, 'entrance', 0, 3.1], g('x', 11, -11), g('x', 11, 2.6), g('x', 11, 11), g('z', 15, 5), g('x', -11, -5)],
  spawn: { x: -4, z: 8.8, a: PI }, stands: [{ id: 'hammer', room: 'guard', x: 4.2, z: -10.2 }],
  chat: { lobby: 'lobby', mail: 'store', guard: 'office', lounge: 'lobby' },
  food: [{ t: 'burger', x: 11, z: 1.4, room: 'lounge' }, { t: 'pie', x: -12.6, z: 3.8, room: 'lobby' }, { t: 'pizza', x: -12.4, z: -6.4, room: 'mail' }, { t: 'pancakes', x: 7, z: -5.6, room: 'guard' }, { t: 'icepop', x: 5, z: 9.4, room: 'lobby' }],
  machines: [
    { id: 'revolve', k: 'revolve', room: 'lobby', x: -4, y: 1.3, z: 10.6, a: PI, name: 'REVOLVING DOOR', in: [-4, 10.4], out: [-4, 9.2] },
    { id: 'belt', k: 'belt', room: 'mail', x: -5, y: 0.8, z: -6.6, a: PI, name: 'PARCEL BELT', area: [-8.5, -6.6, -1.5, -5.4] },
  ],
  points: { random: ['revolve', 'belt'], leaks: [-13, 0, 26, 9], visitor: [-4, 8], throwers: ['lobby', 'lounge'], burst: [[-10, 4], [-2, 6], [4, 0], [11, 7]] },
}, ({ fx, put, st }) => {
  fx('reception', 'lobby', -2, -1, 5, 1, 1.05), fx('belt', 'mail', -5, -6, 7, 1.2, 0.75), fx('scanner', 'mail', -0.7, -6, 1.6, 1.6, 1.7), fx('pigeonholes', 'mail', -12.6, -10.4, 3.4, 0.8, 2.1)
  fx('tdesk', 'guard', 9.4, -9.9, 4, 1, 0.82), fx('lockers', 'guard', 13.2, -3.55, 0.7, 2.8, 2, 1), fx('coffeebar', 'lounge', 14.2, -0.6, 0.9, 3.4, 1.1), fx('sofa', 'lounge', 8.3, 9.9, 2, 1, 0.9), fx('sofa', 'lounge', 11, 5.4, 2.4, 1, 0.9, 1)
  put('statue', 'lobby', 3.6, 0, 3.6, 0, { solid: true }), put('gate', 'lobby', -6.6, 0, 5.4, 0, { solid: true }), put('gate', 'lobby', -1.4, 0, 5.4, 0, { solid: true }), put('chandelier', 'lobby', -5, 3.6, 2.4)
  for (const [x, z] of [[-8.6, 5.4], [-10.2, 5.4], [0.6, 5.4], [2.2, 5.4], [-9.4, 1], [-9.4, -1]]) put('stanchion', 'lobby', x, 0, z)
  put('luggagetrolley', 'lobby', -7.6, 0, 9.8, H), put('suitcase', 'lobby', -7.8, 0.3, 9.8, 0.3), put('suitcase', 'lobby', -12.8, 0, 9.9, 0.4), put('suitcase', 'lobby', 5.6, 0, 8.2, 1)
  for (const [t, x] of [['monitor', -3.4], ['phone', -2.3], ['desklamp', -0.3], ['pckeys', -2.9], ['plant', -1.3]]) put(t, 'lobby', x, 1.05, -1, t === 'monitor' ? PI : 0)
  for (const [x, z] of [[-14.3, 3.4], [6.3, -2.3], [-14.3, 10.3], [6.3, 9.9], [-9.2, 10.3]]) put('plant', 'lobby', x, 0, z)
  put('officechair', 'lobby', -2.6, 0, -2), put('painting', 'lobby', -6, 2, -2.84, 0), put('painting', 'lobby', 3.6, 2, -2.84, 0), put('bin', 'lobby', 1.2, 0, 10.4), put('wetfloor', 'lobby', -11.4, 0, 6.8, 0.5)
  for (const [x, y, z, t] of [[-7.6, 0.75, -6, 'parcel'], [-5.8, 0.75, -6.1, 'parcel'], [-4, 0.75, -5.9, 'parcel'], [-2.6, 0.75, -6, 'box'], [-12.6, 0, -4.2, 'parcel'], [-13.2, 0, -4.3, 'parcel'], [-12.9, 0.4, -4.2, 'parcel'], [-7.4, 0, -10.2, 'box'], [-8.2, 0, -10.3, 'box'], [-7.8, 0.5, -10.2, 'parcel'], [2.2, 0, -4, 'parcel'], [1.6, 0, -3.9, 'box']]) put(t, 'mail', x, y, z, 0.2)
  for (const [x, z] of [[1.3, -10.2], [2.2, -10], [1.7, -9], [-9.6, -10.1]]) put('mailsack', 'mail', x, 0, z, 0.3)
  for (const x of [-13.9, -13, -12, -11.3]) put('parcel', 'mail', x, 1.5, -10.35), put('book', 'mail', x + 0.2, 1.02, -10.3, 0.4)
  put('handtruck', 'mail', -14.3, 0, -7.4, H), put('crate', 'mail', 0.9, 0, -3.8), put('trolley', 'mail', -11, 0, -8.4, 0), put('ladder', 'mail', 2.5, 0, -8.8, -H), put('extinguisher', 'mail', -14.6, 0, -3.5)
  for (const [t, x] of [['monitor', 8], ['monitor', 9], ['monitor', 10], ['phone', 10.9], ['desklamp', 7.6], ['pckeys', 9.1]]) put(t, 'guard', x, 0.82, t === 'pckeys' ? -9.6 : -9.95, 0)
  put('officechair', 'guard', 9.3, 0, -8.7, PI), put('officechair', 'guard', 7.6, 0, -8.5, 2.6), put('bin', 'guard', 12, 0, -10.4), put('extinguisher', 'guard', 3.5, 0, -4), put('chair', 'guard', 6, 0, -4, 0), put('painting', 'guard', 7, 2, -3.16, PI), put('coffeemachine', 'guard', 13.6, 0, -10.2)
  put('coffeemachine', 'lounge', 14.2, 1.1, 0.4, -H), put('coffeepot', 'lounge', 14.2, 1.1, -0.4), for4((i) => put('glass', 'lounge', 14.1, 1.1, -1 - i * 0.25)), put('cake', 'lounge', 14.2, 1.1, -1.9 - 0.1)
  for (const z of [-1.8, -0.6, 0.6]) put('stool', 'lounge', 13.2, 0, z)
  put('table', 'lounge', 9, 0, 6.6), put('book', 'lounge', 9.1, 0.78, 6.5, 0.3), put('glass', 'lounge', 8.8, 0.78, 6.8), put('lamp', 'lounge', 9, 3.3, 6.6), put('vending', 'lounge', 14.3, 0, 8.6, -H), put('plant', 'lounge', 14.3, 0, 2.4), put('cushion', 'lounge', 11, 0.5, 4.9, H), put('painting', 'lounge', 14.84, 2, 9.9, -H), put('luggagetrolley', 'lounge', 8.2, 0, -1.6)
  st('clerk', 'cashier', 'lobby', -3, -2, 0), st('clerk', 'cashier', 'lobby', -0.8, -2, 0), st('visitor', 'queue', 'lobby', -3, 0.4, PI), st('visitor', 'queue', 'lobby', -0.8, 0.4, PI), st('guard', 'stand', 'lobby', -6.6, 6.6, 0), st('guard', 'stand', 'lobby', -1.4, 6.6, 0)
  for (const [x, z] of [[-11, 2.4], [1.4, 2], [-10.8, 8.4], [5, 6.4], [0.4, 8.6], [-7.6, 0.4]]) talk(st, 'visitor', 'lobby', x, z)
  for (const [x, z] of [[-13, -9], [-8, -8.2], [-3, -8.4], [-9.6, -4.4], [0.6, -8.2], [-4.6, -4.2]]) st('courier', 'work', 'mail', x, z, 0)
  talk(st, 'courier', 'mail', -12.4, -5.4)
  st('guard', 'sit', 'guard', 9.3, -8.7, PI, { seat: 0.5 }), st('guard', 'sit', 'guard', 7.6, -8.5, 2.6, { seat: 0.5 }), talk(st, 'guard', 'guard', 11.6, -6.4), st('guard', 'stand', 'guard', 5, -8, H)
  for (const z of [-1.8, -0.6, 0.6]) st('visitor', 'sit', 'lounge', 13.2, z, H, { seat: 0.72 })
  st('clerk', 'work', 'lounge', 12.2, -2.2, H), st('visitor', 'sit', 'lounge', 11, 5.8, H, { seat: 0.5 }), st('visitor', 'sit', 'lounge', 8.3, 9.7, PI, { seat: 0.5 }), talk(st, 'visitor', 'lounge', 10.4, 8.4), talk(st, 'visitor', 'lounge', 9.6, 2.4)
})
function for4(f) {
  for (let i = 0; i < 4; i++) f(i)
}

// --- Floor 2: open office ----------------------------------------------------------------------------------
const F2 = floor(2, {
  name: 'OPEN OFFICE', normals: 17,
  rooms: [room('office', 'Open Office', -15, -11, 5, 5), room('it', 'IT Corner', 5, -11, 15, -1), room('meeting', 'Meeting Room', 5, -1, 15, 11), room('print', 'Print and Coffee', -15, 5, 5, 11)],
  gaps: [d('z', 5, -6), d('x', -1, 9), d('z', 5, 8), d('x', 5, -10), d('x', 5, 1), d('z', 5, 2), g('x', -11, -9, 4), g('x', -11, -1, 4), g('z', 15, 5), g('x', 11, 10.5), g('x', 11, -7)],
  stands: [{ id: 'spikedclub', room: 'it', x: 14, z: -10 }], chat: { office: 'office', it: 'it', meeting: 'office', print: 'office' },
  food: [{ t: 'pizza', x: -6.6, z: -3.8, room: 'office' }, { t: 'pancakes', x: -13, z: 2.8, room: 'office' }, { t: 'burger', x: 6.4, z: -8.2, room: 'it' }, { t: 'pie', x: 13.6, z: 0.6, room: 'meeting' }, { t: 'icepop', x: -4.6, z: 7.4, room: 'print' }],
  machines: [{ id: 'copier', k: 'copier', room: 'print', x: -2.6, y: 1, z: 9.7, a: PI, name: 'COPIER', out: [-2.6, 8.4] }, { id: 'fuse', k: 'fuse', room: 'it', x: 6, y: 1.5, z: -1.16, a: PI, name: 'FUSE BOX' }],
  points: { random: [], leaks: [-13, -9, 26, 18], visitor: [-12, 0], throwers: ['office', 'meeting', 'print'], burst: [[-6.5, -4], [-12, 2], [2, -2], [8, 2]] },
}, ({ fx, put, st }) => {
  fx('itdesk', 'it', 8, -10, 4, 1.1, 0.82), fx('rack', 'it', 14.4, -3, 0.8, 2.8, 2.2), fx('meetingtable', 'meeting', 10.2, 5, 2.8, 4.8, 0.78), fx('screen', 'meeting', 5.35, 5, 0.25, 2.4, 2.3), fx('coffeebar', 'print', 2.4, 10.45, 0.8, 3.6, 1.1, 1), fx('pigeonholes', 'print', -12.4, 10.45, 3.2, 0.8, 1.6, 2)
  put('copier', 'print', -2.6, 0, 10.2, PI), put('copier', 'office', 3.9, 0, 3.9, PI)
  let n = 0
  for (const x of [-10, -3]) for (const z of [-7.2, -0.8]) {
    fx('desks', 'office', x, z, 3.5, 1.5, 0.76)
    put('cubewall', 'office', x, 0, z, 0, { solid: true })
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      const [a, b] = [x + s * 0.9, z + t * 0.4]
      put(n % 3 ? 'monitor' : 'laptop', 'office', a, 0.76, b, t > 0 ? 0 : PI)
      put('pckeys', 'office', a, 0.76, b + t * 0.28, t > 0 ? 0 : PI)
      put(['stapler', 'phone', 'glass', 'desklamp', 'stapler', 'trophy', 'book', 'stapler'][n % 8], 'office', a + 0.55, 0.76, b)
      put('officechair', 'office', a, 0, z + t * 1.35, t > 0 ? PI : 0)
      st('office', 'sit', 'office', a, z + t * 1.3, t > 0 ? PI : 0, { seat: 0.5 })
      n++
    }
  }
  put('watercooler', 'office', -14.4, 0, 4.2, H), put('watercooler', 'office', 4.3, 0, -3.6, -H), put('plant', 'office', 4.2, 0, -10.2), put('plant', 'office', -14.3, 0, -10.3), put('plant', 'office', -6.5, 0, 4.3), put('bin', 'office', -6.5, 0, -7.2), put('bin', 'office', -12.6, 0, -0.8), put('drawer', 'office', -14.6, 0.1, -4, H), put('drawer', 'office', -14.6, 0.1, -4.6, H), put('painting', 'office', -4.5, 2, 4.84, PI), put('golfclub', 'office', -14.6, 0, -8.6, H), put('extinguisher', 'office', 4.6, 0, -1.6)
  for (const [t, x] of [['monitor', 6.9], ['laptop', 7.9], ['monitor', 9], ['pckeys', 7.1], ['phone', 9.7], ['desklamp', 6.3]]) put(t, 'it', x, 0.82, t === 'pckeys' ? -9.7 : -10.05, 0)
  for (const [t, y, z] of [['monitor', 1, -2.4], ['laptop', 1, -3.1], ['pckeys', 1.6, -3.6], ['laptop', 1.6, -2.6], ['pckeys', 1, -3.8], ['battery', 0.45, -3]]) put(t, 'it', 14.4, y, z, -H)
  put('officechair', 'it', 7.8, 0, -8.8, PI), put('cable', 'it', 12, 0, -10.4), put('cable', 'it', 5.5, 0, -3), put('box', 'it', 11.4, 0, -10.3, 0.2), put('box', 'it', 11.5, 0.5, -10.3, 0.4), put('serverunit', 'it', 12.8, 0, -1.7, 0.3), put('serverunit', 'it', 12.8, 0.25, -1.7, 0.2), put('bin', 'it', 5.6, 0, -10.4), put('fan', 'it', 10, 4.1, -5)
  for (const z of [3.2, 4.5, 5.8]) for (const s of [-1, 1]) put('officechair', 'meeting', 10.2 + s * 1.95, 0, z, s > 0 ? -H : H), st('office', 'sit', 'meeting', 10.2 + s * 1.9, z, s > 0 ? -H : H, { seat: 0.5 })
  for (const [t, x, z] of [['laptop', 9.4, 3.3], ['laptop', 11, 4.6], ['phone', 10.2, 5], ['glass', 9.3, 4.8], ['glass', 11, 6], ['book', 9.4, 6.1], ['stapler', 10.3, 3.4], ['coffeepot', 10.2, 6.4]]) put(t, 'meeting', x, 0.78, z, x < 10 ? H : -H)
  put('whiteboard', 'meeting', 13, 1, -0.82, 0), put('plant', 'meeting', 14.3, 0, 10.2), put('plant', 'meeting', 5.8, 0, 10.3), put('projector', 'meeting', 8, 3.7, 5, -H), put('trophy', 'meeting', 14.5, 0, 8.6), put('lamp', 'meeting', 10.2, 3.3, 5)
  put('coffeemachine', 'print', 1.4, 1.1, 10.45, PI), put('coffeemachine', 'print', 2.1, 1.1, 10.45, PI), put('coffeepot', 'print', 2.8, 1.1, 10.4), put('microwave', 'print', 3.6, 1.1, 10.45, PI), for4((i) => put('glass', 'print', 2.5 + i * 0.16, 1.1, 10.2))
  for (const x of [-13.5, -12.8, -12, -11.3]) put('book', 'print', x, 1.02, 10.4), put('box', 'print', x, 0, 9.5, 0.1 * x)
  put('vending', 'print', -14.3, 0, 8.9, H), put('bin', 'print', -4, 0, 10.5), put('table', 'print', 0.4, 0, 7), put('chair', 'print', -0.6, 0, 7, H), put('chair', 'print', 1.4, 0, 7, -H), put('cakeslice', 'print', 0.5, 0.78, 6.9), put('glass', 'print', 0.1, 0.78, 7.2), put('wetfloor', 'print', -7.4, 0, 9, 0.7), put('mop', 'print', -14.6, 0, 5.6), put('bucket', 'print', -14.2, 0, 5.8), put('stapler', 'print', -2, 1.05, 10.3), put('watercooler', 'print', 4.4, 0, 5.6, -H)
  st('geek', 'sit', 'it', 7.8, -8.8, PI, { seat: 0.5 }), talk(st, 'geek', 'it', 11.6, -7.6), st('geek', 'work', 'it', 13.4, -3, H), st('geek', 'work', 'it', 9.4, -3.2, 0), st('geek', 'stand', 'it', 7, -4.4, H)
  st('office', 'stand', 'meeting', 7, 5, -H), talk(st, 'office', 'meeting', 12.8, 9), talk(st, 'office', 'meeting', 8, 1)
  for (const [x, z] of [[-6.5, -5], [-6.5, 2.4], [1.4, -4.4], [-12.6, 4], [2.6, 2.6], [1.2, -8.8]]) talk(st, 'office', 'office', x, z)
  talk(st, 'office', 'print', -9, 7.4), st('office', 'queue', 'print', -2.6, 8.6, 0), st('office', 'sit', 'print', -0.5, 7, H, { seat: 0.5 }), st('office', 'sit', 'print', 1.3, 7, -H, { seat: 0.5 }), st('office', 'work', 'print', 2.2, 9.5, 0)
})

// --- Floor 3: data centre ------------------------------------------------------------------------------------
const F3 = floor(3, {
  name: 'DATA CENTRE', normals: 18,
  rooms: [room('ops', 'Control Room', -15, -5, -5, 11), room('servers', 'Server Hall', -5, -5, 15, 11), room('cool', 'Cooling Room', -15, -11, 1, -5), room('power', 'Battery Room', 1, -11, 15, -5)],
  gaps: [d('x', -5, -10), d('x', -5, -2), d('z', 1, -8), d('x', -5, 10), d('z', -5, 0.6), d('z', -5, 8), g('x', 11, 0), g('x', 11, 9), g('z', 15, 5), g('x', 11, -10), g('x', -11, 8)],
  stands: [{ id: 'freezeray', room: 'ops', x: -14, z: 10 }], chat: { ops: 'it', servers: 'it', cool: 'freezer', power: 'it' },
  lock: { room: 'cool', kind: 'cold', near: (x) => (x < -5 ? 'dial1' : 'dial2'), out: { x: -10, z: -2.6, r: 1 } },
  food: [{ t: 'pizza', x: -12.6, z: 6.6, room: 'ops' }, { t: 'burger', x: 12.6, z: 8.2, room: 'servers' }, { t: 'pancakes', x: 4.4, z: -2.6, room: 'servers' }, { t: 'icepop', x: -7.6, z: -7, room: 'cool' }, { t: 'pie', x: 12.4, z: -6.4, room: 'power' }],
  machines: [
    { id: 'dial1', k: 'dial', room: 'ops', x: -12.4, y: 1.4, z: -4.84, a: 0, name: 'COLD DIAL' }, { id: 'dial2', k: 'dial', room: 'servers', x: 0.4, y: 1.4, z: -4.84, a: 0, name: 'COLD DIAL' },
    { id: 'fuse', k: 'fuse', room: 'power', x: 11.6, y: 1.5, z: -10.84, a: 0, name: 'MAIN SWITCH' },
  ],
  points: { random: [], leaks: [-13, -3, 26, 13], visitor: [-12, 0], throwers: ['servers', 'ops'], burst: [[-10, 0.6], [2, -1.6], [10, -1.6], [5, 8]], ice: [[-10, -3.6], [-2, -3.4], [2.6, -8]] },
}, ({ fx, put, st }) => {
  fx('console', 'ops', -9, 4.3, 1.2, 4, 0.95), fx('wallscreens', 'ops', -5.3, 4.3, 0.2, 4.6, 2.9), fx('dock', 'ops', -14.2, -4, 1.2, 1.2, 0.3, 0, { solid: false })
  for (const x of [-12.4, -4.4]) fx('cooler', 'cool', x, -10.4, 4, 0.9, 2.1)
  fx('batteryrack', 'power', 3.8, -10.4, 3.6, 0.8, 1.9)
  for (const x of [0, 2.9, 5.8, 8.7]) for (const z of [1.8, 3.9]) put('serverrack', 'servers', x, 0, z, 0, { solid: true })
  for (const x of [-3.6, 13.9]) for (const z of [-3.6, 1.9]) if (x > 0 || z < 0) put('serverrack', 'servers', x, 0, z, 0, { solid: true })
  for (const z of [3, 4.3, 5.6]) put('monitor', 'ops', -8.9, 0.95, z, -H), put('pckeys', 'ops', -9.3, 0.95, z, -H), put('officechair', 'ops', -10.5, 0, z, H), st('geek', 'sit', 'ops', -10.45, z, H, { seat: 0.5 })
  put('phone', 'ops', -9, 0.95, 2.5), put('coffeepot', 'ops', -9, 0.95, 6.2), put('laptop', 'ops', -9.2, 0.95, 3.6, -H), put('stapler', 'ops', -9, 0.95, 5)
  for (const [x, z] of [[-14.2, -4], [-12.9, -3.9], [6.4, 9.8], [12.6, -2.4], [-3.6, 9.9]]) put('robot', x < -5 ? 'ops' : 'servers', x, 0, z, 0.4)
  for (const [x, z] of [[-6.2, 9.8], [-6.8, 9.9], [11.6, 10.1], [2, 10.2], [2.6, 10.1]]) put('drone', x < -5 ? 'ops' : 'servers', x, 0, z, 0.5)
  for (const [x, z] of [[-14.3, -6], [-13.7, -5.9], [-14.2, -6.9], [-7.8, -10], [-7.3, -10.1], [0.2, -6], [-0.2, -10.2], [-11, -6]]) put('coolant', 'cool', x, 0, z)
  for (const x of [-9, -6.4]) put('iceblock', 'cool', x, 0, -5.9, 0.2), put('icicle', 'cool', x, 4.35, -9)
  put('icicle', 'cool', -12, 4.35, -7.6), put('icicle', 'cool', -3.4, 4.35, -7.4), put('crate', 'cool', -1.2, 0, -10, 0.2), put('handtruck', 'cool', 0.5, 0, -6.6, -H), put('extinguisher', 'cool', -14.6, 0, -9.4), put('pipe', 'cool', -8.4, 1.6, -10.7), put('pipe', 'cool', -14.7, 1.6, -8)
  for (const [x, y] of [[2.5, 1], [3.3, 1], [4.1, 1], [4.9, 1], [2.9, 1.5], [4.5, 1.5], [3.7, 0.5]]) put('battery', 'power', x, y, -10.35)
  for (const [x, z] of [[13.6, -10.1], [14.2, -9.6], [14.3, -5.7], [6.4, -5.6]]) put('battery', 'power', x, 0, z)
  put('cable', 'power', 14.3, 0, -10.4), put('cable', 'power', 7, 0, -10.3), put('cable', 'power', 1.6, 0, -6), put('barrel', 'power', 13.3, 0, -5.8), put('barrel', 'power', 2, 0, -10.2), put('ladder', 'power', 8.2, 0, -5.4, PI), put('box', 'power', 7.4, 0, -5.8, 0.3), put('wetfloor', 'power', 4.4, 0, -6.2, 0.4), put('lamp', 'power', 8, 3.3, -8)
  for (const [x, z] of [[13.6, 10.1], [14.2, 10.2], [-4.3, 5.6], [-4.3, 5]]) put('serverunit', 'servers', x, 0, z, 0.2), put('serverunit', 'servers', x, 0.25, z, 0.5)
  for (const [x, z] of [[-4, 10.2], [11, 2.2], [11.6, 6.6], [4.4, -4.5]]) put('cable', 'servers', x, 0, z)
  for (const [x, z, r] of [[-9, 5.4, 0], [-8.8, 2.3, 1]]) put('floppy', 'ops', x, 0.95, z, r)
  for (const [x, z] of [[11.5, 9.1], [2.4, 9.4]]) put('floppy', 'servers', x, x > 9 ? 0.97 : 0, z, 0.6)
  put('ladder', 'servers', 12, 0, -4.7), put('extinguisher', 'servers', -4.6, 0, -1.4), put('fan', 'servers', 4.4, 4.1, -2), put('fan', 'servers', 4.4, 4.1, 8), put('trolley', 'servers', 11.6, 0, 9.4, 0.2), put('laptop', 'servers', 11.6, 0.97, 9.4), put('box', 'servers', -3.2, 0, 2, 0.1), put('bin', 'servers', -4.5, 0, 3), put('plant', 'ops', -14.3, 0, 4.6), put('vending', 'ops', -14.3, 0, 2.9, H), put('bin', 'ops', -5.6, 0, -4.4), put('watercooler', 'ops', -5.6, 0, 10.3, PI), put('book', 'ops', -9, 0.95, 2.9), put('wetfloor', 'ops', -7, 0, 0.4, 0.4)
  for (const [x, z] of [[-12, 1.6], [-7, -2.6], [-12.4, 8.8], [-7, 7.4]]) talk(st, 'geek', 'ops', x, z)
  for (const [x, z] of [[1.4, 2], [4.3, 3.6], [7.2, 2.4], [-2.4, 3.4], [10.4, 4.4]]) st('geek', 'work', 'servers', x, z, H)
  for (const [x, z] of [[-1.6, -2.4], [6.4, -2.4], [10.4, -3], [0.4, 8], [7.6, 7.4], [12.4, 4.6]]) talk(st, 'geek', 'servers', x, z)
  for (const [x, z, a] of [[-12.4, -9, PI], [-9, -7.6, 0], [-4.4, -9, PI], [-3, -6.6, H]]) st('worker', 'work', 'cool', x, z, a)
  for (const [x, z, a] of [[3, -9.2, PI], [5, -9.2, PI], [11.6, -9.4, PI], [9, -6.6, 0], [13, -8.4, -H]]) st('worker', 'work', 'power', x, z, a)
})

// --- Floor 4: hotel and spa ---------------------------------------------------------------------------------
const F4 = floor(4, {
  name: 'SKY HOTEL AND SPA', normals: 18,
  rooms: [room('foyer', 'Hotel Hall', -15, -3, 5, 4), room('suite', 'Sky Suite', -15, 4, 5, 11), room('steam', 'Steam Room', -15, -11, -3, -3), room('massage', 'Massage Room', -3, -11, 15, -3), room('pool', 'Spa Pool', 5, -3, 15, 11)],
  gaps: [d('x', -3, -9), d('z', -3, -7), d('x', -3, 1), d('x', -3, 10), d('z', 5, 0.4, 3), d('x', 4, -10), d('z', 5, 7.4), g('x', 11, -10), g('x', 11, -1), g('x', 11, 10), g('z', 15, 4), g('x', -11, 4)],
  chat: { foyer: 'hotel', suite: 'hotel', steam: 'spa', massage: 'spa', pool: 'spa' },
  lock: { room: 'steam', kind: 'steam', near: (x) => (x < -3 ? 'dial1' : 'dial2'), out: { x: -9, z: -1, r: 1 } },
  food: [{ t: 'burger', x: 2.6, z: 1.4, room: 'foyer' }, { t: 'pancakes', x: -8.2, z: 8.6, room: 'suite' }, { t: 'icepop', x: 13.8, z: 9.4, room: 'pool' }, { t: 'pie', x: 11.6, z: -5, room: 'massage' }, { t: 'pizza', x: -13.4, z: -4.6, room: 'steam' }],
  machines: [
    { id: 'dial1', k: 'dial', room: 'foyer', x: -6.6, y: 1.4, z: -2.84, a: 0, name: 'STEAM TAP' }, { id: 'dial2', k: 'dial', room: 'massage', x: -2.84, y: 1.4, z: -4.6, a: H, name: 'STEAM TAP' },
    { id: 'pool', k: 'pool', room: 'pool', x: 7.7, y: 1.1, z: 4, a: -H, name: 'SPA POOL', in: [9, 4], out: [6.6, 4] },
  ],
  points: { random: [], leaks: [-13, -2, 26, 12], visitor: [-12, 0], throwers: ['foyer', 'pool', 'suite'], burst: [[-10, 1], [0, 0], [6.4, -1], [7, 9]] },
}, ({ fx, put, st }) => {
  fx('reception', 'foyer', -3, 2.9, 3.6, 0.9, 1.05, 2), fx('wardrobe', 'suite', -2, 4.6, 3, 0.8, 2.2), fx('sofa', 'suite', -13.6, 10.3, 2, 0.9, 0.9), fx('hotbench', 'steam', -9, -10.5, 8, 0.8, 0.9), fx('massagebed', 'massage', 3.6, -7.2, 2.2, 0.9, 0.75), fx('massagebed', 'massage', 8, -7.2, 2.2, 0.9, 0.75), fx('stoneoven', 'massage', 14.2, -3.9, 1.2, 1.2, 1.1), fx('spapool', 'pool', 10.2, 4, 5, 6, 0.5)
  fx('bedframe', 'suite', -5.5, 9.6, 2.2, 2.4, 0.3), fx('bedframe', 'suite', 2.6, 9.6, 2.2, 2.4, 0.3)
  for (const x of [-5.5, 2.6]) put('mattress', 'suite', x, 0.3, 9.6), put('pillow', 'suite', x - 0.5, 0.56, 10.4), put('pillow', 'suite', x + 0.5, 0.56, 10.4), put('pillow', 'suite', x, 0.56, 9, 0.5), put('desklamp', 'suite', x + 1.5, 0, 10.5)
  put('luggagetrolley', 'foyer', -14, 0, 3.1, H), put('suitcase', 'foyer', -14, 0.3, 3.1, 0.2), put('luggagetrolley', 'foyer', 3.6, 0, -2.2, 0)
  for (const [x, z, r] of [[-12.4, 3.2, 0.5], [-12, 2.8, 1], [0.4, 2.8, 0.2], [0.9, 3.2, 0.8], [-7.2, 2.9, 0.3]]) put('suitcase', x > 9 ? 'pool' : 'foyer', x, 0, z, r)
  for (const [x, z] of [[-12.2, 5.2], [-0.2, 10.2], [-8.6, 10.3]]) put('suitcase', 'suite', x, 0, z, 0.6)
  for (const [t, x] of [['phone', -3.8], ['dome', -2.2], ['desklamp', -4.5], ['monitor', -3.1], ['book', -1.6]]) put(t, 'foyer', x, 1.05, 2.9, t === 'monitor' ? 0 : 0.3)
  for (const [x, z] of [[-14.3, -2.3], [4.3, 3.3], [-5, -2.4]]) put('plant', 'foyer', x, 0, z)
  put('painting', 'foyer', -12, 2, -2.84, 0), put('painting', 'foyer', -5, 2, 3.84, PI), put('chandelier', 'foyer', -5, 3.6, 0), put('vending', 'foyer', 2.8, 0, 3.4, PI), put('stanchion', 'foyer', -5.4, 0, 1.4), put('stanchion', 'foyer', -0.8, 0, 1.4), put('bin', 'foyer', -7.9, 0, -2.5)
  put('trolley', 'suite', -9, 0, 6.2, H), put('dome', 'suite', -9.3, 0.97, 6.2), put('dome', 'suite', -8.7, 0.97, 6.2), put('champagne', 'suite', -9, 0.97, 6.4), put('champagne', 'suite', -3.6, 0, 10.5), put('champagne', 'suite', 0.9, 0, 10.5), put('glass', 'suite', -9.1, 0.97, 6)
  put('table', 'suite', -11.6, 0, 8.4), put('chair', 'suite', -12.7, 0, 8.4, H), put('chair', 'suite', -10.5, 0, 8.4, -H), put('plate', 'suite', -11.8, 0.78, 8.3), put('cake', 'suite', -11.4, 0.78, 8.6), put('painting', 'suite', 1.6, 2, 4.16, 0), put('mirror', 'suite', -6, 1.6, 4.16, 0), put('plant', 'suite', 4.3, 0, 10.4), put('bathbomb', 'suite', -1, 1.02, 5.2), put('cushion', 'suite', -13.9, 0.5, 10.1, PI), put('lamp', 'suite', -11.6, 3.3, 8.4)
  for (const x of [-12.2, -10.4, -8.2, -6.2]) put('hotstone', 'steam', x, 0.9, -10.4), put('bucket', 'steam', x + 0.9, 0, -9.7)
  for (const [x, z] of [[-14.2, -7], [-3.8, -10.2]]) put('hotstone', 'steam', x, 0, z), put('soap', 'steam', x + 0.3, 0, z)
  put('broom', 'steam', -14.6, 0, -10.4), put('plant', 'steam', -14.3, 0, -3.7), put('bathbomb', 'steam', -3.6, 0, -4), put('bathbomb', 'steam', -3.6, 0, -4.3), put('pillow', 'steam', -11.3, 0.9, -10.4), put('woodstool', 'steam', -7, 0, -7.2), put('woodstool', 'steam', -11, 0, -7.2)
  for (const x of [3, 7.4]) put('pillow', 'massage', x, 0.75, -7.2, H), put('hotstone', 'massage', x + 0.9, 0.75, -7.1)
  for (const [y, x] of [[1.1, 14], [1.1, 14.3], [1.1, 14.1]]) put('hotstone', 'massage', x, y, -3.9 + (x - 14.1))
  for (const [x, z] of [[5.8, -10.3], [6.3, -10.3], [6.8, -10.2], [-2.4, -10.3]]) put('bathbomb', 'massage', x, 0, z)
  put('soap', 'massage', 1, 0, -10.4), put('soap', 'massage', 1.3, 0, -10.3), put('plant', 'massage', 14.3, 0, -10.3), put('plant', 'massage', -2.3, 0, -3.7), put('mirror', 'massage', 12, 1.7, -10.84, 0), put('sink', 'massage', 12, 0.72, -10.6, 0), put('champagne', 'massage', 10.4, 0, -10.4), put('speaker', 'massage', 13.2, 0, -10.2, 0), put('trolley', 'massage', 5.8, 0, -5, 0), put('soap', 'massage', 5.8, 0.97, -4.8), put('lamp', 'massage', 6, 3.3, -7.2)
  for (const [x, z] of [[6.4, 9.8], [8.6, 10.2], [13.8, -1], [8.6, 4.6]]) put('flamingo', 'pool', x, x === 8.6 && z < 5 ? 0.5 : 0, z, 0.5)
  for (const [x, z] of [[6.2, -1.9], [8, -2], [14, 1.4], [14, 6.8]]) put('lounger', 'pool', x, 0, z, x > 13 ? 0 : 0.1)
  for (const z of [1.6, 6.3]) put('bathbomb', 'pool', 7.2, 0, z), put('soap', 'pool', 13.2, 0, z)
  put('champagne', 'pool', 7.2, 0, -2.2), put('champagne', 'pool', 13.8, 0, 8), put('speaker', 'pool', 14.4, 0, -2.4, -H), put('bin', 'pool', 5.6, 0, 10.4), put('mop', 'pool', 5.3, 0, -2.4, H), put('wetfloor', 'pool', 7, 0, 8.4, 0.6), put('plant', 'pool', 14.3, 0, 10.3), put('toiletroll', 'pool', 12.6, 0, 9.9), put('extinguisher', 'pool', 14.6, 0, -0.1)
  st('porter', 'cashier', 'foyer', -3.6, 3.65, PI), st('porter', 'cashier', 'foyer', -2, 3.65, PI), st('tourist', 'queue', 'foyer', -3.6, 1.6, 0), st('tourist', 'queue', 'foyer', -2, 1.6, 0), st('porter', 'work', 'foyer', -12.8, 2, 0), st('porter', 'stand', 'foyer', 3.9, -0.6, -H)
  for (const [x, z] of [[-11, 0.4], [-7.4, 0.6], [1.6, -0.6], [-1, -1.8]]) talk(st, 'tourist', 'foyer', x, z)
  for (const [x, z] of [[-4, 7], [0.4, 7], [-13, 6.4]]) talk(st, 'tourist', 'suite', x, z)
  st('tourist', 'sit', 'suite', -12.6, 8.4, H, { seat: 0.5 }), st('tourist', 'sit', 'suite', -10.6, 8.4, -H, { seat: 0.5 }), st('tourist', 'sit', 'suite', -13.6, 10.1, PI, { seat: 0.5 }), st('porter', 'work', 'suite', -7.6, 6.2, -H)
  for (const x of [-12.4, -10.8, -9.2, -7.6, -6]) st('bather', 'sit', 'steam', x, -10.2, 0, { seat: 0.85 })
  talk(st, 'bather', 'steam', -9, -6)
  st('masseur', 'work', 'massage', 3.6, -6.2, PI), st('masseur', 'work', 'massage', 8, -6.2, PI), st('masseur', 'work', 'massage', 13, -4.6, H), talk(st, 'bather', 'massage', 11, -8), st('bather', 'stand', 'massage', 0.4, -9, 0)
  for (const [x, z, a] of [[6.6, 2, H], [6.6, 6, H], [10, -1, 0], [11.8, -1, 0], [10.2, 8.4, PI], [12, 8.8, PI]]) st('bather', 'dance', 'pool', x, z, a)
  talk(st, 'bather', 'pool', 7.6, 8.8)
})

// --- Floor 5: penthouse and roof ------------------------------------------------------------------------------
const F5 = floor(5, {
  name: 'PENTHOUSE AND ROOF', normals: 22,
  rooms: [room('living', 'Penthouse', -15, -3, 1, 11), room('study', "Tycoon's Office", -15, -11, 1, -3), room('roof', 'Helicopter Roof', 1, -11, 15, 3, { sky: true }), room('deck', 'Roof Bar', 1, 3, 15, 11, { sky: true })],
  gaps: [d('x', -3, -10), d('z', 1, -7), d('z', 1, 0), d('z', 1, 7), g('x', 11, -10), g('x', 11, -4), g('x', -11, 6), g('z', 15, -1), g('x', 11, 8), g('z', 15, 7), open('x', 3, 8, 8)],
  stands: [{ id: 'flamethrower', room: 'roof', x: 2.2, z: -10 }], chat: { living: 'rich', study: 'rich', roof: 'rich', deck: 'rich' },
  food: [{ t: 'burger', x: 11, z: 9.4, room: 'deck' }, { t: 'pie', x: -12.6, z: 4.4, room: 'living' }, { t: 'pizza', x: -3.6, z: -9, room: 'study' }, { t: 'pancakes', x: 12.8, z: -3.4, room: 'roof' }, { t: 'icepop', x: 3, z: 5, room: 'deck' }, { t: 'burger', x: -1.4, z: 9.6, room: 'living' }],
  machines: [
    { id: 'winlift', k: 'winlift', room: 'study', x: -4.4, y: 1.5, z: -10.84, a: 0, name: 'WINDOW LIFT', in: [-7, -12], out: [-7, -10] },
    { id: 'heli', k: 'heli', room: 'roof', x: 7.4, y: 1.2, z: -5, a: -H, name: 'HELICOPTER', at: [8.6, -5], rooms: ['roof', 'deck'] },
  ],
  points: { random: ['heli', 'winlift'], leaks: [-13, -2, 27, 12], visitor: [-12, 0], throwers: ['deck', 'living', 'roof'], burst: [[-10, 2], [-4, 8], [4, 1], [9, 7]] },
}, ({ fx, put, st }) => {
  fx('sofa', 'living', -7, 5.4, 4, 1.1, 0.9, 2), fx('bar', 'living', -3.4, -2.35, 4, 0.8, 1.1), fx('fishtank', 'living', -13.9, 10.3, 1.8, 0.8, 1.5), fx('desk', 'study', -7, -7.6, 3.4, 1.3, 0.82), fx('goldshelf', 'study', -1.2, -10.5, 2.4, 0.7, 2.2), fx('helicopter', 'roof', 8.6, -5, 2.4, 5, 2.3), fx('bar', 'deck', 13, 3.9, 3, 0.8, 1.1, 2), fx('windowlift', 'study', -7, -12.1, 3.4, 1.5, 0.2, 0, { solid: false })
  put('giantsafe', 'study', -14, 0, -9.9, 0, { solid: true }), put('satdish', 'roof', 13.6, 0, -9.8, 0, { solid: true }), put('chandelier', 'living', -7, 3.6, 1.6), put('chandelier', 'study', -7, 3.6, -5.4)
  for (const [y, x] of [[0.1, -2], [0.1, -1.4], [0.1, -0.7], [0.75, -1.8], [0.75, -1.1], [0.75, -0.5], [1.4, -1.6], [1.4, -0.9]]) put('goldbar', 'study', x, y, -10.45)
  put('goldbar', 'study', -12.6, 0, -10.3, 0.3), put('goldbar', 'study', -12.6, 0.13, -10.3, 0.5), put('goldbar', 'living', -5.6, 0, 7.4), put('goldbar', 'roof', 2, 0, -3)
  for (const [t, x, z] of [['monitor', -7.9, -7.8], ['phone', -6.2, -7.3], ['desklamp', -5.7, -7.9], ['trophy', -8.4, -7.3], ['globe', -6.8, -7.9], ['laptop', -7.2, -7.2], ['stapler', -7.8, -7.1]]) put(t, 'study', x, 0.82, z, 0.2)
  put('officechair', 'study', -7, 0, -8.9), put('chair', 'study', -7.9, 0, -6.1, PI), put('chair', 'study', -6.1, 0, -6.1, PI), put('golfclub', 'study', -14.6, 0, -6, H), put('golfclub', 'study', -14.6, 0, -6.4, H), put('painting', 'study', -14.84, 2, -4.4, H), put('painting', 'study', -3, 2, -3.16, PI), put('plant', 'study', 0.3, 0, -3.8), put('plant', 'study', -14.3, 0, -3.7), put('statue', 'study', -11, 0, -5, 0, { solid: true }), put('trophy', 'study', -1.9, 1.4, -10.4)
  for (const [t, x] of [['champagne', -4.8], ['champagne', -4.5], ['glass', -4], ['glass', -3.8], ['champagne', -3.2], ['cake', -2.4], ['dome', -1.8]]) put(t, 'living', x, 1.1, -2.35)
  for (const x of [-4.8, -3.6, -2.4]) put('stool', 'living', x, 0, -1.3)
  put('cushion', 'living', -8.4, 0.5, 5.3, PI), put('cushion', 'living', -5.6, 0.5, 5.3, PI), put('pillow', 'living', -7, 0.5, 5.3), put('table', 'living', -7, 0, 3.4), put('champagne', 'living', -7.1, 0.78, 3.3), put('glass', 'living', -6.7, 0.78, 3.6), put('book', 'living', -7.4, 0.78, 3.6), put('lamp', 'living', -12.4, 3.3, 8), put('speaker', 'living', -14.3, 0, 3, H), put('grandpiano', 'living', -12.2, 0, 7.6, H, { solid: true }), put('woodstool', 'living', -10.6, 0, 7.6)
  for (const [x, z] of [[-14.3, -2.3], [0.3, 10.3], [-7.4, 10.3]]) put('plant', 'living', x, 0, z)
  put('painting', 'living', -12.6, 2, -2.84, 0), put('painting', 'living', 0.84, 2, 3.4, -H), put('mirror', 'living', 0.84, 1.7, 4.6, -H), put('luggagetrolley', 'living', -0.6, 0, 1.9, 0), put('suitcase', 'living', -0.6, 0.3, 1.9), put('trophy', 'living', -13.9, 1.5, 10.3), put('drone', 'living', -1.6, 0, 9.8), put('bin', 'living', -0.2, 0, -2.4), put('flamingo', 'living', -2, 0, 4.8)
  for (const [x, z] of [[4.4, -9.8], [5.2, -9.9], [12.2, 0.6], [3.6, 1.8]]) put('drone', 'roof', x, 0, z, 0.4)
  for (const [x, z] of [[1.8, -4.6], [14.2, -4.6], [5.6, 2]]) put('patioheater', 'roof', x, 0, z)
  for (const [t, x, z] of [['crate', 11.8, -10.1], ['crate', 11.1, -10.2], ['barrel', 6.8, -10.2], ['barrel', 14.2, 1.6], ['ladder', 1.5, -8.9], ['suitcase', 6.6, -7.6], ['suitcase', 6.5, -7.1], ['extinguisher', 1.4, 1.6], ['box', 12.6, -6.4], ['gasbottle', 10.8, -1.4], ['gasbottle', 10.8, -8.4], ['cable', 12.4, -9.4], ['plant', 14.3, 2.3]]) put(t, 'roof', x, 0, z, 0.3)
  for (const [x, z] of [[3, 9.4], [5, 9.4], [10.8, 7.2], [12.2, 9.6]]) put('lounger', 'deck', x, 0, z, 0)
  for (const [x, z] of [[4, 9.6], [6.4, 10.1], [13.9, 5.6]]) put('flamingo', 'deck', x, 0, z, 0.8)
  for (const [t, x] of [['champagne', 12], ['champagne', 12.4], ['glass', 12.9], ['glass', 13.1], ['cake', 13.7], ['plate', 13.3]]) put(t, 'deck', x, 1.1, 3.9)
  for (const x of [12.2, 13.2, 14.1]) put('stool', 'deck', x, 0, 5)
  put('patioheater', 'deck', 13.8, 0, 10), put('patioheater', 'deck', 1.8, 0, 4.2), put('table', 'deck', 7, 0, 6.4), put('chair', 'deck', 6, 0, 6.4, H), put('chair', 'deck', 8, 0, 6.4, -H), put('champagne', 'deck', 7, 0.78, 6.3), put('plant', 'deck', 14.3, 0, 8.9), put('plant', 'deck', 1.7, 0, 10.3), put('speaker', 'deck', 1.7, 0, 8.6, H), put('statue', 'deck', 9.8, 0, 4.4, 0, { solid: true }), put('stanchion', 'deck', 4.6, 0, 4), put('stanchion', 'deck', 3.2, 0, 4)
  st('butler', 'cashier', 'living', -3.4, -1.5 - 0.2, PI), st('rich', 'sit', 'living', -8.2, 5.6, PI, { seat: 0.5 }), st('rich', 'sit', 'living', -5.8, 5.6, PI, { seat: 0.5 }), st('band', 'keys', 'living', -11, 7.6, -H), st('butler', 'serve', 'living', -9, 0.4, 0, { route: [[-9, 0.4], [-2, 0.6], [-2.4, 7.4], [-9.4, 2.4]] })
  for (const [x, z] of [[-10.6, 0.6], [-5, 8.6], [-2.4, 2.6], [-12.4, 2.2], [-9, 9], [-1.4, 6.6]]) talk(st, 'rich', 'living', x, z)
  for (const [x, z] of [[-11, -7.2], [-3, -6], [-9.4, -4.4], [-2.6, -8.4]]) talk(st, 'office', 'study', x, z)
  for (const [x, z] of [[4, -7], [4.6, -0.6], [12, -4.4], [11.6, 1], [5, -4.4]]) talk(st, 'rich', 'roof', x, z)
  st('guard', 'stand', 'roof', 10.9, -6, H), st('guard', 'stand', 'roof', 2.4, -1.4, H)
  for (const x of [12.2, 13.2, 14.1]) st('rich', 'sit', 'deck', x, 5, PI, { seat: 0.72 })
  st('butler', 'work', 'deck', 11, 4.4, H), st('rich', 'sit', 'deck', 6.1, 6.4, H, { seat: 0.5 }), st('rich', 'sit', 'deck', 7.9, 6.4, -H, { seat: 0.5 })
  for (const [x, z] of [[4, 6.6], [9.6, 8.6], [11.4, 6.2], [6, 8.6]]) st('rich', 'dance', 'deck', x, z, x)
})

const Q = (id, at, fl, name, room, x, z, hp, moves, weak, x2 = {}) => ({ id, at, floor: fl - 1, name, role: id, room, x, z, hp, segs: 4, moves, weak, speed: 2.9, ...x2 })
const BOSSES = [
  Q('doorman', 93, 1, 'The Doorman', 'lobby', -8.4, 2.6, 950, ['swipe', 'grab', 'charge', 'swipe'], 'slam', { scale: 1.22 }),
  Q('courier', 84, 1, 'The Courier', 'mail', -4.6, -8.8, 1150, ['parcels', 'ram', 'bombs', 'swipe'], 'pin', { hold: 'handtruck', scale: 1.14 }),
  Q('meetingmaker', 75, 2, 'The Meeting Maker', 'meeting', 10.2, 9.1, 1300, ['onemore', 'papers', 'guards', 'swipe'], 'machine', { keep: 4.2, hold: 'laptop', scale: 1.14, guards: 'office' }),
  Q('itguy', 65, 2, 'The IT Guy', 'it', 10, -5.4, 1350, ['keyboards', 'whip', 'decoys', 'whip'], 'zap', { scale: 1.16 }),
  Q('engineer', 55, 3, 'The Night Engineer', 'power', 6.8, -7.7, 1450, ['burst', 'floorsparks', 'swipe', 'slam'], 'slip', { hold: 'pipe', scale: 1.18 }),
  Q('prototype', 45, 3, 'Prototype X', 'servers', 4.4, 8, 1550, ['overtime', 'spin', 'laser', 'laser'], 'zap', { scale: 1.26, speed: 3.1 }),
  Q('spamaster', 35, 4, 'The Spa Master', 'massage', 0.2, -7.6, 1500, ['stones', 'steam', 'slide', 'swipe'], 'freezer', { scale: 1.16 }),
  Q('concierge', 25, 4, 'The Concierge', 'foyer', -6, 0, 1500, ['suitcases', 'ram', 'bellring', 'swipe'], 'hot', { scale: 1.15 }),
  Q('pilot', 12, 5, 'The Pilot', 'roof', 4.4, -3, 1700, ['hop', 'charge', 'rotorwind', 'swipe'], 'fire', { scale: 1.2 }),
  Q('tycoon', 1, 5, 'The Tycoon', 'study', -6, -5, 2300, ['golds', 'guards', 'deskflip', 'moneyrain', 'overtime', 'swipe'], 'slam', { hold: 'golfclub', scale: 1.18, pause: 0.7, guards: 'butler', idle: { x: -7, z: -9, run: [-12.4, -8.6], hide: [-13.9, -8.5, H] } }),
]
// floor = only there (counted from 0)
const EVENTS = [
  { id: 'visitors', name: 'LIFT FULL OF GUARDS!', time: 22 }, { id: 'cleaner', name: 'WINDOW CLEANER!', time: 20 }, { id: 'powercut', name: 'POWER CUT!', time: 18 }, { id: 'robots', name: 'SYSTEM CRASH!', time: 20, floor: 2 },
  { id: 'pool', name: 'POOL PARTY!', time: 24, floor: 3 }, { id: 'storm', name: 'STORM!', time: 26, floor: 4 }, { id: 'foodfight', name: 'FOOD FIGHT!', time: 22 }, { id: 'birthday', name: 'OFFICE PARTY!', time: 20 },
]
export const TOWER = { id: 'tower', floors: [F1, F2, F3, F4, F5], bosses: BOSSES, events: EVENTS, smash: true }
