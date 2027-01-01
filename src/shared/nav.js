// Walking: a 0.5 m grid over the building and flow fields (one breadth-first search per goal).
// Every ragdoll chasing the same player reads the same field, so a crowd costs almost nothing.
import { footprint, wallBoxes } from './geo.js'
import { panesOf } from './panes.js'
import { OBJ } from './objects.js'

export const CELL = 0.5
const PAD = 0.32 // ragdoll half width
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]

export class Nav {
  constructor(layout) {
    const [x0, z0, x1, z1] = layout.bounds
    this.x0 = x0
    this.z0 = z0
    this.w = Math.ceil((x1 - x0) / CELL)
    this.h = Math.ceil((z1 - z0) / CELL)
    this.n = this.w * this.h
    this.solid = new Uint8Array(this.n)
    this.queue = new Int32Array(this.n)
    // Outside the rooms is solid; the lanes of the entries stay open.
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) if (!layout.roomAt(this.cx(i), this.cz(j))) this.solid[j * this.w + i] = 1
    for (const w of layout.walls) for (const b of wallBoxes(w)) if (b[1] < 1.6 && b[4] > 0.45) this.block(b[0], b[2], b[3], b[5], 0.16)
    for (const f of layout.fix) {
      if (!f.solid) continue
      const [w, d] = footprint(f)
      this.block(f.x - w / 2, f.z - d / 2, f.x + w / 2, f.z + d / 2, 0.2)
    }
    this.fields = new Map()
    // Big things ragdolls walk round while they stand: place number -> the cells they take
    this.props = new Map()
    for (const p of layout.places ?? []) if (p.solid) {
      const [w, , d] = OBJ[p.t].size
      const turned = Math.abs(Math.sin(p.r)) > 0.7
      const was = this.solid.slice()
      this.block(p.x - (turned ? d : w) / 2, p.z - (turned ? w : d) / 2, p.x + (turned ? d : w) / 2, p.z + (turned ? w : d) / 2, 0.2)
      const cells = []
      for (let c = 0; c < this.n; c++) if (this.solid[c] && !was[c]) cells.push(c)
      this.props.set(p.i, cells)
    }
    // Panels are shut until somebody breaks them (see panes.js).
    this.panes = panesOf(layout.walls).map((d) => ({ d, cells: this.doorCells(d) }))
    for (const { cells } of this.panes) for (const c of cells) this.solid[c] = 1
  }
  cx = (i) => this.x0 + (i + 0.5) * CELL
  cz = (j) => this.z0 + (j + 0.5) * CELL
  at(x, z) {
    const i = Math.floor((x - this.x0) / CELL)
    const j = Math.floor((z - this.z0) / CELL)
    return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i
  }
  block(x0, z0, x1, z1, pad = PAD) {
    for (let j = 0; j < this.h; j++) {
      const z = this.cz(j)
      if (z < z0 - pad || z > z1 + pad) continue
      for (let i = 0; i < this.w; i++) {
        const x = this.cx(i)
        if (x >= x0 - pad && x <= x1 + pad) this.solid[j * this.w + i] = 1
      }
    }
  }
  // Doors: the floor cells of a doorway, and closing or opening them. Every fight has its own Nav.
  doorCells(d) {
    const [x0, z0, x1, z1] = d.axis === 'x' ? [d.a, d.at - 0.12, d.b, d.at + 0.12] : [d.at - 0.12, d.a, d.at + 0.12, d.b]
    const out = []
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const x = this.cx(i)
      const z = this.cz(j)
      if (x >= x0 - 0.16 && x <= x1 + 0.16 && z >= z0 - 0.16 && z <= z1 + 0.16 && !this.solid[j * this.w + i]) out.push(j * this.w + i)
    }
    return out
  }
  setCells(cells, closed) {
    for (const c of cells) this.solid[c] = closed ? 1 : 0
    this.fields.clear()
  }
  free(x, z) {
    const c = this.at(x, z)
    return c >= 0 && !this.solid[c]
  }
  // The nearest open cell centre to a point (stations inside booths, players on tables).
  nearest(x, z, max = 6) {
    if (this.free(x, z)) return this.at(x, z)
    let best = -1
    let bd = 1e9
    const i0 = Math.floor((x - this.x0) / CELL)
    const j0 = Math.floor((z - this.z0) / CELL)
    for (let r = 1; r <= max; r++) {
      for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
        if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= this.w || j >= this.h || this.solid[j * this.w + i]) continue
        const d = (this.cx(i) - x) ** 2 + (this.cz(j) - z) ** 2
        if (d < bd) (bd = d), (best = j * this.w + i)
      }
      if (best >= 0) return best
    }
    return best
  }
  // Distance (in cells) to a goal for the whole building.
  flow(goal, out = new Uint16Array(this.n)) {
    out.fill(65535)
    if (goal < 0) return out
    const { queue, solid, w, h } = this
    let head = 0
    let tail = 0
    queue[tail++] = goal
    out[goal] = 0
    while (head < tail) {
      const c = queue[head++]
      const d = out[c] + 1
      const i = c % w
      const j = (c / w) | 0
      if (i > 0 && !solid[c - 1] && out[c - 1] > d) (out[c - 1] = d), (queue[tail++] = c - 1)
      if (i < w - 1 && !solid[c + 1] && out[c + 1] > d) (out[c + 1] = d), (queue[tail++] = c + 1)
      if (j > 0 && !solid[c - w] && out[c - w] > d) (out[c - w] = d), (queue[tail++] = c - w)
      if (j < h - 1 && !solid[c + w] && out[c + w] > d) (out[c + w] = d), (queue[tail++] = c + w)
    }
    return out
  }
  // A cached field to a fixed place (stations, doors, hiding spots).
  to(x, z) {
    const goal = this.nearest(x, z)
    let f = this.fields.get(goal)
    if (!f) {
      if (this.fields.size > 60) this.fields.delete(this.fields.keys().next().value)
      this.fields.set(goal, (f = this.flow(goal)))
    }
    return f
  }
  // One step direction down a field, written to out {x, z}. Returns the distance in cells.
  dir(field, x, z, out) {
    let c = this.at(x, z)
    if (c < 0 || this.solid[c]) c = this.nearest(x, z)
    if (c < 0) return (out.x = out.z = 0), 65535
    const i = c % this.w
    const j = (c / this.w) | 0
    const here = field[c]
    let best = here
    let bx = this.cx(i)
    let bz = this.cz(j)
    for (const [dx, dz] of DIRS) {
      const a = i + dx
      const b = j + dz
      if (a < 0 || b < 0 || a >= this.w || b >= this.h) continue
      const n = b * this.w + a
      if (this.solid[n]) continue
      if (dx && dz && (this.solid[j * this.w + a] || this.solid[b * this.w + i])) continue
      const d = field[n] + (dx && dz ? 0.4 : 0)
      if (d < best) (best = d), (bx = this.cx(a)), (bz = this.cz(b))
    }
    const dx = bx - x
    const dz = bz - z
    const l = Math.hypot(dx, dz) || 1
    out.x = dx / l
    out.z = dz / l
    return here
  }
  // Can somebody walk or fly straight from a to b? Returns the free share 0..1.
  ray(ax, az, bx, bz, step = 0.25) {
    const l = Math.hypot(bx - ax, bz - az)
    const n = Math.max(1, Math.ceil(l / step))
    for (let k = 1; k <= n; k++) if (!this.free(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n)) return (k - 1) / n
    return 1
  }
}
