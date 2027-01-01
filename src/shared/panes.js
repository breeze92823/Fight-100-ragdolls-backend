// Breakable panels: glass walls inside a building and windows in its outer walls. They crack, shatter,
// let things and ragdolls through, and come back. Only maps with openings of the kind 'glass' have them.
// Out: pane { i, s, hp, k, by }, fall { e, i, by } (out of a window), edge { e, i } (a boss climbs back).
import { OBJ } from './objects.js'

export const PANE = { hp: 30, doll: 20, near: 5, far: 26, open: 30, shutter: 45, inner: 50, boss: 120, grip: 6 }
export const PSTATE = ['whole', 'cracked', 'open', 'shutter']
const [WHOLE, CRACKED, OPEN, SHUTTER] = [0, 1, 2, 3]

// out = the other side is the open air; s = on which side of the wall that is
export const panesOf = (walls) => walls.flatMap((w) => w.gaps.filter((g) => g[2] === 'glass').map(([a, b, , sill, top]) => {
  const x = w.axis === 'x'
  const m = (a + b) / 2
  return { axis: w.axis, at: w.at, a, b, w: b - a, x: x ? m : w.at, z: x ? w.at : m, sill, top, rooms: w.sides, out: w.sides.includes('out'), s: w.sides[0] === 'out' ? -1 : 1 }
})).map((d, i) => ({ i, ...d }))

// Where the way from one point to another goes through a panel: the nearest one, or null.
// t = the share of the way until there
export function crossing(panes, x0, z0, x1, z1) {
  let best = null
  for (const P of panes) {
    const d = P.d ?? P
    const [u0, u1, v0, v1] = d.axis === 'x' ? [z0, z1, x0, x1] : [x0, x1, z0, z1]
    if ((u0 - d.at) * (u1 - d.at) > 0 || u0 === u1) continue
    const t = (d.at - u0) / (u1 - u0)
    const at = v0 + (v1 - v0) * t
    if (at > d.a + 0.1 && at < d.b - 0.1 && (!best || t < best.t)) best = { P, t, x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t }
  }
  return best
}
// What a panel loses when this hits it. Something huge always goes through.
export const paneDamage = (t, thrown) => (!t ? 0 : OBJ[t].cls === 'huge' ? PANE.hp : OBJ[t].dmg * (thrown ? 0.6 : 0.4))

export class Panes {
  constructor(S) {
    this.S = S
    this.list = S.nav.panes.map(({ d, cells }) => ({ d, cells, s: WHOLE, hp: PANE.hp, until: 0 }))
  }
  get on() {
    return this.list.length > 0
  }
  info() {
    return this.list.map((P) => [P.s, Math.round(P.hp)])
  }
  tell(P, k, p) {
    this.S.all('pane', { i: P.d.i, s: P.s, hp: Math.round(P.hp), k, by: p?.id ?? '' })
  }
  hurt(P, dmg, p) {
    if (P.s > CRACKED) return false
    P.hp -= dmg
    if (P.hp > 0) return (P.s = CRACKED), this.tell(P, 'crack', p), false
    P.hp = 0
    P.s = OPEN
    P.until = this.S.t + (P.d.out ? PANE.open : PANE.inner)
    if (!P.d.out) this.way(P, false)
    this.tell(P, 'break', p)
    return true
  }
  way(P, closed) {
    this.S.nav.setCells(P.cells, closed)
    this.S.brain.flowT.clear()
  }
  // A player hits one, or something they threw does: { i, o = the thing }
  hit(p, m) {
    const S = this.S
    const P = this.list[m.i]
    if (!P || P.s > CRACKED || !S.playable(p)) return
    const th = m.o !== undefined && p.thrown.has(m.o) ? OBJ[p.thrown.get(m.o).ty] : null
    if (Math.hypot(P.d.x - p.x, P.d.z - p.z) > (th ? PANE.far : PANE.near + p.rtt * 5)) return
    if (!th && S.t < (p.paneT ?? 0)) return
    p.paneT = S.t + 0.2
    const held = p.own ? p.prof.weapon : S.objs.get(p.hold)?.t
    this.hurt(P, th ? paneDamage(th.id, true) : held ? paneDamage(held) : 6, p)
  }
  // Somebody flies that way. True when it ends outside.
  // far = how far they would get without walls, k = the share that is free, as the floor plan says
  // before = told to everybody first, when it does
  flies(p, e, x, z, dx, dz, far, k, before) {
    const S = this.S
    const c = crossing(this.list, x, z, x + dx * far, z + dz * far)
    if (!c || c.P.s === SHUTTER || c.t > k + 0.9 / far) return false
    const { P } = c
    if (P.s !== OPEN && !this.hurt(P, PANE.doll, p)) return false
    if (!P.d.out) return false
    // Whoever has seen it holds on to the frame. A second shove gets them out.
    if (!e.boss && !(e.gripT > S.t) && S.r() < S.traps.chance('window')) {
      e.gripT = S.t + PANE.grip
      this.inside(P, e, c)
      S.all('evade', { e: e.id, k: 'frame' })
      S.say(e, 'learned', 1)
      return false
    }
    before?.()
    this.out(P, p, e, c)
    return true
  }
  inside(P, e, c) {
    const q = P.d.axis === 'x' ? [c.x, c.z - P.d.s * 0.7] : [c.x - P.d.s * 0.7, c.z]
    e.x = q[0]
    e.z = q[1]
    this.S.unstick(e)
  }
  out(P, p, e, c) {
    const S = this.S
    if (e.boss) {
      // A boss grabs the edge, climbs back and has lost his temper, and some health.
      this.inside(P, e, c)
      S.all('edge', { e: e.id, i: P.d.i })
      e.edgeT = S.t + 8
      S.later(1.1, () => e.st !== 'ko' && S.enemies.has(e.id) && S.strike(p, e, { k: 'x', o: '', src: 'window', part: 'body', dmg: PANE.boss, force: 0, dx: 0.01, dz: 0.01, chain: true }))
      return
    }
    S.all('fall', { e: e.id, i: P.d.i, x: Math.round(c.x * 100) / 100, z: Math.round(c.z * 100) / 100, by: p?.id ?? '' })
    S.traps.mem.window = Math.min(1, (S.traps.mem.window ?? 0) + 0.15)
    if (p) p.how = 'window'
    e.gone = true
    S.strike(p, e, { k: 'x', o: '', src: 'window', part: 'body', dmg: (e.hp + 200) * 8, force: 0, dx: 0.01, dz: 0.01, chain: true })
    if (e.st !== 'ko') S.knockout(e, p, { k: 'x', o: '', src: 'window' })
    if (p) S.goal(p, 'throwKo'), S.traps.combo(p, 'goingdown', c.x, c.z)
  }
  // Straight down from a place outside, without any glass
  drop(e, p, x, z) {
    const d = { i: -1, axis: 'x', s: -1 }
    if (e.boss) return
    this.out({ d }, p, e, { x, z })
  }
  tick() {
    const S = this.S
    for (const P of this.list) {
      if (P.s < OPEN || S.t < P.until) continue
      if (P.d.out && P.s === OPEN) {
        P.s = SHUTTER
        P.until = S.t + PANE.shutter
        this.tell(P, 'shutter')
        continue
      }
      // New glass only while nobody stands there.
      const near = (q) => Math.hypot(q.x - P.d.x, q.z - P.d.z) < P.d.w / 2 + 1.5
      if (!P.d.out && ([...S.players.values()].some(near) || [...S.enemies.values()].some((q) => q.st !== 'ko' && near(q)))) continue
      P.s = WHOLE
      P.hp = PANE.hp
      if (!P.d.out) this.way(P, true)
      this.tell(P, 'new')
    }
  }
}
