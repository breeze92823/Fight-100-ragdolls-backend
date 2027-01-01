// Machines of the School and the Tower. They are more methods of Traps (see traps.js): use_<kind> = E was
// pressed there, burst_<kind> = beaten to pieces, out_<kind> = time is up for the one inside.
import { CASH } from './balance.js'

const r2 = (v) => Math.round(v * 100) / 100
const fits = (e) => e.st !== 'ko' && e.st !== 'held' && e.st !== 'trap' && !e.immune && !e.decoy
const inArea = (e, [x0, z0, x1, z1]) => e.x >= x0 && e.x <= x1 && e.z >= z0 && e.z <= z1

export const MACHINE_RULES = {
  // --- The lock-in room when it is not a freezer: gas puffs them up, steam cooks them pink ------------------------
  full(p, e) {
    const S = this.S
    const { kind } = this.lock
    e.fullT = S.t + 9
    S.toughen(e, p)
    S.all('full', { e: e.id, k: kind, t: 3 })
    if (kind === 'steam') {
      e.pink = S.t + 14
      this.strike(p, e, 'freezer', 34, 0)
      if (e.st !== 'ko') S.status(e, 'scald', 3.5, p, '')
      return
    }
    // Up they float, and down they come.
    this.strike(p, e, 'freezer', 14, 0)
    if (e.st !== 'ko') S.status(e, 'dizzy', 3, p, '')
    S.later(3, () => S.enemies.has(e.id) && e.st !== 'ko' && this.strike(p, e, 'freezer', 30, 6, S.r() - 0.5, S.r() - 0.5))
  },

  // --- School -----------------------------------------------------------------------------------------------
  use_bunsen(M, p) {
    const S = this.S
    if (!this.ready(M, p)) return
    M.cd = S.t + 45
    this.tell(M, { k: 'charge', by: p.id, t: 0.9 })
    S.later(0.9, () => {
      const { x } = M.m
      const z = M.m.z + Math.cos(M.m.a) * 0.9
      S.all('boom', { x: r2(x), z: r2(z), k: 'gas' })
      let n = 0
      for (const s of [-2.2, 0, 2.2]) n += S.blast(p, x + s, z, 2.2, 40 * this.power(p, 'machine', M), 9, null, 'gasbottle'), S.zone('fire', x + s, z + 0.3, 0.9, 4, p, { gen: 2 })
      this.ignite(x, z, 5, p)
      if (n) this.used(p, 'machine', n)
      S.hurtNear(x, z, 2.2, 16)
    })
  },
  // Twelve balls at whoever can be seen from there
  use_cannon(M, p) {
    const S = this.S
    if (!this.ready(M, p)) return
    M.cd = S.t + 40
    this.tell(M, { k: 'charge', by: p.id, t: 0.6 })
    const { x, z } = M.m
    for (let i = 0; i < 12; i++) S.later(0.6 + i * 0.22, () => {
      const list = [...S.enemies.values()].filter((e) => fits(e) && Math.hypot(e.x - x, e.z - z) < 17 && S.nav.ray(x, z + Math.cos(M.m.a) * 1.3, e.x, e.z) > 0.96)
      const e = list[Math.floor(S.r() * list.length)]
      const [tx, tz] = e ? [e.x, e.z] : [x + Math.sin(M.m.a + S.r() - 0.5) * 9, z + Math.cos(M.m.a + S.r() - 0.5) * 9]
      const d = Math.hypot(tx - x, tz - z) || 1
      S.all('shotball', { m: M.id, x: r2(tx), z: r2(tz), t: r2(d / 15) })
      S.later(d / 15, () => {
        if (e && S.enemies.has(e.id) && fits(e)) this.strike(p, e, 'machine', 26, 7, (tx - x) / d, (tz - z) / d), this.used(p, 'machine')
        if (i % 4 === 0 && S.L.roomAt(tx, tz)) S.spawnObj('dodgeball', tx, 0.4, tz)
      })
    })
  },
  // With somebody in the arms: in with them. Otherwise it folds over those who stand in front of it.
  use_benches(M, p) {
    const S = this.S
    if (p.holdE) return this.putIn(M, p)
    if (!this.ready(M, p)) return
    M.cd = S.t + 25
    const dz = Math.cos(M.m.a)
    this.tell(M, { k: 'in', by: p.id })
    let n = 0
    for (const e of [...S.enemies.values()]) {
      const far = (e.z - M.m.z) * dz
      if (!fits(e) || e.boss || Math.abs(e.x - M.m.x) > M.m.wide || far < -1 || far > 2.6 || ++n > 5) continue
      const x = e.x
      if (!this.trap(p, e, 'benches', 4, null, { x, z: M.m.in[1], a: M.m.a })) continue
      S.later(3.8, () => {
        if (e.trap?.k !== 'benches') return
        this.release(e, 'dazed')
        e.z = M.m.out[1]
        this.strike(p, e, 'machine', 40, 8, 0, dz)
      })
    }
    if (n) this.used(p, 'machine', Math.min(5, n)), p && n >= 3 && S.cash(p, CASH.trick * n, 'FOLDED!')
  },
  out_benches(M, e, p, mul, dx, dz) {
    this.strike(p, e, 'machine', 44 * mul, 9, dx, dz)
  },
  use_locker(M, p) {
    this.putIn(M, p)
    if ([...this.mach.values()].filter((q) => q.m.k === 'locker' && q.e).length > 1) this.combo(p, 'detention', M.m.x, M.m.z)
  },
  out_locker(M, e, p, mul) {
    this.strike(p, e, 'machine', (M.kicked ? 40 : 16) * mul, M.kicked ? 5 : 0)
    M.kicked = false
    if (e.st !== 'ko') this.S.status(e, 'dizzy', 3.5, p, '')
  },
  // A kick against the locker lets them out at once, seeing stars.
  kick_locker(M, p) {
    const e = this.S.enemies.get(M.e)
    if (!e?.trap) return false
    M.kicked = true
    e.trap.by = p.id
    e.until = this.S.t
    this.tell(M, { k: 'hit', by: p.id })
    return true
  },
  burst_boiler(M, p, x, z) {
    const S = this.S
    const n = S.blast(p, x, z, 5.5, 46 * this.power(p, 'machine', M), 12, null, 'boiler')
    for (const e of S.enemies.values()) if (fits(e) && Math.hypot(e.x - x, e.z - z) < 5.5) S.status(e, 'scald', 3, p, '')
    S.zone('water', x, z, 2.6, 24, p)
    S.spawnObj('hotpipe', x + 0.5, 0.8, z)
    if (n) this.used(p, 'hot', n)
  },
  use_curtain(M, p) {
    const S = this.S
    if (!this.ready(M, p)) return
    M.cd = S.t + 50
    this.tell(M, { k: 'drop', by: p.id })
    S.later(0.5, () => {
      let n = 0
      for (const e of [...S.enemies.values()]) if (fits(e) && inArea(e, M.m.area) && ++n <= 7) {
        this.strike(p, e, 'machine', 16, 0)
        if (e.st !== 'ko') S.status(e, 'blind', 4, p, ''), this.trap(p, e, 'curtain', 4.5)
      }
      if (n) this.used(p, 'machine', Math.min(7, n)), S.say([...S.enemies.values()].find((e) => e.trap?.k === 'curtain') ?? { sayT: 1e9 }, 'blind', 1)
    })
  },
  // Two different flasks on one spot within a few seconds
  flask(kind, x, z, p) {
    const S = this.S
    const list = (this.flasks = (this.flasks ?? []).filter((f) => S.t - f.t < 12))
    const i = list.findIndex((f) => f.kind !== kind && Math.hypot(f.x - x, f.z - z) < 2.2)
    if (i < 0) return void list.push({ kind, x, z, t: S.t })
    list.splice(i, 1)
    S.all('boom', { x: r2(x), z: r2(z), k: 'foam' })
    S.blast(p, x, z, 3.2, 50, 10, null, 'flaskpurple')
    this.combo(p, 'chemistry', x, z)
  },
  // A ball or a ragdoll through the hoop, while it hangs
  hoopAt(x, z, r) {
    return (this.S.L.points?.hoops ?? []).find((h) => Math.hypot(h[0] - x, h[1] - z) < r && [...this.S.objs.values()].some((o) => o.t === 'hoop' && o.st === 'fixed' && Math.hypot(o.x - h[0], o.z - h[1]) < 1.6))
  },
  dunk(p, o) {
    const S = this.S
    const th = p.thrown.get(o)
    if (!th || th.dunk || !['basketball', 'dodgeball'].includes(th.ty)) return
    const h = this.hoopAt(th.x, th.z, 16)
    if (!h) return
    th.dunk = true
    S.all('dunk', { x: h[0], z: h[1], by: p.id })
    this.combo(p, 'slamdunk', h[0], h[1])
    for (const e of S.enemies.values()) if (fits(e) && Math.hypot(e.x - h[0], e.z - h[1]) < 3) S.status(e, 'dizzy', 2, p, '')
  },

  // The lift while the floor is not done: one goes up and down inside, and comes out dizzy.
  use_liftbox(M, p) {
    if (this.S.lift.open) return this.no(p, 'lift')
    this.putIn(M, p)
  },
  out_liftbox(M, e, p, mul, dx, dz) {
    this.strike(p, e, 'machine', 30 * mul, 5, dx, dz)
    if (e.st !== 'ko') this.S.status(e, 'dizzy', 4, p, '')
  },

  // --- Tower -----------------------------------------------------------------------------------------------
  use_revolve(M, p) {
    this.putIn(M, p)
  },
  out_revolve(M, e, p, mul, dx, dz) {
    this.shootOut(e, p, 46 * mul, dx, dz)
    if (e.st !== 'ko') this.S.status(e, 'dizzy', 2.5, p, '')
  },
  // Flies out and bowls over those in the way
  shootOut(e, p, dmg, dx, dz) {
    const S = this.S
    const [x0, z0] = [e.x, e.z]
    this.strike(p, e, 'machine', dmg, 13, dx, dz)
    for (const q of [...S.enemies.values()]) {
      const a = (q.x - x0) * dx + (q.z - z0) * dz
      if (q !== e && fits(q) && a > -0.2 && a < 7 && Math.abs((q.x - x0) * dz - (q.z - z0) * dx) < 0.95) this.strike(p, q, 'machine', 34, 9, dx, dz)
    }
  },
  // The belt runs for a while and takes along whoever is on it or near it.
  use_belt(M, p) {
    const S = this.S
    const e = p.holdE && S.enemies.get(p.holdE)
    if (!(M.run > S.t) && !this.ready(M, p)) return
    if (!(M.run > S.t)) (M.run = S.t + 8), (M.cd = S.t + 32), (M.by = p.id), this.tell(M, { k: 'charge', by: p.id, t: 8 })
    if (e) S.letGo(e), (e.x = M.m.area[0] + 0.6), (e.z = (M.m.area[1] + M.m.area[3]) / 2)
  },
  tick_belt(M, dt) {
    const S = this.S
    if (!(M.run > S.t)) return
    const p = S.players.get(M.by) ?? null
    const [x0, z0, x1, z1] = M.m.area
    for (const e of [...S.enemies.values()]) {
      if (!fits(e) || e.boss || !inArea(e, [x0 - 0.3, z0 - 1.1, x1, z1 + 1.1])) continue
      e.z += ((z0 + z1) / 2 - e.z) * Math.min(1, dt * 4)
      e.x += dt * 2.6
      if (e.st !== 'down') e.st = 'stun', e.until = S.t + 0.5
      if (e.x < x1 - 0.2) continue
      e.x = x1 + 1.7
      S.all('scan', { e: e.id, x: r2(x1), z: r2((z0 + z1) / 2) })
      this.strike(p, e, 'machine', 42, 8, 1, 0)
      if (e.st !== 'ko') S.status(e, 'shock', 1.2, p, '')
      this.used(p, 'machine')
    }
  },
  use_copier(M, p) {
    const S = this.S
    const e = S.enemies.get(p.holdE)
    if (!e) return this.no(p, 'ragdoll')
    if (!this.ready(M, p)) return
    M.cd = S.t + 4
    S.letGo(e)
    e.x = M.m.out[0]
    e.z = M.m.out[1]
    e.copies = (e.copies ?? 0) + 1
    this.tell(M, { k: 'run', by: p.id })
    S.all('copy', { e: e.id, m: M.id, seed: e.seed, by: p.id })
    this.used(p, 'machine')
    this.strike(p, e, 'machine', 30, 3, 0, Math.cos(M.m.a))
    if (e.st !== 'ko') S.status(e, 'blind', 2.5, p, '')
    if (e.copies < 2) return
    this.combo(p, 'paperjam', e.x, e.z)
    M.cd = S.t + 20
    S.all('boom', { x: r2(e.x), z: r2(e.z), k: 'foam' })
    S.blast(p, e.x, e.z, 2.8, 44, 9, null, 'copier')
  },
  use_pool(M, p) {
    this.putIn(M, p)
  },
  out_pool(M, e, p, mul) {
    const S = this.S
    S.zone('water', e.x, e.z, 2.2, 18, p)
    this.strike(p, e, 'machine', 26 * mul, 4, Math.sin(M.m.a), Math.cos(M.m.a))
    if (e.st !== 'ko') S.status(e, 'dizzy', 2, p, '')
  },
  use_winlift(M, p) {
    this.putIn(M, p)
  },
  out_winlift(M, e, p) {
    this.S.panes.drop(e, p, M.m.x, M.m.z - 1.4)
  },
  // Three gusts from the rotor: everybody on the roof is blown away from it, out of broken windows too.
  use_heli(M, p) {
    const S = this.S
    if (!this.ready(M, p)) return
    M.cd = S.t + 55
    this.tell(M, { k: 'charge', by: p.id, t: 5 })
    for (let i = 0; i < 3; i++) S.later(1.4 + i * 1.3, () => {
      const [x, z] = M.m.at
      let n = 0
      S.all('gust', { x, z })
      for (const e of [...S.enemies.values()]) {
        const d = Math.hypot(e.x - x, e.z - z)
        if (!fits(e) || d > 11 || !M.m.rooms.includes(S.L.roomAt(e.x, e.z))) continue
        n++
        S.strike(p, e, { k: 'x', o: '', src: 'heli', part: 'body', dmg: 15 * this.power(p, 'machine', M), force: 9 - d * 0.35, dx: (e.x - x) / (d || 1), dz: (e.z - z) / (d || 1) })
      }
      if (n) this.used(p, 'machine', n)
      for (const q of S.players.values()) if (Math.hypot(q.x - x, q.z - z) < 7) S.hurt(q, 0, null, 'wind', x, z, 7)
    })
  },

  // --- Events that only some maps have --------------------------------------------------------------------------
  mapEvent(id, time) {
    const S = this.S
    const calm = (f) => { for (const e of S.enemies.values()) if (!e.boss && !e.immune && e.st !== 'ko' && e.st !== 'trap' && e.st !== 'held') f(e) }
    if (id === 'bell') {
      // Everybody changes rooms.
      S.all('ring', {})
      calm((e) => {
        if (e.st !== 'calm' && e.st !== 'walk') return e.anger ? S.r() < 0.5 && S.brain.calmDown(e) : undefined
        if (e.station) e.station.by = 0
        e.station = null
        S.brain.rise(e)
        e.st = 'walk'
      })
    } else if (id === 'firedrill' || id === 'robots') {
      if (id === 'firedrill') for (const [x, z] of S.L.points.burst) S.all('drop', { x, z, k: 'water', t: 1 }), S.later(1, () => S.zone('water', x, z, 2.3, time, null))
      else for (const o of S.objs.values()) if (o.t === 'robot' && (o.st === 'placed' || o.st === 'loose')) for (let i = 1; i < 5; i++) S.later(i * 3, () => o.st !== 'gone' && o.st !== 'held' && S.blast(null, o.x, o.z, 2.2, 16, 7, null, 'robot') && S.all('boom', { x: o.x, z: o.z, k: 'dust' }))
    } else if (id === 'test') calm((e) => !e.anger && (S.brain.rise(e), (e.st = 'stun'), (e.until = S.t + time * 0.8)))
    else if (id === 'pool') for (const [x, z] of S.L.points.burst) S.all('drop', { x, z, k: 'water', t: 1 }), S.later(1, () => S.zone('foam', x, z, 2.2, time, null))
    else if (id === 'storm') for (let i = 0; i < 5; i++) S.later(3 + i * 4, () => {
      const [x0, z0, w, d] = S.L.points.leaks
      const [x, z] = [r2(x0 + S.r() * w), r2(z0 + S.r() * d)]
      S.all('drop', { x, z, k: 'bolt', t: 1.4 })
      S.later(1.4, () => (S.blast(null, x, z, 1.9, 40, 9, null, 'cable'), S.hurtNear(x, z, 1.5, 16)))
    })
    else if (id === 'cleaner') for (const [x, z] of S.L.points.burst.slice(0, 3)) S.later(2 + S.r() * 6, () => (S.all('drop', { x, z, k: 'water', t: 1.2 }), S.later(1.2, () => (S.zone('slip', x, z, 2, 16, null), S.spawnObj('bucket', x, 3, z), S.blast(null, x, z, 1.1, 24, 6, null, 'bucket')))))
  },
  tickMachines(dt) {
    for (const M of this.mach.values()) this['tick_' + M.m.k]?.(M, dt)
  },
}
