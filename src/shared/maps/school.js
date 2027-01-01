// The School as data: parents' evening has gone wrong. Everybody here is an adult. The floor plan is
// SCHOOL_FLOORPLAN.svg (54 x 36 m, one floor).
import { doorsOf, floorOf, layoutKit, room, roomFinder, wallsOf } from '../geo.js'

const PI = Math.PI
const H = PI / 2
const SHOW = 0.6 // height of the assembly stage
const ROOMS = [
  room('lab', 'Science Lab', -27, -19, -13, -7), room('class', 'Classroom', -13, -19, 1, -7), room('library', 'Library', 1, -19, 15, -7), room('head', "Head's Office", 15, -19, 27, -7),
  room('hall', 'Locker Hall', -27, -7, 27, -1), room('wash', 'Washrooms', -27, -1, -17, 8), room('janitor', "Caretaker's Room", -27, 8, -17, 17),
  room('canteen', 'Canteen', -17, -1, 1, 17), room('gym', 'Sports Hall', 1, -1, 21, 17), room('show', 'Assembly Stage', 21, -1, 27, 17, { y: SHOW }),
]
// Which rooms are seen from where, through doorways (worked out with scripts/sees.mjs)
const SEES = {
  lab: ['class', 'hall', 'wash', 'janitor', 'canteen', 'gym', 'show'],
  class: ['lab', 'hall', 'wash', 'canteen', 'gym', 'show'],
  library: ['head', 'hall', 'wash', 'canteen', 'gym'],
  head: ['library', 'hall', 'wash', 'canteen', 'gym'],
  hall: ['lab', 'class', 'library', 'head', 'wash', 'janitor', 'canteen', 'gym', 'show'],
  wash: ['lab', 'class', 'library', 'head', 'hall', 'janitor', 'canteen'],
  janitor: ['lab', 'hall', 'wash', 'canteen', 'gym', 'show'],
  canteen: ['lab', 'class', 'library', 'head', 'hall', 'wash', 'janitor', 'gym', 'show'],
  gym: ['lab', 'class', 'library', 'head', 'hall', 'janitor', 'canteen', 'show'],
  show: ['lab', 'class', 'hall', 'janitor', 'canteen', 'gym'],
}
const d = (axis, at, c, w = 2.4) => [axis, at, c, w, 'door']
const win = (at, c, w = 3.4) => ['x', at, c, w, 'window', 1.15, 3.1]
const WALLS = wallsOf(ROOMS, [
  d('x', -7, -21), d('x', -7, -6), d('x', -7, 8), d('x', -7, 18.5), d('z', -13, -10), d('z', 15, -10),
  d('x', -1, -22), d('x', -1, -13), d('x', -1, -3), d('x', -1, 8, 2.8), d('x', 8, -19.4), d('z', -17, 13), d('z', 1, 8, 2.8),
  ['z', 21, 8, 17.5, 'open', 0, 5], ['z', -27, -4, 3, 'entrance', 0, 3.1], ['z', 27, -4, 2.4, 'backdoor', 0, 2.7],
  win(-19, -16.6, 3), win(-19, -10.8, 2.6), win(-19, -1.4, 2.6), win(-19, 21.5, 2.2), ['x', 17, 3, 2, 'high', 2.6, 3.8], ['x', 17, 19, 2, 'high', 2.6, 3.8], ['x', 17, -14.6, 2.2, 'window', 1.15, 3.1],
])

const { fix: FIX, places: PLACES, stations: STATIONS, fx, put, st } = layoutKit()
// --- Furniture that never moves ------------------------------------------------------------------------
fx('labbench', 'lab', -20, -15.4, 6, 1.2, 0.95, 0, { gas: true })
fx('labbench', 'lab', -20, -11.5, 6, 1.2, 0.95)
fx('chemicals', 'lab', -26.45, -13, 0.8, 4, 2.1)
fx('tdesk', 'class', -6, -16.6, 2.4, 1, 0.8)
fx('cupboard', 'class', 0.45, -17, 0.8, 2.6, 2.1)
fx('lending', 'library', 3.6, -9.6, 3.2, 1, 1.0)
fx('desk', 'head', 21.5, -15, 3.4, 1.3, 0.82)
fx('bookshelf', 'head', 26.5, -12.5, 3, 0.7, 2.7, 3)
fx('sofa', 'head', 24.4, -7.65, 2.6, 0.9, 0.9)
for (let i = 0; i < 4; i++) fx('cubicle', 'wash', -25.85, 0.4 + i * 1.9, 2.1, 1.9, 2.2, 0, { solid: false, n: i })
fx('vanity', 'wash', -17.5, 3.4, 0.7, 5, 0.82)
fx('boiler', 'janitor', -25.5, 15.5, 2, 2, 2.3)
fx('rack', 'janitor', -24.4, 8.6, 0.8, 3.6, 2.2, 1)
fx('workbench', 'janitor', -21, 16.45, 3, 0.8, 0.9)
for (const x of [-12.4, -4.4]) for (const z of [3, 7.2]) fx('longtable', 'canteen', x, z, 4.6, 2, 0.76)
fx('serving', 'canteen', -8, 13.2, 9, 0.9, 1.05)
fx('stove', 'canteen', -9.8, 16.35, 5.4, 1, 0.95, 2)
fx('fryer', 'canteen', -5.3, 16.35, 2.4, 1, 0.95, 2)
fx('kcounter', 'canteen', -3.8, 16.35, 0.6, 1, 0.95, 2)
fx('folding', 'gym', 8.4, 16.05, 10, 1.6, 1.3)
fx('ballrack', 'gym', 4.4, -0.45, 2.2, 0.7, 1.1)
fx('weights', 'gym', 1.6, 12.2, 0.8, 2, 0.9)
fx('cannon', 'gym', 18, 2, 1.2, 1.2, 1.15)
fx('drumriser', 'show', 25.3, 3.6, 2.4, 2.6, 0.02, 0, { solid: false, y: SHOW })
const STANDS = [{ id: 'hammer', room: 'canteen', x: -16.1, z: 16.1 }, { id: 'spikedclub', room: 'head', x: 16, z: -15.6 }]
for (const s of STANDS) fx('stand', s.room, s.x, s.z, 0.95, 0.95, 0.85, 0, { weapon: s.id })

// --- Objects -------------------------------------------------------------------------------------------
const B = 0.95 // lab bench
// Lab: bottles on the benches, glass in the cupboards
for (const x of [-24.4, -21.4]) put('fumecupboard', 'lab', x, 0, -18.45, 0, { solid: true })
;['flaskgreen', 'flaskorange', 'flaskpurple', 'flaskgreen', 'flaskpurple'].forEach((t, i) => put(t, 'lab', -22.4 + i * 1.2, B, -15.5 + (i % 2) * 0.25))
;['flaskorange', 'flaskpurple', 'flaskgreen', 'flaskorange'].forEach((t, i) => put(t, 'lab', -22.2 + i * 1.3, B, -11.4 - (i % 2) * 0.25))
for (const x of [-21.8, -18.2]) put('microscope', 'lab', x, B, -11.7, 0.3)
put('microscope', 'lab', -17.6, B, -15.3, -0.4)
for (const x of [-22.1, -20.3, -18.6]) put('bunsen', 'lab', x, B, -15.0)
put('skeleton', 'lab', -13.9, 0, -18.1, -0.5)
for (const [x, z] of [[-22, -10], [-20, -10], [-18, -10], [-21, -13.9], [-18.6, -13.9]]) put('stool', 'lab', x, 0, z)
for (const [y, z] of [[1.0, -14.2], [1.0, -12.4], [1.5, -13.4]]) put('flaskgreen', 'lab', -26.4, y, z)
put('flaskorange', 'lab', -26.4, 1.0, -13.2), put('flaskpurple', 'lab', -26.4, 1.5, -12.2)
put('extinguisher', 'lab', -13.5, 0, -8.2, -H), put('bin', 'lab', -26.4, 0, -8), put('globe', 'lab', -26.4, 2.1, -14.4), put('broom', 'lab', -17.4, 0, -7.4)
// Classroom
put('whiteboard', 'class', -6, 1.0, -18.82)
for (const x of [-10, -7.5, -3.5, -1]) for (const z of [-14, -11.8]) put('schooldesk', 'class', x, 0, z), put('chair', 'class', x, 0, z + 0.85, PI)
;['ruler', 'pencil', 'book', 'schoolbag', 'ruler', 'book', 'pencil', 'schoolbag'].forEach((t, i) => put(t, 'class', [-10, -7.5, -3.5, -1][i % 4] + 0.2, t === 'schoolbag' ? 0 : 0.76, (i < 4 ? -14 : -11.8) + (t === 'schoolbag' ? 0.1 : 0), t === 'schoolbag' ? 0.3 : 1.2))
put('duster', 'class', -4.6, 1.02, -18.7), put('duster', 'class', -6.8, 0.8, -16.5), put('ruler', 'class', -6.2, 0.8, -16.3, 1.4), put('globe', 'class', -5.2, 0.8, -16.7), put('book', 'class', -6.5, 0.8, -16.9)
put('projector', 'class', -6, 3.7, -13), put('bin', 'class', -9.2, 0, -18.3), put('plant', 'class', -12.3, 0, -18.2), put('schoolbag', 'class', -12.3, 0, -14.8, 0.8), put('wetfloor', 'class', -3.6, 0, -8.4, 0.5)
put('painting', 'class', 0.86, 1.9, -10.5, -H), put('painting', 'class', 0.86, 1.9, -13, -H)
// Library: four bookcases, close enough to fall onto each other
for (const x of [3.4, 6, 8.6, 11.2]) for (const z of [-16.5, -14.3]) put('bookcase', 'library', x, 0, z, 0, { solid: true })
put('book', 'library', 2.8, 1, -9.6, 1), put('book', 'library', 3.2, 1, -9.5, 1.5), put('book', 'library', 4.2, 1, -9.7, 1.3), put('monitor', 'library', 4.7, 1, -9.5, 0.2), put('phone', 'library', 3.7, 1, -9.8)
put('carddrawers', 'library', 14.2, 0, -17.8, 0), put('booktrolley', 'library', 13.6, 0, -14.4, 0.2), put('book', 'library', 13.5, 0.9, -14.5, 0.4)
put('table', 'library', 12.6, 0, -8.9, 0), put('chair', 'library', 11.4, 0, -8.9, H), put('chair', 'library', 13.8, 0, -8.9, -H), put('book', 'library', 12.4, 0.78, -8.7, 0.3), put('desklamp', 'library', 12.9, 0.78, -9.1)
put('plant', 'library', 1.6, 0, -18.4), put('ladder', 'library', 12.8, 0, -18.7), put('globe', 'library', 2.4, 1, -9.8), put('painting', 'library', 1.14, 1.9, -12.4, H)
// Head's office
for (const x of [17, 19]) put('trophycase', 'head', x, 0, -18.55, 0)
put('trophycase', 'head', 25.4, 0, -18.55, 0)
;[['desklamp', 20.2, -15.2], ['phone', 20.9, -14.8], ['globe', 22.6, -15.2], ['trophy', 21.9, -14.8], ['book', 21.3, -15.3]].forEach(([t, x, z]) => put(t, 'head', x, 0.82, z, 0.3))
put('officechair', 'head', 21.5, 0, -16.5), put('chair', 'head', 20.6, 0, -13.2, PI), put('chair', 'head', 22.4, 0, -13.2, PI), put('plant', 'head', 15.7, 0, -7.7), put('plant', 'head', 26.3, 0, -15.4), put('golfclub', 'head', 15.5, 0, -13.4)
put('painting', 'head', 15.16, 2.2, -13, H), put('cushion', 'head', 23.8, 0.5, -7.8, PI), put('ruler', 'head', 22.2, 0.82, -15.4, 1)
for (const [y, z] of [[1.0, -12], [1.6, -13], [1.6, -12.6]]) put('book', 'head', 26.45, y, z, H)
// Hall: rows of lockers; each row falls like dominoes
for (const x of [-17, -14.2, -11.4, -1.6, 1.2, 4, 11.4, 14.2]) put('locker', 'hall', x, 0, -6.58, 0)
for (const x of [-18, -8, 2.6, 13, 16]) put('locker', 'hall', x, 0, -1.42, PI)
put('schoolbell', 'hall', -9, 3.6, -4), put('schoolbell', 'hall', 10.5, 3.6, -4)
put('vending', 'hall', 24.6, 0, -6.5, 0), put('bin', 'hall', -25.9, 0, -6.4), put('bin', 'hall', 20.8, 0, -1.6), put('wetfloor', 'hall', -10.8, 0, -3, 0.4), put('mop', 'hall', -4.9, 0, -1.3), put('bucket', 'hall', -5.5, 0, -1.6)
for (const [x, z, r] of [[-15.6, -5.6, 0.4], [-0.2, -5.7, 1], [5.6, -6.3, 0.2], [12.8, -5.5, 2], [17.6, -1.7, 0.8]]) put('schoolbag', 'hall', x, 0, z, r)
put('extinguisher', 'hall', 21.6, 0, -6.7), put('painting', 'hall', -3.6, 1.9, -6.84, 0), put('painting', 'hall', 21, 1.9, -1.16, PI), put('plant', 'hall', -26.3, 0, -1.7), put('plant', 'hall', 26.3, 0, -1.7), put('dodgeball', 'hall', 7, 0, -2)
// Washrooms
for (let i = 0; i < 4; i++) {
  const z = 0.4 + i * 1.9
  put('toilet', 'wash', -26.5, 0, z, H), put('toiletroll', 'wash', -26.65, 0.95, z + 0.62), put('cubicledoor', 'wash', -24.81, 0.2, z, H)
}
for (const z of [1.7, 3.4, 5.1]) put('sink', 'wash', -17.5, 0.72, z, -H), put('mirror', 'wash', -17.19, 1.75, z, -H), put('soap', 'wash', -17.5, 0.84, z + 0.6)
put('handdryer', 'wash', -17.3, 1.2, 6.9, -H), put('plunger', 'wash', -24.2, 0, 7.5), put('toiletbrush', 'wash', -26.6, 0, 4.9), put('toiletseat', 'wash', -23.4, 0, 7.4, 0.5), put('bin', 'wash', -17.6, 0, 7.6), put('wetfloor', 'wash', -20.8, 0, 4.4, 0.6)
put('pipe', 'wash', -23.9, 1.4, -0.76, 0), put('pipe', 'wash', -18.4, 1.4, -0.76, 0)
// Caretaker
put('cleaningtrolley', 'janitor', -26, 0, 11.6, 0), put('polisher', 'janitor', -18, 0, 16.1, 0), put('ladder', 'janitor', -17.5, 0, 10.4, -H), put('hotpipe', 'janitor', -23.2, 0, 16.6)
;[['crate', -19, 9.2], ['box', -18.1, 9.4], ['tyre', -26.4, 13.4], ['barrel', -22.8, 14.2]].forEach(([t, x, z]) => put(t, 'janitor', x, 0, z, 0.3))
;[['can', -25.6], ['can', -25.3], ['soap', -24.9], ['can', -23.6], ['oil', -23.1]].forEach(([t, x]) => put(t, 'janitor', x, 1.0, 8.6)), put('toiletroll', 'janitor', -24.4, 1.6, 8.6), put('box', 'janitor', -23.4, 1.6, 8.6)
put('mallet', 'janitor', -21.6, 0.9, 16.4, 1), put('plunger', 'janitor', -20.4, 0, 15.5), put('broom', 'janitor', -19.3, 0, 16.7), put('mop', 'janitor', -17.5, 0, 14.9), put('bucket', 'janitor', -22.6, 0, 12.2), put('gasbottle', 'janitor', -24, 0, 16.5)
// Canteen
const T = 0.76
for (const x of [-12.4, -4.4]) for (const z of [3, 7.2]) {
  ;['plate', 'jelly', 'traystack', 'plate', 'glass'].forEach((t, i) => put(t, 'canteen', x - 1.8 + i * 0.9, T, z - 0.1 + (i % 2) * 0.25, 0))
  put(z === 3 ? 'ketchup' : 'milkcarton', 'canteen', x + 2.1, T, z), put('fork', 'canteen', x - 1.5, T, z + 0.3, 1.3)
}
for (const [t, x] of [['traystack', -12], ['traystack', -11.3], ['plate', -10.4], ['plate', -9.9], ['jelly', -9.1], ['jelly', -8.6], ['gravypot', -7.6], ['burgerprop', -6.7], ['ladle', -6], ['register', -4.2], ['milkcarton', -5.2]]) put(t, 'canteen', x, 1.05, 13.2, t === 'register' ? 0 : 0.2)
for (const [t, x] of [['pan', -11.9], ['gravypot', -10.6], ['pot', -9.3], ['pan', -7.9]]) put(t, 'canteen', x, B, 16.3)
for (const x of [-5.8, -4.9]) put('fryerbasket', 'canteen', x, B, 16.2)
put('milkcrate', 'canteen', -1, 0, 16.2, 0.1), put('milkcrate', 'canteen', -1, 0.34, 16.2, 0.2), put('milkcrate', 'canteen', 0, 0, 16.3, -0.1)
put('vending', 'canteen', 0.3, 0, 3, -H), put('bin', 'canteen', -16.4, 0, -0.4), put('bin', 'canteen', 0.4, 0, 11), put('wetfloor', 'canteen', -8.4, 0, 5.4, 0.6), put('extinguisher', 'canteen', -13.2, 0, 16.5), put('menuboard', 'canteen', -14.6, 0, 1.4, 0.5), put('trolley', 'canteen', -15.8, 0, 9.4, 0)
for (const [x, z] of [[-16, 2], [-16, 6], [-0.6, 5.2]]) put('chair', 'canteen', x, 0, z, H)
// Sports hall
put('hoop', 'gym', 14, 2.5, -0.55, 0), put('hoop', 'gym', 17, 2.5, 16.55, PI)
put('gymmat', 'gym', 2.3, 0, 1.4), put('gymmat', 'gym', 2.3, 0.26, 1.4, 0.05), put('gymmat', 'gym', 2.3, 0, 4)
put('vaultingbox', 'gym', 14, 0, 7), put('vaultingbox', 'gym', 5.4, 0, 6.4, H)
for (let i = 0; i < 4; i++) put('dodgeball', 'gym', 3.6 + i * 0.5, 1.0, -0.45)
for (let i = 0; i < 3; i++) put('basketball', 'gym', 3.7 + i * 0.6, 0.5, -0.45)
for (const [x, z] of [[11.5, 3.6], [16.2, 9.4], [19.4, 13.8]]) put('basketball', 'gym', x, 0, z)
for (const [x, z] of [[9.2, 5.2], [12.2, 12.4], [6.6, 11.6], [18.8, 5.4]]) put('dodgeball', 'gym', x, 0, z)
for (let i = 0; i < 3; i++) put('bowlingball', 'gym', 19.9, 0, 15 + i * 0.5 - 0.5)
for (const [y, z] of [[0.9, 11.6], [0.9, 12.2], [0.9, 12.8], [0.45, 12.6]]) put('dumbbell', 'gym', 1.6, y, z, H)
for (const z of [14.2, 14.7]) put('hockeystick', 'gym', 1.4, 0, z, H)
put('hockeystick', 'gym', 12.9, 0, 0.1, 0)
for (const x of [16.9, 17.5, 18.1]) put('climbrope', 'gym', x, 2.2, 11)
put('bin', 'gym', 20.3, 0, 0), put('speaker', 'gym', 20.4, 0, 16.3, -2.4), put('wetfloor', 'gym', 11, 0, 8.6, 1)
// Stage
const Y = SHOW
put('grandpiano', 'show', 24.4, Y, 12.4, -H), put('woodstool', 'show', 24.4, Y, 10.6)
put('bassdrum', 'show', 25, Y, 3.6, -H), put('drum', 'show', 25.1, Y + 0.5, 2.7), put('drum', 'show', 25.1, Y + 0.5, 4.5), put('cymbal', 'show', 25.3, Y + 1.1, 2.3), put('cymbal', 'show', 25.3, Y + 1.1, 4.9)
put('micstand', 'show', 22.3, Y, 8), put('micstand', 'show', 22.3, Y, 5.6), put('speaker', 'show', 26.3, Y, 0.2, -H), put('speaker', 'show', 26.3, Y, 16, -H), put('speaker', 'show', 26.3, Y, 7.4, -H), put('guitar', 'show', 26.2, Y, 9.4, -H)
for (const z of [2, 6, 10, 14]) put('stagelight', 'show', 21.9, 4.25, z, H)
put('bunting', 'gym', 11, 3.7, 6, 0), put('bunting', 'canteen', -8.4, 3.7, 5, 0)

// --- What calm ragdolls do: teachers, parents, kitchen staff, caretakers, coaches ----------------------------
for (const x of [-12.4, -4.4]) for (const z of [3, 7.2]) for (const s of [-1, 1]) for (const k of [-1.5, 0, 1.5]) st(k ? 'parent' : 'teacher', 'sit', 'canteen', x + k, z + s * 0.72, s > 0 ? PI : 0, { seat: 0.46 })
for (const [i, x] of [-10, -7.5, -3.5, -1].entries()) for (const z of [-14, -11.8]) if (i !== 2 || z > -13) st('parent', 'sit', 'class', x, z + 0.82, PI, { seat: 0.5 })
st('teacher', 'talk', 'class', -6, -15.2, 0), st('teacher', 'work', 'class', -8.6, -17.9, PI)
st('teacher', 'work', 'lab', -21, -13.7, PI), st('parent', 'stand', 'lab', -18.6, -13.5, PI), st('teacher', 'work', 'lab', -19, -9.9, PI), st('parent', 'talk', 'lab', -16, -10.2, H), st('teacher', 'talk', 'lab', -14.9, -10.2, -H), st('parent', 'stand', 'lab', -23, -16.9, PI)
st('teacher', 'cashier', 'library', 3.6, -10.7, 0), st('parent', 'queue', 'library', 3.4, -8.2, PI), st('parent', 'stand', 'library', 7.3, -12.4, PI), st('teacher', 'sit', 'library', 11.5, -8.9, H, { seat: 0.5 }), st('parent', 'sit', 'library', 13.7, -8.9, -H, { seat: 0.5 }), st('parent', 'stand', 'library', 9.9, -12.2, -H), st('teacher', 'stand', 'library', 13.2, -16, H)
st('office', 'sit', 'head', 20.6, -13.2, PI, { seat: 0.5 }), st('parent', 'talk', 'head', 17.6, -11.6, H), st('teacher', 'talk', 'head', 18.8, -11.6, -H), st('office', 'sit', 'head', 24.4, -7.8, PI, { seat: 0.5 }), st('parent', 'stand', 'head', 18.2, -17.2, PI)
for (const [r, x, z, a] of [['parent', -16, -3.6, H], ['parent', -14.9, -3.6, -H], ['teacher', -9.6, -5, 0], ['parent', -1, -4.6, H], ['teacher', 0.1, -4.6, -H], ['parent', 5.4, -3.2, H], ['parent', 6.4, -3.2, -H], ['parent', 11.6, -4.9, PI], ['teacher', 15.4, -3, -H], ['parent', 14.4, -3, H], ['parent', 21.8, -4.8, H], ['parent', 22.9, -4.8, -H], ['parent', 24.5, -5.2, PI], ['worker', -7, -2.9, 0]]) st(r, r === 'worker' ? 'work' : 'talk', 'hall', x, z, a)
st('parent', 'queue', 'wash', -22.6, 2.3, -H), st('parent', 'queue', 'wash', -21.6, 2.3, -H), st('teacher', 'work', 'wash', -18.3, 3.4, H), st('parent', 'stuck', 'wash', -26.05, 6.1, H, { seat: 0.45 })
st('worker', 'work', 'janitor', -21, 15.5, 0), st('worker', 'talk', 'janitor', -20.4, 11.2, H), st('worker', 'talk', 'janitor', -19.3, 11.2, -H)
for (const x of [-11, -8.9, -6.4]) st('cook', 'work', 'canteen', x, 14.3, PI)
st('cook', 'cook', 'canteen', -10.2, 15.1, 0), st('cook', 'cook', 'canteen', -7.6, 15.1, 0), st('parent', 'queue', 'canteen', -9.2, 12.1, 0), st('parent', 'queue', 'canteen', -8, 12.1, 0), st('teacher', 'queue', 'canteen', -6.8, 12.1, 0)
st('cook', 'serve', 'canteen', -14.8, 11, 0, { route: [[-14.8, 11], [-15.6, 5], [-8.4, 1.2], [-8.4, 9.6]] })
for (const [x, z, a] of [[6.6, 3, H], [8.2, 3, -H], [10.4, 11.2, 0], [12.4, 9.6, 0.6], [15.6, 4.6, 2]]) st('coach', 'dance', 'gym', x, z, a)
for (let i = 0; i < 6; i++) st('parent', 'clap', 'gym', 4.6 + i * 1.5, 15.55, PI, { seat: 0.5 })
st('coach', 'talk', 'gym', 16.6, 12.8, 0.5), st('parent', 'talk', 'gym', 17.2, 13.8, -2.6), st('coach', 'stand', 'gym', 3.8, 9.8, H), st('parent', 'talk', 'gym', 12.6, 1.9, H), st('parent', 'talk', 'gym', 13.7, 1.9, -H)
st('band', 'sing', 'show', 22.9, 8, -H, { y: Y }), st('band', 'drum', 'show', 25.9, 3.6, -H, { y: Y, seat: 0.5, hold: 'drumstick' }), st('band', 'guitar', 'show', 22.9, 5.2, -H, { y: Y, hold: 'guitar' }), st('band', 'keys', 'show', 25.5, 10.4, 0.2, { y: Y })

// --- Machines ------------------------------------------------------------------------------------------
const cub = (i) => 0.4 + i * 1.9
const MACHINES = [
  { id: 'dial1', k: 'dial', room: 'hall', x: -19, y: 1.4, z: -6.84, a: 0, name: 'GAS TAP' }, { id: 'dial2', k: 'dial', room: 'class', x: -12.84, y: 1.4, z: -12.4, a: H, name: 'GAS TAP' },
  { id: 'bunsen', k: 'bunsen', room: 'lab', x: -20, y: 1.1, z: -14.8, a: 0, name: 'BUNSEN ROW' },
  { id: 'fuse', k: 'fuse', room: 'hall', x: 22.4, y: 1.5, z: -6.84, a: 0, name: 'FUSE BOX' },
  ...[-14.2, 1.2, 14.2].map((x, i) => ({ id: 'lock' + i, k: 'locker', room: 'hall', x: x - 0.6, y: 1.2, z: -6.28, a: 0, name: 'LOCKER', in: [x - 0.6, -6.5], out: [x - 0.6, -5.2] })),
  ...[0, 1, 2, 3].map((i) => ({ id: 'cub' + i, k: 'cubicle', room: 'wash', x: -24.85, y: 1.2, z: cub(i), a: H, name: 'CUBICLE', in: [-25.45, cub(i)], out: [-24.05, cub(i)] })),
  { id: 'sink', k: 'sink', room: 'wash', x: -17.85, y: 1, z: 3.4, a: -H, name: 'SINK' },
  { id: 'boiler', k: 'boiler', room: 'janitor', x: -24.5, y: 1.2, z: 15.5, a: H, name: 'BOILER', hp: 190 },
  { id: 'stove', k: 'stove', room: 'canteen', x: -9.8, y: 1, z: 15.85, a: PI, name: 'STOVE', hp: 170 },
  { id: 'fryer', k: 'fryer', room: 'canteen', x: -5.3, y: 1, z: 15.85, a: PI, name: 'GRAVY FRYER', hp: 150, in: [-5.3, 16.1], out: [-5.3, 14.6] },
  { id: 'cannon', k: 'cannon', room: 'gym', x: 18, y: 1, z: 1.4, a: PI, name: 'BALL CANNON', aim: [10, 8] },
  { id: 'benches', k: 'benches', room: 'gym', x: 8.4, y: 1, z: 15.25, a: PI, name: 'FOLDING BENCHES', in: [8.4, 15.7], out: [8.4, 13.9], wide: 5 },
  { id: 'curtain', k: 'curtain', room: 'show', x: 23.4, y: 1.9, z: -0.84, a: 0, name: 'CURTAIN WINCH', area: [21, 0, 24, 16] },
]
const RAISED = [[21, -1, 27, 17, SHOW], [20.35, -1, 21, 17, SHOW / 2]]
const LAYOUT = {
  id: 'school', rooms: ROOMS, sees: SEES, walls: WALLS, fix: FIX, places: PLACES, stations: STATIONS, stands: STANDS, bounds: [-29, -20, 29, 18],
  raised: RAISED, floorY: floorOf(RAISED), roomAt: roomFinder(ROOMS),
  entries: [{ id: 'entrance', room: 'hall', x: -28.4, z: -4, inX: -25, inZ: -4 }, { id: 'backdoor', room: 'hall', x: 28.4, z: -4, inX: 25, inZ: -4 }, { id: 'cubicle', room: 'wash', x: -25.85, z: 0.4, inX: -23.4, inZ: 0.4 }],
  spawn: { x: -24.4, z: -4, a: H },
  food: [
    { t: 'burger', x: -2.2, z: 10.2, room: 'canteen' }, { t: 'pizza', x: -15.8, z: 11.6, room: 'canteen' }, { t: 'pie', x: -8.4, z: 1, room: 'canteen' }, { t: 'icepop', x: 11.4, z: 14, room: 'gym' }, { t: 'burger', x: 19.2, z: 8.6, room: 'gym' },
    { t: 'pancakes', x: -24.6, z: -9.2, room: 'lab' }, { t: 'pie', x: -11.8, z: -8.4, room: 'class' }, { t: 'pizza', x: 2, z: -12.2, room: 'library' }, { t: 'pancakes', x: 24.6, z: -11, room: 'head' }, { t: 'burger', x: 10, z: -5.2, room: 'hall' },
    { t: 'pie', x: -25.6, z: -5.6, room: 'hall' }, { t: 'pizza', x: -18.6, z: 12.6, room: 'janitor' }, { t: 'icepop', x: -20, z: 6.6, room: 'wash' },
  ],
  main: 'hall', crowd: ['parent'], machines: MACHINES, doors: doorsOf(WALLS, 'lab'),
  lock: { room: 'lab', kind: 'gas', near: (x, z) => (x > -13 && z < -7 ? 'dial2' : 'dial1'), out: { x: -21, z: -4.6, r: 1 } },
  chat: { lab: 'lab', class: 'class', library: 'library', head: 'office', wash: 'toilets', janitor: 'store', canteen: 'canteen', gym: 'gym', show: 'band', hall: 'school' },
  music: 'show',
  points: {
    random: ['bunsen', 'stove', 'fryer', 'cannon', 'benches', 'curtain'], leaks: [-15, 0, 34, 15], fire: [[-9.8, 14.8], [-7.4, 14.8], [-20, -13.6]], visitor: [-24, -3], throwers: ['canteen', 'hall', 'gym'],
    burst: [[-20, -4], [-8, -4.4], [6, -4], [18, -4]], ice: [], flood: { room: 'wash', x: -21.4, z: 3.6, r: 4.6 },
    hoops: [[14, 0.2], [17, 15.8]], food: ['jelly', 'burgerprop'],
  },
}
const Q = (id, at, name, room, x, z, hp, moves, weak, x2 = {}) => ({ id, at, name, role: id, room, x, z, hp, segs: 4, moves, weak, speed: 2.9, ...x2 })
const BOSSES = [
  Q('monitor', 93, 'The Hall Monitor', 'hall', -5, -4, 950, ['swipe', 'charge', 'whistle', 'charge'], 'slip', { scale: 1.15, calls: 'parent' }),
  Q('dinnerlady', 84, 'The Dinner Lady', 'canteen', -8.4, 10.6, 1150, ['trays', 'trayspin', 'gravy'], 'hot', { keep: 5, hold: 'ladle', scale: 1.15 }),
  Q('scientist', 75, 'The Science Teacher', 'lab', -15, -14.2, 1300, ['flasks', 'decoys', 'swipe', 'flasks'], 'fire', { keep: 4.4, scale: 1.12 }),
  Q('librarian', 65, 'The Librarian', 'library', 9.6, -10.6, 1400, ['books', 'shhh', 'casepush', 'swipe'], 'pin', { keep: 4, hold: 'book', scale: 1.15 }),
  Q('caretaker', 55, 'The Caretaker', 'janitor', -21, 12.6, 1450, ['burst', 'plunge', 'slide', 'swipe'], 'zap', { hold: 'plunger', scale: 1.18 }),
  Q('musicteacher', 45, 'The Music Teacher', 'show', 23.8, 8, 1500, ['soundwave', 'guitarslam', 'hop'], 'zap', { scale: 1.15 }),
  Q('busdriver', 35, 'The Bus Driver', 'hall', 19, -4, 1500, ['ram', 'parcels', 'charge'], 'slam', { scale: 1.22 }),
  Q('coachboss', 25, 'The Coach', 'gym', 9.6, 9.6, 1550, ['dodgeballs', 'grab', 'slam', 'dodgeballs'], 'slip', { scale: 1.24 }),
  Q('deputy', 12, 'The Deputy Head', 'hall', -18, -4, 1700, ['grab', 'guards', 'charge', 'swipe'], 'slam', { scale: 1.26, guards: 'teacher' }),
  Q('headteacher', 1, 'The Headteacher', 'head', 21, -11.4, 2300, ['trophies', 'swipe', 'guards', 'deskflip', 'tantrum', 'detention', 'overtime'], 'machine', { hold: 'ruler', scale: 1.16, pause: 0.7, guards: 'teacher', idle: { x: 21.5, z: -16.4, run: [24.6, -16.4], hide: [26.2, -17, -H] } }),
]
const EVENTS = [
  { id: 'bell', name: 'SCHOOL BELL!', time: 16 }, { id: 'firedrill', name: 'FIRE DRILL!', time: 24 }, { id: 'foodfight', name: 'FOOD FIGHT!', time: 26 }, { id: 'test', name: 'SURPRISE TEST!', time: 14 },
  { id: 'dodgeball', name: 'DODGEBALL!', time: 24 }, { id: 'powercut', name: 'POWER CUT!', time: 18 }, { id: 'rush', name: 'HOME TIME!', time: 24 }, { id: 'birthday', name: 'SCHOOL DISCO!', time: 20 },
]
export const SCHOOL = { id: 'school', floors: [LAYOUT], bosses: BOSSES, events: EVENTS, smash: true }
