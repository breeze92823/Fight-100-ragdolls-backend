// Traps: doors that slam and lock, things that pin ragdolls down, machines, hot and cold, fire that
// spreads, electricity, what ragdolls learn from all that, and the ragdolls with a job. One per fight,
// owned by the Stage, which stays the only one to change health, count and Cash.
//
// Out (to everybody, `by` = the player who did it): door, mach, freezer, trap, untrap, fill, splash,
// evade, combo, act, dark, zoneoff, weak.
import { CASH, CLASS, lv } from './balance.js'
import { EFFECTS, OBJ } from './objects.js'
import { num, r2 } from './place.js'
import { MACHINE_RULES } from './machines.js'
import { BOSS_PIN, COMBOS, COOLDOWN, DOOR, FIRST_COMBO, FREEZER, HOLD_IN, masteryOf, MEMORY, PINS, SPECIALS, STANDING, TIPS, twistOf, UPGRADES, VARIETY, WEAK_MUL } from './trapdata.js'

const OPEN = 0
const CLOSED = 1
const JAM = 2
const GONE = 3
const REACH = 3
const BUSY = ['down', 'getup', 'held', 'ko', 'trap', 'stun', 'dazed', 'dash', 'enter'] // cannot start anything of their own
const ang = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

export class Traps {
  constructor(S) {
    this.S = S
    const { doors, machines, points, lock } = S.L
    const on = doors.length > 0
    this.lock = lock ?? null // the lock-in room of this floor
    this.doors = doors.map((d) => ({ d, i: d.i, s: OPEN, hp: DOOR.hp, back: 0, hold: 0, barr: false, crack: 0, bangT: 0, cells: S.nav.doorCells(d) }))
    this.mach = new Map(machines.map((m) => [m.id, { m, id: m.id, hp: m.hp ?? 0, stage: 0, cd: 0, e: 0, sup: false }]))
    // The lift's door stays shut, and nobody can open or break it, until the floor is done.
    for (const D of this.doors) if (D.d.lift) (D.s = CLOSED), this.S.nav.setCells(D.cells, true)
    this.fz = { on: false, cold: 0, until: 0, cd: 0, by: '' }
    this.mem = {}
    this.comboT = {}
    this.act = 1
    this.actT = 0
    this.slow = 0
    this.twist = twistOf(S.now())
    this.steps = [0.5, 0]
    // Every fight starts a little different: one machine is supercharged, one is out of order for a while.
    if (on && points.random.length > 1) {
      const list = points.random
      const a = Math.floor(S.r() * list.length)
      this.mach.get(list[a]).sup = true
      this.mach.get(list[(a + 1 + Math.floor(S.r() * (list.length - 1))) % list.length]).cd = 90 + S.r() * 90
    }
  }
  get on() {
    return this.doors.length > 0
  }
  info() {
    const T = this.S.t
    return {
      d: this.doors.map((d) => [d.s, Math.round(d.hp)]), m: [...this.mach.values()].map((m) => this.mInfo(m)), fz: this.fInfo(), act: this.act, tw: this.twist.id,
      t: [...this.S.enemies.values()].filter((e) => e.trap).map((e) => ({ e: e.id, k: e.trap.k, o: e.trap.o, x: r2(e.x), z: r2(e.z), a: r2(e.a), t: r2(e.until - T) })),
      f: [...this.S.objs.values()].filter((o) => o.fill).map((o) => [o.id, o.fill]),
    }
  }
  mInfo(m) {
    return { id: m.id, s: m.stage, cd: r2(Math.max(0, m.cd - this.S.t)), sup: m.sup ? 1 : 0, e: m.e }
  }
  fInfo() {
    const f = this.fz
    return { on: f.on ? 1 : 0, c: r2(f.cold), cd: r2(Math.max(0, f.cd - this.S.t)) }
  }
  tell(m, x = {}) {
    this.S.all('mach', { ...this.mInfo(m), ...x })
  }

  // --- How strong a trap is: practice, upgrades, the twist of the week, a supercharged machine -----------------------
  power(p, tactic, m) {
    let k = 1
    if (p) {
      k += 0.08 * masteryOf(p.prof.mast[tactic])
      for (const id of p.prof.ups) if (UPGRADES[id].of === tactic) k += 0.25
    }
    if (this.twist.id === 'heavy' && tactic === 'pin') k *= 1.5
    if (this.twist.id === 'spark' && tactic === 'zap') k *= 1.5
    return m?.sup ? k * 1.4 : k
  }
  // Something worked: the player gets better at it, the ragdolls remember it.
  used(p, tactic, n = 1) {
    this.mem[tactic] = Math.min(1, (this.mem[tactic] ?? 0) + MEMORY.add)
    if (!p) return
    p.prof.mast[tactic] = (p.prof.mast[tactic] ?? 0) + n
    this.S.goal(p, 'trap:' + tactic, n)
    this.S.goal(p, 'trap', n)
  }
  // Chance that a ragdoll sees this one coming. Never certain: somebody always falls for it.
  chance(tactic) {
    return Math.min(MEMORY.cap[this.S.lv] ?? 0.35, this.mem[tactic] ?? 0)
  }
  wary(e, tactic) {
    return !e.boss && e.mood < this.chance(tactic)
  }
  strike(p, e, tactic, dmg, force, dx = 0, dz = 0, o = '') {
    const S = this.S
    if (!S.enemies.has(e.id) || e.st === 'ko') return
    dmg *= this.power(p, tactic)
    if (e.boss && S.M.bosses[e.bossN]?.weak === tactic) (dmg *= WEAK_MUL), S.all('weak', { e: e.id })
    if (p) p.how = 'trap:' + tactic
    return S.strike(p, e, { k: 'x', o: '', src: o, part: 'body', dmg, force, dx: dx || 0.01, dz: dz || 0.01, chain: true })
  }
  combo(p, id, x, z) {
    const S = this.S
    if (S.t < (this.comboT[id] ?? 0)) return
    this.comboT[id] = S.t + 6
    S.all('combo', { id, x: r2(x), z: r2(z), by: p?.id ?? '' })
    if (!p) return
    S.cash(p, COMBOS[id].cash, COMBOS[id].name)
    S.goal(p, 'combo')
    const R = p.prof.recipes
    R[id] = (R[id] ?? 0) + 1
    if (R[id] === 1) S.to(p, 'recipe', { id, cash: S.cash(p, FIRST_COMBO) }), S.dirty(p)
  }
  // Different knockouts in a row pay a little more every time. Repeating one pays as always.
  variety(p, hit) {
    const key = hit.k === 'x' ? p.how || hit.src || 'x' : hit.o ? hit.k + hit.o : hit.mv ?? 'fist'
    p.how = ''
    if (p.kinds?.includes(key)) p.kinds = [key]
    else (p.kinds ??= []).push(key)
    const n = p.kinds.length - 1
    if (n > 0 && n % 5 === 0) this.S.to(p, 'variety', { n })
    return Math.min(VARIETY.max, n * VARIETY.step)
  }

  // --- What players do -------------------------------------------------------------------------------------------------
  operate(p, m) {
    const S = this.S
    if (!S.playable(p)) return
    const id = String(m.id ?? '')
    if (m.do === 'splash') return this.splash(p)
    if (m.do === 'light') return this.light(p, num(m.x), num(m.z))
    if (m.do === 'stomp') return this.stomp(p, m.e)
    const reach = REACH + p.rtt * 5
    if (id[0] === 'd') {
      const D = this.doors[Number(id.slice(1))]
      if (D) {
        const { x, z } = D.d
        if (Math.hypot(x - p.x, z - p.z) > reach + 0.4) return
        if (D.d.lift) return D.s === CLOSED ? this.no(p, 'lift') : undefined
        if (m.do === 'hold') return void (p.holdDoor = m.on ? D.i + 1 : 0)
        if (S.t < (D.t ?? 0)) return
        if (this.lockT > S.t && D.s === CLOSED) return this.no(p, 'detention', this.lockT - S.t)
        D.t = S.t + 0.35
        if (m.do === 'bash') return D.s === CLOSED ? this.kick(D, p) : D.s === JAM ? this.sandwich(D, p) : D.s === OPEN && this.shut(D, p, true)
        return D.s === OPEN ? this.shut(D, p) : D.s === JAM ? this.sandwich(D, p) : D.s === CLOSED && this.open(D, p)
      }
    }
    if (/^o\d+$/.test(id)) return this.bashObj(p, S.objs.get(Number(id.slice(1))), m, reach)
    const M = this.mach.get(id)
    if (!M || Math.hypot(M.m.x - p.x, M.m.z - p.z) > reach) return
    if (m.do === 'bash') return this.bash(M, p, num(m.dmg, 10))
    if (S.t < (M.useT ?? 0)) return
    M.useT = S.t + 0.3
    if (M.stage === 3 && M.m.k !== 'dial') return this.no(p, 'broken')
    this['use_' + M.m.k]?.(M, p)
  }
  no(p, why, t = 0) {
    this.S.to(p, 'no', { why, t: r2(t) })
  }
  ready(M, p) {
    if (M.cd <= this.S.t && !M.e) return true
    this.no(p, 'machine', M.cd - this.S.t)
    return false
  }

  // --- Doors --------------------------------------------------------------------------------------------------------------
  tellDoor(D, k, p, x = {}) {
    this.S.all('door', { i: D.i, s: D.s, hp: Math.round(D.hp), k, by: p?.id ?? '', ...x })
  }
  setNav(D, closed) {
    this.S.nav.setCells(D.cells, closed)
    this.S.brain.flowT.clear()
  }
  // Where somebody is as seen from the doorway: [along it, across it]
  rel(D, q) {
    const { d } = D
    return d.axis === 'x' ? [q.x - d.x, q.z - d.z] : [q.z - d.z, q.x - d.x]
  }
  spot(D, side, far = 0.9) {
    return [D.d.x + D.d.nx * side * far, D.d.z + D.d.nz * side * far]
  }
  shut(D, p, hard = false) {
    const S = this.S
    const W = D.d.w / 2
    // Never through a player: it stops and opens again.
    for (const q of S.players.values()) {
      const [l, n] = this.rel(D, q)
      if (q.st === 'play' && Math.abs(l) < W && Math.abs(n) < 0.55) return this.tellDoor(D, 'stop', p)
    }
    const inside = []
    const near = []
    for (const e of S.enemies.values()) {
      if (e.st === 'ko' || e.st === 'held' || e.st === 'trap' || e.immune || e.decoy) continue
      const [l, n] = this.rel(D, e)
      if (Math.abs(l) > W + 0.1 || Math.abs(n) > 1.15) continue
      ;(Math.abs(n) < 0.5 ? inside : near).push([e, l, n])
    }
    // Some have learned to push back; a door slammed with a hit is too fast for them.
    if (p && !hard) for (const [e] of [...inside, ...near]) if (!BUSY.includes(e.st) && S.r() < this.chance('slam')) {
      S.all('evade', { e: e.id, k: 'push' })
      S.say(e, 'learned', 1)
      return this.tellDoor(D, 'stop', p)
    }
    if (inside.some(([e]) => e.boss)) {
      for (const [e] of inside) if (e.boss) this.strike(p, e, 'slam', 45, 3), S.brain.interrupt(e, BOSS_PIN)
      this.used(p, 'slam')
      return this.tellDoor(D, 'stop', p)
    }
    D.s = CLOSED
    D.hp = DOOR.hp
    D.hold = 0
    D.barr = false
    D.crack = 0
    this.setNav(D, true)
    let hit = 0
    const wedge = inside.sort((a, b) => Math.abs(a[2]) - Math.abs(b[2]))[0]
    if (wedge) {
      const [e, l] = wedge
      const [x, z] = D.d.axis === 'x' ? [D.d.x + Math.max(-0.35, Math.min(0.35, l)), D.d.z] : [D.d.x, D.d.z + Math.max(-0.35, Math.min(0.35, l))]
      S.toughen(e, p)
      if (this.trap(p, e, 'wedge', DOOR.wedge * this.power(p, 'slam'), null, { x, z, a: Math.atan2(D.d.nx, D.d.nz) + (S.r() < 0.5 ? Math.PI : 0), door: D.i })) (D.s = JAM), hit++, this.strike(p, e, 'slam', 18, 0)
    }
    for (const [e, , n] of [...inside.filter((q) => q !== wedge), ...near]) {
      const side = n < 0 ? -1 : 1
      const [x, z] = this.spot(D, side, 1)
      if (Math.abs(n) < 0.5) (e.x = D.d.axis === 'x' ? e.x : x), (e.z = D.d.axis === 'x' ? z : e.z)
      if (e.st === 'calm' && e.seat) continue
      hit++
      S.all('squash', { e: e.id })
      this.strike(p, e, 'slam', 24, e.boss ? 3 : 9.6, D.d.nx * side, D.d.nz * side)
    }
    if (hit) this.used(p, 'slam', hit)
    this.tellDoor(D, 'shut', p, { hit })
  }
  unlock(D) {
    D.s = OPEN
    this.setNav(D, false)
    this.tellDoor(D, 'open')
  }
  open(D, p, k = 'open') {
    if (D.s !== CLOSED && D.s !== JAM) return
    D.s = OPEN
    this.setNav(D, false)
    for (const e of this.S.enemies.values()) if (e.trap?.door === D.i) this.release(e)
    this.tellDoor(D, k, p)
  }
  // Slammed again on the one who is stuck.
  sandwich(D, p) {
    const e = [...this.S.enemies.values()].find((q) => q.trap?.door === D.i)
    if (!e) return this.open(D, p)
    D.slams = (e.trap.n = (e.trap.n ?? 0) + 1)
    this.tellDoor(D, 'slam', p)
    this.S.all('squash', { e: e.id })
    this.combo(p, 'sandwich', e.x, e.z)
    this.used(p, 'slam')
    this.strike(p, e, 'slam', 38, 0, D.d.nx, D.d.nz)
    if (e.st !== 'ko' && e.trap && e.trap.n >= 3) this.open(D, p)
  }
  // Kicked open: whoever stands behind it flies.
  kick(D, p) {
    const S = this.S
    const from = this.rel(D, p)[1] < 0 ? -1 : 1
    this.open(D, p, 'kick')
    let n = 0
    for (const e of [...S.enemies.values()]) {
      const [l, m] = this.rel(D, e)
      if (e.st === 'ko' || e.st === 'held' || Math.abs(l) > D.d.w / 2 + 0.2 || m * -from < 0 || Math.abs(m) > 1.7) continue
      n++
      this.strike(p, e, 'slam', 30, 9, -D.d.nx * from, -D.d.nz * from)
    }
    if (n) this.used(p, 'slam', n), n > 1 && p && S.cash(p, CASH.trick * n, 'KNOCK KNOCK!')
  }
  // They got it off its hinges.
  burst(D, side, crew) {
    const S = this.S
    D.s = GONE
    D.back = S.t + DOOR.back
    this.setNav(D, false)
    const [x, z] = this.spot(D, -side, 1.2)
    this.tellDoor(D, 'burst', null, { x: r2(x), z: r2(z) })
    S.spawnObj('bigdoor', x, 0.3, z)
    S.hurtNear(x, z, 1.4, 14)
    for (const e of crew) (e.rage = S.t + 5), (e.st = e.anger ? 'chase' : 'walk'), S.say(e, 'angry', 0.6)
  }
  // Somebody cannot get where they want to go: a door is shut. Returns false when no door is to blame.
  stuck(e) {
    if (!this.doors.some((D) => !D.d.lift && (D.s === CLOSED || D.s === JAM))) return false
    const nav = this.S.nav
    let best = null
    let bd = 65535
    for (const D of this.doors) if (!D.d.lift && (D.s === CLOSED || D.s === JAM)) for (const side of [-1, 1]) {
      const [x, z] = this.spot(D, side)
      const f = nav.to(x, z)
      const c = f[nav.nearest(e.x, e.z)]
      if (c < bd) (bd = c), (best = [D, side])
    }
    if (!best) return false
    if (!e.seat) this.S.brain.free(e)
    e.st = 'bang'
    e.door = best[0].i
    e.side = best[1]
    e.guard = false
    return true
  }
  bang(e, dt) {
    const S = this.S
    const D = this.doors[e.door]
    if (!D || (D.s !== CLOSED && D.s !== JAM)) return void (e.st = e.boss || e.anger ? 'chase' : 'walk')
    if (e.solid > S.t) return void (e.vx = e.vz = 0)
    const [x, z] = this.spot(D, e.side, 0.75)
    const l = ((e.id % 3) - 1) * 0.6
    const tx = D.d.axis === 'x' ? x + l : x
    const tz = D.d.axis === 'x' ? z : z + l
    if (Math.hypot(e.x - tx, e.z - tz) > 0.8) return void S.brain.walkTo(e, tx, tz, 2.6, dt)
    S.brain.stand(e, dt)
    S.brain.faceTo(e, D.d.x, D.d.z, dt)
    D.crew ??= []
    D.crew.push(e)
    if (S.r() < 0.004) S.say(e, 'locked', 1)
  }
  tickDoors(dt) {
    const S = this.S
    for (const D of this.doors) {
      const crew = D.crew
      D.crew = null
      if (D.s === GONE && S.t > D.back && ![...S.players.values()].some((p) => Math.hypot(p.x - D.d.x, p.z - D.d.z) < 5)) (D.s = OPEN), (D.hp = DOOR.hp), this.tellDoor(D, 'back')
      if (D.s !== CLOSED || !crew?.length) continue
      let held = false
      if (D.hold < DOOR.hold) for (const p of S.players.values()) if (p.holdDoor === D.i + 1 && S.playable(p) && Math.hypot(p.x - D.d.x, p.z - D.d.z) < 3.2) held = true
      if (held) D.hold += dt
      else D.hp -= DOOR.rate * dt * (1 + DOOR.more * (Math.min(DOOR.crowd, crew.length) - 1) + (crew.some((e) => e.boss) ? 9 : 0))
      const c = Math.min(3, Math.floor((1 - D.hp / DOOR.hp) * 4))
      if (S.t > D.bangT || c > D.crack) (D.bangT = S.t + 0.9), (D.crack = Math.max(D.crack, c)), this.tellDoor(D, 'bang', null, { n: crew.length, held: held ? 1 : 0, side: crew[0].side })
      if (D.hp > 0) continue
      // Something heavy in front of it gives one more chance.
      const o = !D.barr && [...S.objs.values()].find((q) => (q.st === 'loose' || q.st === 'placed') && OBJ[q.t].cls === 'huge' && Math.hypot(q.x - D.d.x, q.z - D.d.z) < 1.5)
      if (o) (D.barr = true), (D.hp = DOOR.barricade), this.tellDoor(D, 'barricade', null, { o: o.id })
      else this.burst(D, crew[0].side, crew)
    }
  }
  sealed() {
    return this.on && this.doors.every((D) => !D.d.cold || D.s === CLOSED || D.s === JAM)
  }

  // --- Held by something: under a table, in a door, in the fryer --------------------------------------------------------------
  // k = what holds them, o = the object used up by it. Returns true when it worked.
  trap(p, e, k, time, o = null, x = {}) {
    const S = this.S
    if (e.st === 'ko' || e.st === 'trap' || e.immune || e.decoy) return false
    if (e.boss) return S.brain.interrupt(e, Math.min(BOSS_PIN, time)), false
    if (e.st === 'held') S.letGo(e)
    S.dropEnemyObj(e)
    S.brain.free(e)
    e.guard = false
    e.seat = 0
    e.vx = e.vz = 0
    e.st = 'trap'
    e.until = S.t + time
    e.trap = { k, o: o?.id ?? 0, by: p?.id ?? '', ...x }
    if (x.x !== undefined) (e.x = x.x), (e.z = x.z)
    if (x.a !== undefined) e.a = x.a
    e.y = x.y ?? S.L.floorY(e.x, e.z)
    if (p && !e.anger) S.brain.anger(e, p)
    if (o) (o.st = 'held'), (o.by = 'x' + e.id), (o.x = e.x), (o.z = e.z)
    S.all('trap', { e: e.id, k, o: o?.id ?? 0, t: r2(time), x: r2(e.x), z: r2(e.z), a: r2(e.a), by: p?.id ?? '' })
    return true
  }
  // Under or inside an object that was thrown, tipped or fell.
  pin(p, e, o) {
    const time = PINS[o.t]
    if (!time) return false
    if (!this.trap(p, e, o.t, time * this.power(p, 'pin'), o)) return false
    this.used(p, 'pin')
    this.S.say(e, 'pinned', 0.8)
    return true
  }
  pinned(e) {
    return e.st === 'trap' && !!PINS[e.trap?.k]
  }
  release(e, st = '') {
    const S = this.S
    const t = e.trap
    if (!t) return
    e.trap = null
    if (e.st === 'trap') {
      e.st = st || (STANDING.includes(t.k) || t.k === 'wedge' || t.k === 'cubicle' ? 'dazed' : 'getup')
      e.until = S.t + (e.st === 'dazed' ? 1.1 : 0.9)
      S.nav.free(e.x, e.z) || S.unstick(e)
      e.y = S.L.floorY(e.x, e.z)
    }
    S.all('untrap', { e: e.id })
    const o = S.objs.get(t.o)
    if (o?.by === 'x' + e.id) (o.by = ''), S.settle(o, e.x + Math.sin(e.a) * 1, 0.05, e.z + Math.cos(e.a) * 1, S.r() * 6)
    const D = t.door !== undefined && this.doors[t.door]
    if (D && D.s === JAM) (D.s = OPEN), this.setNav(D, false), this.tellDoor(D, 'open')
    const M = t.m && this.mach.get(t.m)
    if (M?.e === e.id) (M.e = 0), this.tell(M)
  }
  holdTick(e, dt) {
    const S = this.S
    const t = e.trap
    if (!t) return void (e.st = 'walk')
    if (t.run) return this.railRun(e, dt)
    if (STANDING.includes(t.k)) {
      // Stumbles about with it on
      if (S.t > (e.stumT ?? 0)) (e.stumT = S.t + 0.7), (e.stumA = S.r() * 6.3)
      if (t.k !== 'barrel') S.brain.move(e, Math.sin(e.stumA), Math.cos(e.stumA), 0.9, dt, false)
      if (t.k === 'ladder') e.a += dt * 7
      const o = S.objs.get(t.o)
      if (o) (o.x = e.x), (o.z = e.z)
    } else if (PINS[t.k] && S.t > (t.call ?? 0)) (t.call = S.t + 0.6), this.callHelp(e)
    if (S.t < e.until) return
    const M = t.m && this.mach.get(t.m)
    if (M) return this.comeOut(M, e)
    this.release(e)
  }
  // Friends run over and lift: a pinned ragdoll is bait.
  callHelp(e) {
    const S = this.S
    let n = 0
    let best = null
    let bd = 9
    for (const q of S.enemies.values()) {
      if (q.err?.id === e.id && q.st === 'errand') n++
      if (q === e || q.boss || q.seat || q.token || BUSY.includes(q.st) || q.st === 'errand' || q.st === 'wind' || q.st === 'flee' || q.st === 'bang' || q.immune || q.decoy || q.sp === 'coward') continue
      const d = Math.hypot(q.x - e.x, q.z - e.z)
      if (d < bd && S.nav.ray(q.x, q.z, e.x, e.z) > 0.8) (bd = d), (best = q)
    }
    if (n >= 2 || !best) return
    this.errand(best, { k: 'help', id: e.id, x: e.x, z: e.z }, 7)
    S.say(best, 'help', 0.7)
  }
  stomp(p, id) {
    const S = this.S
    const e = S.enemies.get(id)
    if (!e || !this.pinned(e) || STANDING.includes(e.trap.k) || S.t < (p.stompT ?? 0) || Math.hypot(e.x - p.x, e.z - p.z) > 1.6 + p.rtt * 5) return
    p.stompT = S.t + 0.8
    S.all('squash', { e: e.id, by: p.id })
    this.strike(p, e, 'pin', 28, 0)
  }
  // A machine that is an object: dents, sparks, then it goes off. A hard hit tips it over.
  bashObj(p, o, m, reach) {
    const S = this.S
    if (!o || !TIPS.includes(o.t) || (o.st !== 'placed' && o.st !== 'loose') || S.t < (o.bashT ?? 0) || Math.hypot(o.x - p.x, o.z - p.z) > reach + 0.6) return
    o.bashT = S.t + 0.2
    o.bash = (o.bash ?? 0) + Math.min(45, Math.max(4, num(m.dmg, 10)))
    const l = Math.hypot(o.x - p.x, o.z - p.z) || 1
    const dx = (o.x - p.x) / l
    const dz = (o.z - p.z) / l
    S.all('shake', { o: o.id, k: r2(Math.min(1, o.bash / 130)) })
    if (o.bash > 130) {
      o.bash = 0
      if (o.t === 'vending') {
        // Soda rocket: cans fly at whoever is in front.
        S.all('boom', { x: r2(o.x), z: r2(o.z), k: 'cans' })
        const list = [...S.enemies.values()].filter((e) => e.st !== 'ko' && !e.immune && Math.hypot(e.x - o.x, e.z - o.z) < 8 && S.nav.ray(p.x, p.z, e.x, e.z) > 0.9).slice(0, 6)
        list.forEach((e, i) => S.later(0.12 * i, () => this.strike(p, e, 'machine', 34, 7, e.x - o.x, e.z - o.z, 'can')))
      } else {
        S.all('boom', { x: r2(o.x), z: r2(o.z), k: 'song' })
        S.blast(p, o.x, o.z, 5, 34 * this.power(p, 'machine'), 9, null, 'jukebox')
        for (let i = 0; i < 4; i++) S.spawnObj('record', o.x + (S.r() - 0.5), 1, o.z + (S.r() - 0.5))
      }
      this.used(p, 'machine')
      return S.breakObj(o, p, o.x, 0.8, o.z)
    }
    if (!m.hard) return
    const e = [...S.enemies.values()].filter((q) => !BUSY.slice(2).includes(q.st) && !q.immune && !q.decoy).map((q) => [q, (q.x - o.x) * dx + (q.z - o.z) * dz, Math.abs((q.x - o.x) * dz - (q.z - o.z) * dx)]).filter(([, a, b]) => a > 0 && a < 2.4 && b < 0.9).sort((a, b) => a[1] - b[1])[0]?.[0]
    S.all('tip', { o: o.id, dx: r2(dx), dz: r2(dz), e: e?.id ?? 0 })
    if (!e) return
    S.later(0.35, () => {
      if (e.st === 'ko' || (o.st !== 'placed' && o.st !== 'loose')) return
      this.strike(p, e, 'pin', 46, 0, dx, dz, o.t)
      this.pin(p, e, o)
    })
  }

  // --- The freezer --------------------------------------------------------------------------------------------------------------
  use_dial(M, p) {
    const S = this.S
    const f = this.fz
    if (f.on) return (f.until = S.t), void 0
    if (f.cd > S.t) return this.no(p, 'machine', f.cd - S.t)
    if (!this.sealed()) return S.to(p, 'no', { why: 'doors', n: this.doors.filter((D) => D.d.cold && D.s === OPEN).length })
    this.startFreezer(p)
  }
  startFreezer(p) {
    const f = this.fz
    Object.assign(f, { on: true, until: this.S.t + FREEZER.run, by: p?.id ?? '', n: 0 })
    this.S.all('freezer', { ...this.fInfo(), by: f.by, k: 'on' })
  }
  tickFreezer(dt) {
    const S = this.S
    const f = this.fz
    const T = S.t
    const p = S.players.get(f.by) ?? null
    if (f.on) {
      if (T > f.until) (f.on = false), (f.cd = T + FREEZER.cooldown), S.all('freezer', { ...this.fInfo(), k: 'off' })
      else if (this.sealed()) f.cold = Math.min(1, f.cold + (dt / FREEZER.time) * this.power(p, 'freezer') * (this.twist.id === 'cold' ? 2 : 1))
      else f.cold = Math.max(0, f.cold - dt * 0.08)
    } else f.cold = Math.max(0, f.cold - dt * 0.12)
    if (S.tickN % 8 === 0 && (f.on || f.cold > 0)) S.all('freezer', this.fInfo())
    if (!f.on && f.cold <= 0) return
    const cold = this.lock.kind === 'cold'
    const level = f.cold >= 1 ? 3 : f.cold > 0.4 ? 2 : f.cold > 0.05 ? 1 : 0
    let n = 0
    for (const e of S.enemies.values()) {
      if (e.st === 'ko' || e.immune || e.decoy || S.M.bosses[e.bossN]?.cold) continue
      const half = e.trap?.k === 'wedge' && this.doors[e.trap.door].d.cold
      if (!half && S.L.roomAt(e.x, e.z) !== this.lock.room) continue
      if (cold) (e.cold = level), (e.coldT = T + 5)
      if (cold && half && level > 1) this.combo(p, 'coldfeet', e.x, e.z), T > (e.nipT ?? 0) && ((e.nipT = T + 1.2), this.strike(p, e, 'freezer', 16, 0))
      if (level === 2 && T > (e.brrT ?? 0)) (e.brrT = T + 3 + S.r() * 3), S.say(e, cold ? 'cold' : 'stuffy', 0.5)
      if (level === 3 && !cold) {
        if (e.fullT > T || e.st === 'held' || e.st === 'trap') continue
        this.full(p, e)
        n++
      } else if (level === 3 && !(e.solid > T)) {
        S.toughen(e, p)
        if (e.boss) this.strike(p, e, 'freezer', 40, 0), S.status(e, 'frozen', 5, p, ''), (e.solid = T + 6)
        else (e.solid = T + FREEZER.solid), this.strike(p, e, 'freezer', 26, 0), e.st !== 'ko' && S.status(e, 'frozen', FREEZER.solid, p, '')
        n++
      } else if (level && !BUSY.includes(e.st) && !e.boss && this.sealed() && e.st !== 'bang' && !(e.solid > T)) S.brain.rise(e), this.stuck(e)
    }
    if (n) this.used(p, 'freezer', n), n >= 3 && p && S.goal(p, 'freeze3')
    if (level > 1 && S.tickN % 22 === 0) for (const q of S.players.values()) if (q.room === this.lock.room) S.hurt(q, FREEZER.hurt, null, this.lock.kind, q.x, q.z)
    if (cold && level > 1) for (const z of S.zones) if (z.k === 'water' && S.L.roomAt(z.x, z.z) === this.lock.room) S.dropZone(z), S.zone('ice', z.x, z.z, z.r, 20, p), this.combo(p, 'icerink', z.x, z.z)
  }
  // A heavy hit on somebody who is frozen solid
  shatter(p, e, hit) {
    const S = this.S
    if (!(e.solid > S.t) || hit.k === 'x' || e.st === 'ko') return
    if (!hit.hard && hit.k !== 't' && hit.mv !== 'hard' && hit.mv !== 'kick' && !['heavy', 'huge'].includes(OBJ[hit.o]?.cls)) return
    e.solid = 0
    e.frozen = 0
    S.all('shatter', { e: e.id, by: p?.id ?? '' })
    this.combo(p, 'shattered', e.x, e.z)
    S.later(0.05, () => this.strike(p, e, 'freezer', 60, 8, hit.dx, hit.dz))
    S.later(0.1, () => { for (const q of [...S.enemies.values()]) if (q !== e && q.st !== 'held' && Math.hypot(q.x - e.x, q.z - e.z) < 1.8) this.strike(p, q, 'freezer', 14, 4, q.x - e.x, q.z - e.z) })
  }

  // --- Hot water, hot oil ----------------------------------------------------------------------------------------------------------
  vessel(p) {
    const o = this.S.objs.get(p.hold)
    return o && (o.t === 'pot' || o.t === 'bucket') ? o : null
  }
  fill(o, f, p) {
    o.fill = f
    this.S.all('fill', { o: o.id, f, by: p?.id ?? '' })
  }
  use_sink(M, p) {
    const o = this.vessel(p)
    if (!o) return this.no(p, 'vessel')
    this.fill(o, 'water', p)
    this.tell(M, { k: 'pour', by: p.id })
  }
  use_stove(M, p) {
    const S = this.S
    const o = this.vessel(p)
    if (!o) return this.no(p, 'vessel')
    if (o.fill !== 'water') return this.no(p, o.fill ? 'filled' : 'empty')
    if (M.cd > S.t) return this.no(p, 'machine', M.cd - S.t)
    if (o.heat) return
    o.heat = true
    const t = 2.2 / this.power(p, 'hot', M)
    this.tell(M, { k: 'heat', by: p.id, t: r2(t) })
    S.later(t, () => {
      o.heat = false
      if (o.fill === 'water' && p.hold === o.id && Math.hypot(M.m.x - p.x, M.m.z - p.z) < 5) this.fill(o, 'hot', p)
    })
  }
  use_fryer(M, p) {
    if (p.holdE) return this.putIn(M, p)
    const o = this.vessel(p)
    if (!o) return this.no(p, 'fryer')
    if (M.cd > this.S.t) return this.no(p, 'machine', M.cd - this.S.t)
    this.fill(o, 'oil', p)
    this.tell(M, { k: 'dip', by: p.id })
  }
  splash(p) {
    const S = this.S
    const o = this.vessel(p)
    if (!o?.fill || S.t < (p.splashT ?? 0)) return
    p.splashT = S.t + 0.5
    const f = o.fill
    this.fill(o, '', p)
    const dx = Math.sin(p.a)
    const dz = Math.cos(p.a)
    S.all('splash', { f, x: r2(p.x), z: r2(p.z), dx: r2(dx), dz: r2(dz), by: p.id })
    const list = []
    for (const e of S.enemies.values()) {
      const x = e.x - p.x
      const z = e.z - p.z
      const d = Math.hypot(x, z)
      if (e.st === 'ko' || e.st === 'held' || e.immune || d > 4.8 || (d > 0.8 && (x * dx + z * dz) / d < 0.84) || S.nav.ray(p.x, p.z, e.x, e.z, 0.4) < 0.9) continue
      list.push([e, d])
    }
    let n = 0
    for (const [e] of list.sort((a, b) => a[1] - b[1])) if (n < 4 && this.pour(p, e, f)) n++
    const k = S.nav.ray(p.x, p.z, p.x + dx * 2.8, p.z + dz * 2.8)
    this.puddle(p, f, p.x + dx * 2.8 * k, p.z + dz * 2.8 * k)
    if (n && f !== 'water') this.used(p, 'hot', n)
  }
  puddle(p, f, x, z) {
    const k = this.power(p, 'hot')
    if (f === 'oil') this.S.zone('slip', x, z, 1.6, 22 * k, p, { oil: 1 })
    else this.S.zone('water', x, z, 1.4, 16, p)
  }
  // The pot was thrown, dropped or broken with something in it.
  spill(o, x, z, p) {
    const f = o.fill
    if (!f) return
    this.fill(o, '', p)
    this.S.all('splash', { f, x: r2(x), z: r2(z), dx: 0, dz: 0, by: p?.id ?? '' })
    let n = 0
    for (const e of [...this.S.enemies.values()]) if (e.st !== 'ko' && e.st !== 'held' && Math.hypot(e.x - x, e.z - z) < 1.7 && this.pour(p, e, f)) n++
    this.puddle(p, f, x, z)
    if (n && f !== 'water') this.used(p, 'hot', n)
  }
  pour(p, e, f) {
    const S = this.S
    if (f !== 'water' && p && this.dodge(p, e)) return false
    S.toughen(e, p)
    const held = this.pinned(e)
    const dx = e.x - (p?.x ?? e.x)
    const dz = e.z - (p?.z ?? e.z)
    if (f === 'water') {
      e.burn = 0
      this.strike(p, e, 'slip', 4, 2, dx, dz)
      return true
    }
    if (f === 'oil') e.oily = S.t + 14
    this.strike(p, e, 'hot', f === 'oil' ? 34 : 27, 2, dx, dz)
    if (e.st === 'ko') return true
    if (held && f === 'oil') {
      this.combo(p, 'deepfried', e.x, e.z)
      this.release(e)
      S.status(e, 'burn', 3, p, '')
    } else S.status(e, 'scald', f === 'oil' ? 3 : 4, p, '')
    return true
  }
  // Somebody who sees it coming may save themselves.
  dodge(p, e) {
    const S = this.S
    if (e.boss || e.seat || BUSY.includes(e.st) || e.st === 'errand' || e.st === 'bang' || e.st === 'stagger' || e.blind > S.t || S.t < (e.dodgeT ?? 0)) return false
    if (Math.cos(ang(Math.atan2(p.x - e.x, p.z - e.z), e.a)) < 0.1) return false
    if (S.r() > Math.min(MEMORY.cap[S.lv] ?? 0.35, (MEMORY.dodge[S.lv] ?? 0.15) + this.chance('hot'))) return false
    e.dodgeT = S.t + MEMORY.again
    S.brain.free(e)
    const r = S.r()
    if (r < 0.15) {
      S.all('evade', { e: e.id, k: 'fail' })
      this.S.later(0.2, () => this.strike(p, e, 'slip', 5, 6.8, S.r() - 0.5, S.r() - 0.5))
      return false
    }
    const k = e.hold && r < 0.6 ? 'shield' : r < 0.35 ? 'shield' : r < 0.65 ? 'duck' : 'side'
    if (k === 'shield' && !e.hold) S.giveObj(e, 'tray')
    if (k === 'side') {
      const s = S.r() < 0.5 ? -1 : 1
      const x = -Math.cos(p.a) * s
      const z = Math.sin(p.a) * s
      const free = S.nav.ray(e.x, e.z, e.x + x * 1.5, e.z + z * 1.5)
      e.x += x * 1.5 * free
      e.z += z * 1.5 * free
    }
    e.st = 'dodge'
    e.until = S.t + 0.6
    S.all('evade', { e: e.id, k })
    S.say(e, 'dodged', 0.6)
    return true
  }

  // --- Fire, gas, flour, foam ------------------------------------------------------------------------------------------------------------
  // Something burning at a place: what can catch fire there?
  ignite(x, z, r, p, gen = 0) {
    const S = this.S
    for (const q of [...S.zones]) {
      if (!S.zones.includes(q) || Math.hypot(q.x - x, q.z - z) > q.r + r) continue
      if (q.oil && gen < 3) {
        S.dropZone(q)
        this.combo(p, 'flambe', q.x, q.z)
        this.used(p, 'fire')
        S.later(0.15, () => S.zone('fire', q.x, q.z, q.r * 1.1, 8 * this.power(p, 'fire'), p, { gen: gen + 1 }))
      } else if (q.k === 'gas') this.gasBoom(q, p)
      else if (q.k === 'smoke' && q.flour) {
        S.dropZone(q)
        this.combo(p, 'dustboom', q.x, q.z)
        this.used(p, 'fire')
        S.all('boom', { x: q.x, z: q.z, k: 'gas' })
        S.blast(p, q.x, q.z, 3.6, 52 * this.power(p, 'fire'), 11, null, 'flour')
      }
    }
  }
  gasBoom(q, p) {
    const S = this.S
    S.dropZone(q)
    this.used(p, 'fire')
    S.all('boom', { x: q.x, z: q.z, k: 'gas' })
    S.blast(p, q.x, q.z, 4.6, 66 * this.power(p, 'fire'), 12, null, 'gasbottle')
    S.hurtNear(q.x, q.z, 3.4, 18)
    S.zone('fire', q.x, q.z, 1.8, 5, p, { gen: 2 })
  }
  // The flamethrower pointed at a puddle
  light(p, x, z) {
    if (!p.own || p.prof.weapon !== 'flamethrower' || Math.hypot(x - p.x, z - p.z) > 7) return
    this.ignite(x, z, 0.3, p)
  }
  // Called for every new zone: water and foam against fire.
  onZone(o) {
    const S = this.S
    const p = S.players.get(o.by) ?? null
    if (o.k === 'fire') return
    if (o.k !== 'water' && o.k !== 'foam') return
    for (const f of [...S.zones]) {
      if (f.k !== 'fire' || Math.hypot(f.x - o.x, f.z - o.z) > f.r + o.r * 0.8) continue
      S.dropZone(f, 'steam')
      if (o.k !== 'foam') continue
      this.combo(p, 'steambath', f.x, f.z)
      for (const e of S.enemies.values()) if (e.st !== 'ko' && !e.immune && Math.hypot(e.x - f.x, e.z - f.z) < f.r + 1.4) S.status(e, 'blind', 3, p, '')
    }
  }
  tickFire() {
    const S = this.S
    for (const z of [...S.zones]) if (z.k === 'fire') this.ignite(z.x, z.z, z.r * 0.8, S.players.get(z.by) ?? null, z.gen ?? 0)
    if (!S.zones.some((z) => z.oil || z.k === 'gas' || z.flour)) return
    for (const e of S.enemies.values()) if (e.burn > S.t && e.st !== 'ko') this.ignite(e.x, e.z, 0.3, S.players.get(e.burnBy) ?? null, 1)
  }

  // --- Machines ------------------------------------------------------------------------------------------------------------------------------
  bash(M, p, dmg) {
    const S = this.S
    if (this['kick_' + M.m.k]?.(M, p)) return
    if (!M.m.hp || M.stage === 3 || S.t < (M.bashT ?? 0)) return
    M.bashT = S.t + 0.2
    M.hp -= Math.max(4, Math.min(45, dmg))
    const was = M.stage
    M.stage = M.hp <= 0 ? 3 : M.hp < M.m.hp * 0.4 ? 2 : M.hp < M.m.hp * 0.75 ? 1 : 0
    if (M.stage === 3) M.cd = S.t + COOLDOWN.burst
    this.tell(M, { k: M.stage > was ? 'stage' : 'hit', by: p.id })
    if (M.stage < 3) return
    this.used(p, 'machine')
    const [x, z] = [M.m.x + Math.sin(M.m.a) * 1.1, M.m.z + Math.cos(M.m.a) * 1.1]
    S.all('boom', { x: r2(x), z: r2(z), k: 'machine' })
    S.blast(p, x, z, 2.6, 40 * this.power(p, 'machine', M), 8, null, M.m.k)
    if (M.m.k === 'stove') {
      S.spawnObj('burner', x, 0.8, z)
      S.spawnObj('hotpipe', x + 0.6, 0.8, z)
      S.later(0.9, () => S.zone('gas', x, z + 0.4, 2.8, 14, p))
    } else if (M.m.k === 'fryer') S.zone('slip', x, z, 2, 24, p, { oil: 1 }), S.spawnObj('fryerbasket', x, 0.8, z)
    else if (this['burst_' + M.m.k]) this['burst_' + M.m.k](M, p, x, z)
    else if (M.m.k === 'fridge') S.spawnObj('fridgedoor', x, 0.6, z), S.dropFood(x, z + 1, 'pie')
  }
  putIn(M, p) {
    const S = this.S
    const e = S.enemies.get(p.holdE)
    if (!e) return this.no(p, 'ragdoll')
    if (!this.ready(M, p)) return
    if (M.m.k === 'panic' && [...S.enemies.values()].some((q) => q.panic && q.immune)) return this.no(p, 'taken')
    const [x, z] = M.m.in
    S.letGo(e)
    if (!this.trap(p, e, M.m.k, HOLD_IN[M.m.k], null, { x, z, a: M.m.a, m: M.id })) return
    M.e = e.id
    this.tell(M, { k: 'in', by: p.id })
    this.used(p, 'machine')
  }
  use_oven(M, p) {
    this.putIn(M, p)
  }
  use_cubicle(M, p) {
    this.putIn(M, p)
  }
  use_panic(M, p) {
    this.putIn(M, p)
  }
  use_rail(M, p) {
    const e = this.S.enemies.get(M.e)
    if (!e?.trap || e.trap.run) return this.putIn(M, p)
    // Off it goes, along the rail and back.
    e.trap.run = { t: 0, hit: new Set(), by: p.id }
    this.tell(M, { k: 'run', by: p.id })
  }
  railRun(e, dt) {
    const S = this.S
    const R = e.trap.run
    const M = this.mach.get(e.trap.m)
    const p = S.players.get(R.by) ?? null
    R.t += dt
    const u = R.t / 1.7
    const x = M.m.x + (M.m.end - M.m.x) * Math.sin(Math.min(1, u) * Math.PI)
    const dir = x > e.x ? 1 : -1
    e.x = x
    for (const q of [...S.enemies.values()]) {
      if (q === e || R.hit.has(q.id) || q.st === 'ko' || q.st === 'held' || q.st === 'trap' || Math.hypot(q.x - e.x, q.z - e.z) > 1.05) continue
      R.hit.add(q.id)
      this.strike(p, q, 'machine', 42 * (M.sup ? 1.4 : 1), 10, dir, S.r() - 0.5)
    }
    if (u < 1) return
    if (R.hit.size > 1 && p) S.cash(p, CASH.trick * R.hit.size, 'MEAT AND GREET!')
    M.cd = S.t + COOLDOWN.rail
    this.release(e, 'dazed')
    this.strike(p, e, 'machine', 30, 7, dir, 0)
  }
  // Time is up inside a machine.
  comeOut(M, e) {
    const S = this.S
    const p = S.players.get(e.trap.by) ?? null
    const k = M.m.k
    M.cd = S.t + COOLDOWN[k]
    const mul = M.sup ? 1.4 : 1
    this.release(e, 'dazed')
    if (M.m.out) (e.x = M.m.out[0]), (e.z = M.m.out[1]), (e.y = S.L.floorY(e.x, e.z))
    const dx = Math.sin(M.m.a)
    const dz = Math.cos(M.m.a)
    this.tell(M, { k: 'out', by: p?.id ?? '' })
    if (k === 'fryer') {
      e.gold = S.t + 30
      this.strike(p, e, 'hot', 60 * mul, 7, dx, dz)
    } else if (k === 'oven') {
      S.all('boom', { x: r2(M.m.x), z: r2(M.m.z + 0.6), k: 'oven' })
      const [x0, z0] = [e.x, e.z]
      this.strike(p, e, 'fire', 58 * mul, 13, dx, dz)
      if (e.st !== 'ko') S.status(e, 'burn', 2.5, p, '')
      for (const q of [...S.enemies.values()]) {
        const a = (q.x - x0) * dx + (q.z - z0) * dz
        if (q !== e && q.st !== 'ko' && a > -0.2 && a < 6 && Math.abs((q.x - x0) * dz - (q.z - z0) * dx) < 0.95) this.strike(p, q, 'machine', 34, 9, dx, dz)
      }
    } else if (k === 'panic') {
      this.strike(p, e, 'machine', 44 * mul, 8, dx, dz)
      if (e.st !== 'ko') S.status(e, 'blind', 4, p, '')
      S.zone('foam', M.m.out[0], M.m.out[1], 2, 10, p)
    } else if (k === 'cubicle') this.strike(p, e, 'machine', 14, 0)
    else this['out_' + k]?.(M, e, p, mul, dx, dz)
  }
  use_amp(M, p) {
    const S = this.S
    if (!this.ready(M, p)) return
    M.cd = S.t + COOLDOWN.amp
    this.tell(M, { k: 'charge', by: p.id, t: 1.1 })
    S.later(1.1, () => {
      S.all('wave', { x: M.m.x - 0.6, z: M.m.z, r: 9, k: 'sound' })
      const n = S.blast(p, M.m.x - 0.6, M.m.z, 8.5, 44 * this.power(p, 'machine', M), 10, null, 'speaker')
      if (n) this.used(p, 'machine', n)
      S.hurtNear(M.m.x - 0.6, M.m.z, 0, 0)
    })
  }
  use_winch(M, p) {
    const S = this.S
    if (!this.ready(M, p)) return
    M.cd = S.t + COOLDOWN.winch
    this.tell(M, { k: 'drop', by: p.id })
    let i = 0
    for (const o of S.objs.values()) if (o.t === 'stagelight' && o.st === 'fixed') S.later(0.25 + i++ * 0.18, () => o.st === 'fixed' && S.comeLoose(o, p, 0, 0))
    this.used(p, 'machine')
  }
  use_fuse(M, p) {
    const S = this.S
    if (!this.ready(M, p)) return
    M.cd = S.t + COOLDOWN.fuse
    M.stage = 3
    this.tell(M, { k: 'break', by: p.id })
    S.all('dark', { t: 10 })
    S.spawnObj('cable', M.m.x + 0.9, 0.9, M.m.z + 0.2)
    this.used(p, 'machine')
  }
  repair(M) {
    M.stage = 0
    M.hp = M.m.hp ?? 0
    M.cd = 0
    this.tell(M, { k: 'fixed' })
  }

  // --- Electricity ----------------------------------------------------------------------------------------------------------------------------
  // Sparks reached somebody (by an object with `zap`): pinned ragdolls pass it on to those who help.
  sparked(p, e) {
    if (!this.pinned(e)) return
    const S = this.S
    this.combo(p, 'tableforone', e.x, e.z)
    this.used(p, 'zap')
    for (const q of [...S.enemies.values()]) if (q !== e && q.st !== 'ko' && q.st !== 'held' && !q.immune && Math.hypot(q.x - e.x, q.z - e.z) < 1.9) this.strike(p, q, 'zap', 30, 3), q.st !== 'ko' && S.status(q, 'shock', 1.6, null, '')
  }
  // A lot of water in the toilets becomes one big flood.
  flood(p) {
    const S = this.S
    const F = S.L.points?.flood
    if (!F) return
    if (S.t < (this.floodT ?? 0) || S.zones.filter((z) => z.k === 'water' && S.L.roomAt(z.x, z.z) === F.room).length < 2) return
    this.floodT = S.t + 45
    S.zone('water', F.x, F.z, F.r, 32, p, { flood: 1 })
    for (const M of this.mach.values()) {
      const e = M.m.k === 'cubicle' && S.enemies.get(M.e)
      if (e) this.strike(p, e, 'machine', 40, 0)
    }
  }

  // --- Jobs: helping, repairing, putting out fires, hiding, tricks ----------------------------------------------------------------------------------------
  errand(e, err, time) {
    this.S.brain.free(e)
    this.S.brain.rise(e)
    e.st = 'errand'
    e.err = err
    e.until = this.S.t + time
  }
  errandTick(e, dt) {
    const S = this.S
    const r = e.err
    const done = () => ((e.err = null), (e.st = e.anger ? 'chase' : 'walk'))
    if (!r || S.t > e.until) return done()
    const q = r.k === 'help' ? S.enemies.get(r.id) : null
    if (r.k === 'help' && (!q || q.st !== 'trap')) return done()
    if (Math.hypot(e.x - r.x, e.z - r.z) > (r.near ?? 1.25)) {
      if (S.brain.walkTo(e, r.x, r.z, r.speed ?? 3.6, dt) && Math.hypot(e.x - r.x, e.z - r.z) > 2.2) done()
      return
    }
    S.brain.stand(e, dt)
    S.brain.faceTo(e, r.x, r.z, dt)
    r.t = (r.t ?? 0) + dt
    if (q) q.until -= dt * (1 + 2 * this.chance('pin'))
    else if (r.t > (r.need ?? 1.2)) r.fn?.(), done()
  }
  special(e) {
    const S = this.S
    if (!this.on || S.free || e.boss || e.add || S.r() > 0.2) return
    let n = 0
    const have = new Set()
    for (const q of S.enemies.values()) if (q.sp && q.st !== 'ko') n++, have.add(q.sp)
    if (n >= 2) return
    const list = Object.keys(SPECIALS).filter((k) => S.left() < SPECIALS[k].from && S.lv >= (SPECIALS[k].level ?? 0) && !have.has(k))
    if (!list.length) return
    e.sp = list[Math.floor(S.r() * list.length)]
    e.scale = SPECIALS[e.sp].scale
    e.name = SPECIALS[e.sp].name
  }
  jobs() {
    const S = this.S
    for (const e of S.enemies.values()) {
      if (!e.sp || BUSY.includes(e.st) || e.st === 'errand' || e.st === 'bang' || e.st === 'wind') continue
      if (e.sp === 'fireman') {
        const z = S.zones.filter((q) => q.k === 'fire' && Math.hypot(q.x - e.x, q.z - e.z) < 16)[0]
        if (z) this.errand(e, { k: 'fire', x: z.x, z: z.z, near: z.r + 1.2, need: 1, speed: 4.4, fn: () => S.zones.includes(z) && S.dropZone(z, 'steam') }, 10), S.say(e, 'fireman', 0.8)
      } else if (e.sp === 'electrician') {
        const M = [...this.mach.values()].find((q) => q.m.k === 'fuse')
        if (M?.stage === 3) this.errand(e, { k: 'fuse', x: M.m.x + 0.8, z: M.m.z, need: 2.5, fn: () => M.stage === 3 && this.repair(M) }, 25)
      } else if (e.sp === 'coward' && e.anger && S.t > (e.hideT ?? 0)) (e.hideT = S.t + 14), S.brain.runAway(e, S.players.get(e.tgt))
      else if (e.sp === 'trickster' && this.fz.cd < S.t && !this.fz.on && S.t > (e.trickT ?? 0)) {
        const p = [...S.players.values()].find((q) => q.room === this.lock?.room && S.vulnerable(q))
        if (!p) continue
        e.trickT = S.t + 30
        const m = this.mach.get(this.lock.near(e.x, e.z)).m
        this.errand(e, { k: 'trick', x: m.x + Math.sin(m.a), z: m.z + Math.cos(m.a), need: 0.5, speed: 5, fn: () => {
          for (const D of this.doors) if (D.d.cold && D.s === OPEN) this.shut(D, null)
          if (this.sealed()) this.startFreezer(null), S.say(e, 'trick', 1)
        } }, 12)
      }
    }
  }
  knockedOut(e) {
    if (e.trap) this.release(e)
    if (e.sp !== 'leader') return
    const S = this.S
    S.all('leader', { e: e.id })
    for (const q of S.enemies.values()) if (q !== e && !q.boss && !BUSY.includes(q.st) && q.st !== 'calm' && Math.hypot(q.x - e.x, q.z - e.z) < 10) S.brain.runAway(q, S.players.get(e.last))
  }

  // Keeps careful ones out of puddles and fires. Adds to out {x, z}.
  steer(e, out) {
    const S = this.S
    for (const z of S.zones) {
      const t = z.k === 'fire' ? 'fire' : z.k === 'water' ? 'zap' : z.k === 'slip' || z.k === 'ice' ? 'slip' : ''
      if (!t || !this.wary(e, t)) continue
      const x = e.x - z.x
      const y = e.z - z.z
      const d = Math.hypot(x, y)
      const r = z.r + 0.7
      if (d >= r || d < 0.01) continue
      const k = 1 + (r - d) * 1.6
      out.x += (x / d) * k + (-y / d) * k * 0.9
      out.z += (y / d) * k + (x / d) * k * 0.9
    }
  }
  // Walking speed: something heavy in the hands, cold legs, a temper after breaking out
  pace(e) {
    const o = e.hold && !e.boss ? OBJ[this.S.objs.get(e.hold)?.t]?.cls : ''
    return (o === 'huge' ? 0.65 : o === 'heavy' ? 0.82 : 1) * (e.coldT > this.S.t ? [1, 0.85, 0.5, 0.35][e.cold] : 1) * (e.rage > this.S.t ? 1.4 : 1) * (e.pink > this.S.t ? 0.6 : 1) * (this.S.event?.id === 'heatwave' ? 0.85 : 1)
  }

  // --- Time ----------------------------------------------------------------------------------------------------------------------------------------------------
  tick(dt) {
    if (this.on) this.tickMachines(dt)
    if (!this.on) return
    const S = this.S
    for (const k in this.mem) if ((this.mem[k] -= dt / MEMORY.fade) <= 0) delete this.mem[k]
    this.tickDoors(dt)
    this.tickFreezer(dt)
    if (S.tickN % 5 === 0) this.tickFire()
    if (S.tickN % 15) return
    // Once a second
    const top = Object.keys(this.mem).reduce((a, k) => (this.mem[k] > (this.mem[a] ?? 0) ? k : a), '')
    for (const e of S.enemies.values()) {
      e.eye = top && this.mem[top] > 0.25 && this.wary(e, top)
      if (e.trap && e.st !== 'trap') this.release(e)
    }
    for (const M of this.mach.values()) if (M.stage === 3 && M.cd <= S.t) this.repair(M)
    this.jobs()
    this.acts()
  }
  acts() {
    const S = this.S
    if (S.free || S.team.done || !S.players.size) return
    const l = S.left()
    const act = l > 65 ? 1 : l > 30 ? 2 : 3
    if (act !== this.act) {
      this.act = act
      S.all('act', { n: act })
      if (act === 2) for (const D of this.doors.filter((q) => !q.d.cold && !q.d.lift && q.s === OPEN).sort(() => S.r() - 0.5).slice(0, 2)) this.shut(D, null)
      this.actT = S.t + 14
    }
    if (act < 3 || S.t < this.actT || S.bosses.some((b) => b.met)) return
    // The wrecked room: something burns or leaks now and then, always announced.
    this.actT = S.t + 26 + S.r() * 14
    const [lx, lz, lw, ld] = S.L.points.leaks
    const c = S.nav.nearest(lx + S.r() * lw, lz + S.r() * ld)
    const x = S.nav.cx(c % S.nav.w)
    const z = S.nav.cz((c / S.nav.w) | 0)
    const fire = S.r() < 0.5
    S.all('drop', { x: r2(x), z: r2(z), k: fire ? 'ember' : 'water', t: 1.6 })
    S.later(1.6, () => S.zone(fire ? 'fire' : 'water', x, z, fire ? 1.2 : 2.2, fire ? 9 : 18, null, fire ? { gen: 2 } : {}))
  }
  event(id, time) {
    const S = this.S
    if (!this.on) return
    this.mapEvent(id, time)
    if (id === 'powercut') S.all('dark', { t: time })
    else if (id === 'burst') for (const [x, z] of S.L.points.burst) S.all('drop', { x, z, k: 'water', t: 1 }), S.later(1, () => S.zone('water', x, z, 2.4, time, null))
    else if (id === 'heatwave') (this.fz.cold = 0), (this.fz.on = false)
    else if (id === 'breakdown') {
      this.fz.cd = 0
      for (const [x, z] of S.L.points.ice) S.zone('ice', x, z, 1.8, time, null)
    }
  }
}
Object.assign(Traps.prototype, MACHINE_RULES)
void CLASS, EFFECTS, lv
