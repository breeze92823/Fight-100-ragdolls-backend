// What every map is built from: rooms, walls with openings, raised floors, doors. No map of its own.
// Metres, +x east, +z south. Angles: 0 looks south (+z), PI/2 east.
export const CEILING = 5
export const DOOR_H = 2.7

export const room = (id, name, x0, z0, x1, z1, x = {}) => ({ id, name, x0, z0, x1, z1, ...x })
// axis 'x' = the wall runs along x at z = at. a..b = where it runs. gaps: [from, to, kind, sill, top]
export const wall = (axis, at, a, b, sides, gaps = []) => ({ axis, at, a, b, sides, gaps })
export const door = (c, w = 2.4) => [c - w / 2, c + w / 2, 'door', 0, DOOR_H]
export const glass = (c, w = 3, sill = 0.1, top = DOOR_H) => [c - w / 2, c + w / 2, 'glass', sill, top] // a panel, see panes.js
export const roomFinder = (rooms) => (x, z) => {
  for (const r of rooms) if (x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1) return r.id
  return ''
}
// raised: [x0, z0, x1, z1, height], the first that fits counts. Everything else is at 0.
export const floorOf = (raised) => (x, z) => {
  for (const r of raised) if (x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]) return r[4]
  return 0
}
// Every opening of the kind 'door' gets two leaves. n = the direction across the doorway (from rooms[0]
// to rooms[1]); s = the side on which the open leaves stand; cold = a door of the lock-in room.
export const doorsOf = (walls, lock, flip = []) => walls.flatMap((w) => w.gaps.filter((g) => g[2] === 'door').map(([a, b]) => {
  const x = w.axis === 'x'
  const m = (a + b) / 2
  return { axis: w.axis, at: w.at, a, b, w: b - a, x: x ? m : w.at, z: x ? w.at : m, nx: x ? 0 : 1, nz: x ? 1 : 0, rooms: w.sides, s: flip.includes(w.sides.join()) ? -1 : 1, cold: w.sides.includes(lock), ...(w.sides.includes('lift') ? { lift: true } : {}) }
})).map((d, i) => ({ i, id: 'd' + i, ...d }))
export const footprint = (f) => (f.r % 2 ? [f.d, f.w] : [f.w, f.d])

// Solid parts of a wall: the pieces beside, under and over its gaps. [x0, y0, z0, x1, y1, z1]
// Openings nobody has to open: the client puts no glass or board into them (glass: game/panes.js).
export const FREE_GAPS = ['door', 'open', 'pass', 'glass']
export const WALL_T = 0.24
export function wallBoxes(w, ceiling = CEILING) {
  const height = w.h ?? ceiling // low walls: round a roof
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

// Walls from a floor plan: every stretch between two different rooms, or a room and the outside ('out').
// gaps: [axis, at, centre, width, kind, sill, top]; each has to lie inside one stretch.
export function wallsOf(rooms, gaps) {
  const at = roomFinder(rooms)
  const out = []
  for (const axis of ['x', 'z']) {
    const X = axis === 'x'
    const lines = [...new Set(rooms.flatMap((r) => (X ? [r.z0, r.z1] : [r.x0, r.x1])))].sort((a, b) => a - b)
    const cuts = [...new Set(rooms.flatMap((r) => (X ? [r.x0, r.x1] : [r.z0, r.z1])))].sort((a, b) => a - b)
    for (const l of lines) for (let i = 0; i + 1 < cuts.length; i++) {
      const c = (cuts[i] + cuts[i + 1]) / 2
      const s = (X ? [at(c, l - 0.01), at(c, l + 0.01)] : [at(l - 0.01, c), at(l + 0.01, c)]).map((id) => id || 'out')
      if (s[0] === s[1]) continue
      const p = out.at(-1)
      if (p && p.axis === axis && p.at === l && p.b === cuts[i] && p.sides[0] === s[0] && p.sides[1] === s[1]) p.b = cuts[i + 1]
      else out.push(wall(axis, l, cuts[i], cuts[i + 1], s))
    }
  }
  for (const [axis, l, c, w, kind, sill = 0, top = DOOR_H] of gaps) {
    const q = out.find((p) => p.axis === axis && p.at === l && p.a <= c - w / 2 && p.b >= c + w / 2)
    if (!q) throw new Error(`no wall for ${kind} ${axis} ${l}, ${c}`)
    q.gaps.push([c - w / 2, c + w / 2, kind, sill, top])
  }
  // Under the open sky there is only a low wall, and glass as high as that.
  for (const q of out) if (q.sides.includes('out') && q.sides.some((id) => rooms.find((r) => r.id === id)?.sky)) (q.h = 1.25), (q.gaps = q.gaps.map((g) => (g[2] === 'glass' ? [g[0], g[1], g[2], g[3], 1.2] : g)))
  return out
}
// Lists that fill themselves with helpers, the same for every map.
export function layoutKit() {
  const fix = []
  const places = []
  const stations = []
  return {
    fix, places, stations,
    fx: (t, room, x, z, w, d, h, r = 0, extra = {}) => fix.push({ t, room, x, z, w, d, h, r, solid: true, ...extra }),
    // y = the height it stands or hangs at; solid = ragdolls walk round it while it stands
    put: (t, room, x, y, z, r = 0, extra = {}) => places.push({ t, room, x, y, z, r, i: places.length, ...extra }),
    st: (role, act, room, x, z, a, extra = {}) => stations.push({ i: stations.length, role, act, room, x, z, a, y: 0, ...extra }),
  }
}
