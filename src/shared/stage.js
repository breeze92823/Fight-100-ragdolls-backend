// One restaurant: players, ragdolls, objects, hits, the 100 count, Cash. Runs on the server with up
// to 16 players and in the browser alone. No DOM, no Three.js, no Rapier.
//
// In:  message(playerId, type, data)   intentions and hit reports, all checked here
// Out: io.send(playerId, type, data)   events and snapshots; io.save(playerId) = profile changed
import { CASH, CLASS, COMBO, ENEMY, GIFT_AFTER, GRAB_REACH, HARD_MUL, KNUCKLES_KOS, lv, MOVES, OWNED, PLAYER, POWERS, PRICES, ROOM, teamCash, TICK } from './balance.js'
import { ALL_TEETH, applyHit, freshHp, GONE, INJ, PARTS, resolveHit, segHp } from './combat.js'
import { cashBonus, maxHp, powerBonus, XP } from './classes.js'
import { bookKo, BOSS_COUNT, challenge, DAY, gainXp, left, lookOf, moreOf, newRun, newTime, NORMALS, passGoals, progress, reward, runKey, unlocked } from './economy.js'
import { EFFECTS, OBJ, OBJ_IDS } from './objects.js'
import { Nav } from './nav.js'
import { hash01 } from './rng.js'
import { lineCount, SPEECH } from './speech.js'
import { Brain } from './ai.js'
import { Traps } from './traps.js'
import { LIFT_RULES } from './lift.js'
import { crossing, Panes } from './panes.js'
import { clamp, num, Place, r2, writePlayer } from './place.js'

export const STATES = ['calm', 'walk', 'shock', 'flee', 'chase', 'circle', 'seek', 'wind', 'dash', 'rest', 'stagger', 'down', 'getup', 'dazed', 'held', 'stun', 'ko', 'enter', 'dummy', 'trap', 'bang', 'errand', 'dodge']
export const STATE_I = Object.fromEntries(STATES.map((s, i) => [s, i]))
const PI2 = Math.PI * 2
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b))

export class Stage extends Place {
  // map = one of maps/, with one or more floors
  constructor(map, io, opts = {}) {
    super(map.floors[opts.floor ?? 0], io, opts)
    this.M = map
    this.sets = new Set(map.floors.flatMap((f) => f.places.map((q) => OBJ[q.t].set)))
    this.nextE = 1
    this.nextZ = 1
    this.map = map.id
    this.lv = 0 // level of difficulty
    this.team = { normals: NORMALS, boss: 0, time: 0, crowd: 0, done: 0 } // the 100 everybody here shares; crowd = seconds x players
    this.past = new Map() // id and account -> run of somebody who left: goes on if they come back
    this.reward = opts.reward ?? (() => 1) // event multiplier
    this.launch = opts.launch ?? (() => 1) // event knob: how far a hit sends them
    this.free = !!opts.free // practice room: no count, everybody returns
    this.most = opts.maxAlive
    this.dir = { x: 0, z: 0 }
    this.load(opts.floor ?? 0)
  }
  // Everything that belongs to one floor: its walls, objects, doors, ragdolls. A lift ride calls it again;
  // the count, the team and their Cash stay.
  load(floor) {
    const layout = this.M.floors[floor]
    this.floor = floor
    this.L = layout
    this.nav = new Nav(layout)
    this.enemies = new Map()
    this.objs = new Map()
    this.zones = []
    this.shots = [] // things thrown by enemies, judged when they arrive
    this.late = [] // [time, fn]: things that happen in a moment
    this.nextO = 1000
    this.maxAlive = this.most ?? layout.alive ?? ROOM.maxAlive
    this.stations = layout.stations.map((s) => ({ ...s, by: 0 }))
    this.food = layout.food.map((f, i) => ({ ...f, i, back: 0 }))
    this.bosses = [] // boss enemies in the room
    this.queue = [] // boss numbers waiting for a free place
    this.spawnT = 0
    this.rl = null
    this.event = null
    this.eventT = 150
    this.brain = new Brain(this)
    this.traps = new Traps(this)
    this.panes = new Panes(this)
    this.lift = { open: false, t: 0, go: 0 } // see lift.js
    for (const p of layout.places) this.placeObj(p)
    this.fill(true)
    this.brain.host()
  }

  later(s, fn) {
    this.late.push([this.t + s, fn])
  }

  // --- The 100 ---------------------------------------------------------------------------------------------
  // The fight owns the count; every player's run carries a copy, which all other rules read.
  setCount(normals, boss) {
    Object.assign(this.team, { normals, boss })
    this.copyCount()
  }
  copyCount() {
    const { normals, boss, time, done } = this.team
    for (const p of this.players.values()) {
      Object.assign(p.prof.run, { normals, boss, time })
      if (done) p.prof.run.done = 1
      p.profT = 1
    }
  }
  runFor(id, uid) {
    const was = this.past.get(id) ?? (uid ? this.past.get(uid) : null)
    if (was) return was
    const run = newRun(this.lv, this.map)
    if (this.team.normals < NORMALS || this.team.boss) run.late = 1
    return run
  }

  // Which goals this map can do: its own object sets, a lock-in room, doors and machines.
  can = (ev) => {
    const [k, x] = ev.split(':')
    if (k === 'koSet') return this.sets.has(x)
    if (ev === 'freeze3') return this.M.floors.some((f) => f.lock?.kind === 'cold')
    return ev !== 'trap:machine' || this.M.floors.some((f) => f.machines.length)
  }

  // --- Players ---------------------------------------------------------------------------------------------
  join(id, { uid = '', name = 'Player', look = null, profile, friends = [], keep = null, w = 0, fresh = true }) {
    // Whoever comes to a fight that is going on starts at the lift.
    const s = (this.team.normals < NORMALS && this.L.late) || this.L.spawn
    const k = this.players.size
    const secs = (ms) => Math.max(0, (ms - this.now()) / 1000)
    const p = {
      id, uid, name, look, keep, w, prof: profile, friends: new Set(friends), n: 0,
      x: s.x + ((k % 4) - 1.5) * 0.9, y: 0, z: s.z - Math.floor(k / 4) * 0.8, a: s.a, pitch: 0, fl: 0, room: this.L.roomAt(s.x, s.z),
      hp: maxHp(profile), frac: 0, hurtT: -99, hitT: -99, st: 'play', outT: 0, safe: this.t + PLAYER.safe, combo: 0, comboT: -9, power: 0,
      hold: 0, own: false, ownDur: keep?.ownDur ?? 1, ownBack: keep?.ownBack ? this.t + secs(keep.ownBack) : 0, lastRun: keep?.lastRun ?? null, owed: keep?.owed ?? false, holdE: 0, block: 0, rtt: 0.05, moveT: this.t, next: 0, swing: 0, swingN: 0, swingT: -9, budget: 6, att: new Set(), aggro: 0,
      cd: { nuke: this.t + secs(keep?.nuke ?? 0), blackhole: this.t + secs(keep?.blackhole ?? 0) }, thrown: new Map(), away: false, awayT: 0, holdT: 0, held: 0, lastSave: 0, streak: 0, cakeT: 0,
    }
    p.n = this.freeN()
    profile.run = this.runFor(id, uid)
    Object.assign(profile.run, { normals: this.team.normals, boss: this.team.boss, time: this.team.time })
    if (this.team.done) profile.run.done = 1
    this.all('join', { ...this.pInfo(p), fresh })
    this.players.set(id, p)
    this.sendAll(p)
    this.bossCheck()
    return p
  }
  pInfo(p) {
    return { id: p.id, n: p.n, uid: p.uid, name: p.name, look: p.look, x: r2(p.x), z: r2(p.z), y: r2(p.y), a: r2(p.a), hold: p.own ? -1 : p.hold, weapon: p.prof.weapon, eq: lookOf(p.prof), st: p.st, left: left(p.prof) }
  }
  eInfo(e) {
    return { id: e.id, role: e.role, seed: e.seed, boss: e.boss, name: e.name, hp: r2(e.hp), hpMax: r2(e.hpMax), segs: e.segs, inj: e.inj, teeth: e.teeth, hits: e.hits, x: r2(e.x), z: r2(e.z), y: r2(e.y), a: r2(e.a), st: e.st, hold: e.hold, act: e.st === 'calm' ? e.act : '', seat: e.st === 'calm' ? e.seat : 0, guard: e.guard, wear: e.wear, fresh: e.fresh ? 1 : 0, add: e.add ? 1 : 0, scale: e.scale, decoy: e.decoy ? 1 : 0, sp: e.sp ?? '' }
  }
  oInfo(o) {
    return [o.id, OBJ[o.t].i, STO[o.st] ?? 0, r2(o.x), r2(o.y), r2(o.z), r2(o.r)]
  }
  // Everything a client needs to draw the room (after joining or coming back).
  sendAll(p) {
    this.to(p, 'world', {
      place: this.L.id, w: p.w,
      you: p.id, n: p.n, x: r2(p.x), y: r2(p.y), z: r2(p.z), a: r2(p.a), hp: r2(p.hp), st: p.st, hold: p.own ? -1 : p.hold, t: r2(this.t),
      players: [...this.players.values()].filter((q) => q !== p).map((q) => this.pInfo(q)),
      enemies: [...this.enemies.values()].filter((e) => e.st !== 'ko').map((e) => this.eInfo(e)),
      objs: [...this.objs.values()].filter((o) => o.st !== 'gone').map((o) => this.oInfo(o)),
      food: this.food.map((f) => (f.back > this.t ? 0 : 1)), zones: this.zones.map((z) => this.zInfo(z)), event: this.event?.id ?? '', traps: this.traps.on ? this.traps.info() : null, panes: this.panes.on ? this.panes.info() : undefined, lift: this.M.floors.length > 1 ? this.liftInfo() : undefined,
    })
    this.sendProfile(p)
  }
  sendProfile(p) {
    passGoals(p.prof, this.can)
    p.profT = 0
    this.to(p, 'profile', { ...p.prof, now: this.now(), own1: { dur: p.ownDur, back: Math.max(0, p.ownBack - this.t) }, cd: { nuke: Math.max(0, p.cd.nuke - this.t), blackhole: Math.max(0, p.cd.blackhole - this.t) } })
  }
  leave(id) {
    const p = this.players.get(id)
    if (!p) return
    this.dropHeld(p)
    this.release(p)
    if (p.keep) {
      const ms = (t) => (t > this.t ? this.now() + (t - this.t) * 1000 : 0)
      Object.assign(p.keep, { ownDur: p.ownDur, ownBack: ms(p.ownBack), nuke: ms(p.cd.nuke), blackhole: ms(p.cd.blackhole), lastRun: p.lastRun, owed: p.owed })
    }
    for (const k of [id, p.uid]) if (k) this.past.set(k, p.prof.run)
    this.players.delete(id)
    for (const e of this.enemies.values()) if (e.tgt === id) (e.tgt = ''), this.brain.calmDown(e)
    this.all('leave', { id })
  }
  // Connection lost: the body stays safe where it is.
  setAway(id, on) {
    const p = this.players.get(id)
    if (!p) return
    p.away = on
    p.awayT = this.t
    if (on) this.release(p)
    else {
      p.safe = this.t + PLAYER.safe
      this.sendAll(p)
    }
    this.all('paway', { id, on }, id)
  }
  release(p) {
    for (const eid of p.att) {
      const e = this.enemies.get(eid)
      if (e) e.token = false
    }
    p.att.clear()
  }
  // Ad breaks and hidden tabs: nobody is hurt, for a limited time per run.
  playable(p) {
    return p.st === 'play' && !p.away && !p.held
  }
  vulnerable(p) {
    return this.playable(p) && this.t > p.safe
  }

  m_operate(p, m) {
    this.traps.operate(p, m)
  }
  m_block(p, m) {
    const on = m.on === true
    if (on && !p.block) p.blockAt = this.t
    p.block = on ? 1 : 0
    this.all('pblock', { id: p.id, on }, p.id)
  }
  // Swings are shown to the others; hits come separately.
  m_swing(p, m) {
    if (!this.playable(p)) return
    p.swing = this.t
    p.swingN = 0
    this.all('pswing', { id: p.id, mv: String(m.mv ?? '').slice(0, 10), hard: !!m.hard, s: num(m.s) & 1 }, p.id)
  }
  m_hit(p, m) {
    if (!this.playable(p) || !Number.isInteger(m.e)) return
    const e = this.enemies.get(m.e)
    if (!e || e.st === 'ko') return
    const d = Math.hypot(e.x - p.x, e.z - p.z)
    const lag = p.rtt * 6 + 1.1 // both moved while the message travelled
    let o = null
    const hit = { k: m.k, part: PARTS.includes(m.part) ? m.part : 'body', combo: this.comboOf(p) }
    if (m.k === 'f') {
      const mv = MOVES[m.mv]
      if (!mv || d > mv.reach + lag) return this.deny(p, e)
      if (this.t < p.next - 0.16) return this.deny(p, e)
      if (p.lastSwing !== this.tickN) (p.next = Math.max(this.t, p.next) + mv.time * 0.86), (p.lastSwing = this.tickN), (p.swingN = 0)
      if (++p.swingN > (mv.max ?? 1)) return
      hit.mv = m.mv
      hit.knuckles = p.prof.knuckles
    } else if (m.k === 'w') {
      const t = p.holdE ? 'ragdoll' : p.own ? p.prof.weapon : this.objs.get(p.hold)?.t
      o = OBJ[t]
      if (this.objs.get(p.hold)?.fill) return this.deny(p, e) // a full pot is poured, not swung
      if (!o || d > CLASS[o.cls].reach + o.size[1] * 0.25 + lag + (o.grip === 'gun' ? 5 : 0)) return this.deny(p, e)
      const c = CLASS[o.cls]
      const gun = o.grip === 'gun'
      if (p.lastSwing !== this.tickN) {
        if (this.t < p.next - 0.2) return this.deny(p, e)
        p.next = Math.max(this.t, p.next) + (gun ? 0.2 : c.time * 0.84)
        p.lastSwing = this.tickN
        p.swingN = 0
      }
      if (++p.swingN > (o.swing === 'spin' ? 5 : gun ? 3 : c.max)) return
      hit.o = t
      hit.hard = m.hard === true && !gun
    } else if (m.k === 't') {
      const th = p.thrown.get(m.o)
      if (!th || this.t - th.t > 4 || th.left <= 0) return this.deny(p, e)
      const far = Math.hypot(e.x - th.x, e.z - th.z)
      if (far > th.v * (this.t - th.t + 0.35 + p.rtt) + 2.5) return this.deny(p, e)
      if (th.hit.has(e.id)) return
      th.hit.add(e.id)
      th.left--
      o = OBJ[th.ty]
      hit.o = th.ty
      hit.spd = Math.min(th.v, num(m.spd, th.v))
      hit.far = far
    } else return
    if (m.k !== 't' && p.swingN > 1) hit.side = true
    hit.dx = num(m.dx)
    hit.dz = num(m.dz)
    this.strike(p, e, hit, m)
    if (m.k === 'w') this.wear(p, o, hit.hard)
    if (m.k === 't') this.landThrown(p, m.o, e)
  }
  deny(p, e) {
    this.to(p, 'e', this.eInfo(e))
  }
  comboOf(p) {
    return this.t - p.comboT < COMBO.keep ? p.combo : 0
  }

  // --- A hit on a ragdoll ------------------------------------------------------------------------------------------
  strike(p, e, hit, extra = {}) {
    if (e.immune) return this.brain.immune(e, p)
    if (e.decoy) return this.brain.popDecoy(e, p)
    const l = Math.hypot(hit.dx, hit.dz) || 1
    hit.dx = (hit.dx || e.x - (p?.x ?? e.x)) / l
    hit.dz = (hit.dz || e.z - (p?.z ?? e.z)) / l
    if (e.guard && p) hit.behind = Math.cos(angDiff(Math.atan2(p.x - e.x, p.z - e.z), e.a)) < 0.25
    this.toughen(e, p)
    this.share(e, p)
    const was = e.st
    const hp0 = e.hp
    if (p) hit.cls = p.prof.cls
    const r = resolveHit(e, hit)
    applyHit(e, r)
    const did = Math.max(0, hp0 - e.hp)
    if (p) {
      e.by.set(p.id, (e.by.get(p.id) ?? 0) + did)
      e.last = p.id
      p.hitT = this.t
      if (hit.k !== 'x') {
        p.combo = this.comboOf(p) + 1
        p.comboT = this.t
        p.power = Math.min(PLAYER.power.need, p.power + PLAYER.power.perHit * powerBonus(p.prof))
        const S = p.prof.stats
        const R = p.prof.run
        if (p.combo > R.best) R.best = p.combo
        if (p.combo > S.combo) S.combo = p.combo
        if (r.part === 'head') this.goal(p, 'head')
        if (r.lost) (S.teeth += r.lost), (R.teeth += r.lost), this.goal(p, 'teeth', r.lost), this.cash(p, r.lost * CASH.tooth, '', true)
        if (hit.o) this.goal(p, 'kind', 1, hit.o)
        if (hit.k === 't' && hit.far > Math.max(R.far, 6)) (R.far = r2(hit.far)), (S.far = Math.max(S.far, R.far))
        const tool = hit.o ?? 'fists'
        R.tools[tool] = (R.tools[tool] ?? 0) + 1
        // Hitting three or more at once
        if (p.multiTick !== this.tickN) (p.multiTick = this.tickN), (p.multi = 0)
        const th = hit.k === 't' ? p.thrown.get(extra.o) : null
        const n = th ? (th.n = (th.n ?? 0) + 1) : ++p.multi
        if (n === 3) this.goal(p, 'multi'), this.cash(p, CASH.trick, 'STRIKE!')
        if (n > R.multi) R.multi = n
        if (n > S.multi) S.multi = n
        if (hit.k === 't' && n > S.strike) S.strike = n
      }
    }
    const land = r.down || r.ko ? this.landing(e, hit.dx, hit.dz, r.force) : null
    this.all('hit', { e: e.id, p: p?.id ?? '', k: hit.k, mv: hit.mv, o: hit.o, part: r.part, dmg: r2(r.dmg), hp: r2(e.hp), f: r2(r.force), dx: r2(hit.dx), dz: r2(hit.dz), down: r.down, ko: r.ko, crit: r.crit, bl: r.blocked, teeth: e.teeth, lost: r.lost, inj: e.inj, pop: r.pop, n: r.n, land, hard: !!hit.hard, bong: r.bong })
    if (r.blocked) return this.brain.blocked(e, p), r
    if (r.pop && p) this.goal(p, 'limb')
    if (r.pop) this.popPart(e, r.pop, hit)
    if (r.st) this.status(e, r.st[0], r.st[1], p, hit.o)
    if (hit.o && hit.k !== 'x') this.special(p, e, hit)
    if (e.gold > this.t && hit.k !== 'x') this.all('crunch', { e: e.id })
    if (e.solid > this.t) this.traps.shatter(p, e, hit)
    if (this.panes.on && !r.ko && !hit.chain && !e.immune && !e.decoy && !(e.edgeT > this.t)) {
      // Knocked towards an open window, or off its frame
      const far = clamp(r.force * 0.42, 0.5, 5.5) + 0.9
      const open = (r.down || e.gripT > this.t) && crossing(this.panes.list, e.x, e.z, e.x + hit.dx * far, e.z + hit.dz * far)
      if (open && open.P.s === 2 && open.P.d.out && this.panes.flies(p, e, e.x, e.z, hit.dx, hit.dz, far, open.t)) return r
    }
    if (r.ko) this.knockout(e, p, hit)
    else if (r.down) this.knockdown(e, land)
    else this.brain.onHit(e, p, r, was, hit)
    if (r.down && !r.ko) this.brain.anger(e, p)
    this.brain.alarm(e, p)
    if (r.down && r.force > 5) this.domino(e, p, land, hit)
    return r
  }
  // More attackers, more health: what is left grows with every extra player who joins in.
  share(e, p) {
    if (!p || e.by.has(p.id)) return
    e.by.set(p.id, 0)
    if (e.by.size > 1) {
      const k = 1 + ENEMY.perExtraPlayer / (1 + (e.by.size - 2) * 0.4)
      e.hp *= k
      e.hpMax *= k
      this.all('hpmax', { e: e.id, hp: r2(e.hp), hpMax: r2(e.hpMax) })
    }
  }
  landing(e, dx, dz, force) {
    const want = clamp(force * 0.42, 0.5, 5.5) * this.launch()
    const free = this.nav.ray(e.x, e.z, e.x + dx * want, e.z + dz * want)
    const d = Math.max(0.2, want * free - 0.25)
    return [r2(e.x + dx * d), r2(e.z + dz * d)]
  }
  knockdown(e, land, time = ENEMY.downTime) {
    if (e.st === 'trap') return
    if (e.st === 'held') this.letGo(e)
    this.dropEnemyObj(e)
    this.brain.free(e)
    e.guard = false
    e.st = 'down'
    e.until = this.t + time + (e.boss ? -0.5 : hash01(e.id, e.hits, 2) * 0.7)
    if (land) (e.x = land[0]), (e.z = land[1])
    e.y = this.L.floorY(e.x, e.z)
    e.seat = 0
    this.nav.free(e.x, e.z) || this.unstick(e)
    e.vx = e.vz = 0
  }
  unstick(e) {
    const c = this.nav.nearest(e.x, e.z, 10)
    if (c >= 0) (e.x = this.nav.cx(c % this.nav.w)), (e.z = this.nav.cz((c / this.nav.w) | 0))
  }
  // A flying ragdoll knocks over those in its way.
  domino(e, p, land, hit) {
    if (hit.k === 'x' && hit.chain) return
    let n = 0
    for (const q of this.enemies.values()) {
      if (q === e || q.boss || q.immune || q.decoy || q.st === 'ko' || q.st === 'down' || q.st === 'held' || q.st === 'trap') continue
      const d = segDist(q.x, q.z, e.x - hit.dx * 2, e.z - hit.dz * 2, land?.[0] ?? e.x, land?.[1] ?? e.z)
      if (d > 0.75) continue
      this.later(0.12 + n * 0.05, () => this.enemies.has(q.id) && q.st !== 'ko' && this.strike(p, q, { k: 'x', part: 'body', dmg: 9, force: 8, dx: hit.dx, dz: hit.dz, chain: true }))
      if (++n >= 3) break
    }
  }
  status(e, kind, time, p, o) {
    if (e.boss) time *= kind === 'frozen' ? 0.3 : 0.45
    const until = this.t + time
    if (kind === 'frozen') e.frozen = until
    if (kind === 'frozen' && e.pink > this.t) (e.pink = 0), this.traps.combo(p, 'spaday', e.x, e.z)
    if (kind === 'burn') (e.burn = until), (e.burnBy = p?.id ?? '')
    if (kind === 'blind' || kind === 'dizzy' || kind === 'shock' || kind === 'scald') e[kind] = until
    const fx = o ? EFFECTS[OBJ[o].fx] : null
    if (fx?.wear && !e.boss) (e.wear = o), (e.wearT = until)
    this.all('status', { e: e.id, k: kind, t: r2(time), o: o ?? '', wear: e.wear || '' })
    if (kind === 'burn' && !e.boss) this.say(e, 'burn', 0.5)
    if (kind === 'blind') this.say(e, 'blind', 0.5)
    if (kind === 'scald' && !e.boss) this.say(e, 'scald', 0.6)
    if (kind === 'frozen') this.say(e, 'frozen', 0.5)
    if (e.st !== 'down' && e.st !== 'held' && e.st !== 'ko' && e.st !== 'trap' && !e.boss) (e.st = 'stun'), (e.until = until), this.brain.free(e)
    else if (e.boss && kind !== 'burn') this.brain.interrupt(e, Math.min(1.6, time))
    if (kind === 'shock') this.shockWater(e.x, e.z, p), p && this.traps.sparked(p, e)
    if (kind === 'burn') this.traps.ignite(e.x, e.z, 0.4, p)
  }
  // Knives, bottles, bags and boxes with something inside.
  special(p, e, hit) {
    const fx = EFFECTS[OBJ[hit.o].fx]
    if (e.wear === 'dome' && hit.o !== 'dome' && ['heavy', 'huge'].includes(OBJ[hit.o].cls)) this.traps.combo(p, 'roomservice', e.x, e.z)
    if (fx?.first && p && !p.lucky) (p.lucky = true), this.cash(p, fx.first, 'KA-CHING!')
    if (!fx) return
    if (fx.zone && !fx.onBreak) this.zone(fx.zone[0], e.x, e.z, fx.zone[1], fx.zone[2], p, OBJ[hit.o].fx === 'oil' ? { oil: 1 } : OBJ[hit.o].fx === 'flour' ? { flour: 1 } : {})
    if (fx.shock) this.shockWater(e.x, e.z, p)
    if (fx.aoe && !fx.onBreak && !fx.onLoose && (!fx.onThrow || hit.k === 't') && (hit.o !== 'hammer' || hit.hard)) this.blast(p, e.x, e.z, ...fx.aoe, e, hit.o)
    if (fx.surprise && !fx.onBreak) this.surprise(p, e.x, e.z)
    if (fx.daze) this.daze(p, e.x, e.z, fx.daze, e)
    if (hit.o === 'jelly' && e.gold > this.t) this.traps.combo(p, 'schooldinner', e.x, e.z)
  }
  // A bell, a cloud of bubbles: everybody near sees stars.
  daze(p, x, z, r, except) {
    for (const q of this.enemies.values()) if (q !== except && q.st !== 'ko' && q.st !== 'trap' && !q.immune && !q.decoy && Math.hypot(q.x - x, q.z - z) < r) this.status(q, 'dizzy', 2.4, p, '')
  }
  surprise(p, x, z) {
    const k = this.r()
    if (k < 0.3) this.blast(p, x, z, ...EFFECTS.boom.aoe, null, 'present'), this.all('boom', { x: r2(x), z: r2(z), k: 'present' })
    else if (k < 0.55) this.dropFood(x, z, 'pie')
    else if (k < 0.8) this.spawnObj(['pan', 'trophy', 'fish', 'mallet', 'golfclub'][Math.floor(this.r() * 5)], x, 0.4, z)
    else if (p) this.cash(p, 60, 'PRESENT!')
  }
  // Everybody near is thrown away from the middle.
  blast(p, x, z, radius, dmg, force = 7, except = null, src = '') {
    let n = 0
    for (const q of [...this.enemies.values()]) {
      if (q === except || q.st === 'ko' || q.st === 'held') continue
      const d = Math.hypot(q.x - x, q.z - z)
      if (d > radius) continue
      n++
      const k = 1 - (d / radius) * 0.5
      this.strike(p, q, { k: 'x', o: '', src, part: 'body', dmg: dmg * k, force: force * k, dx: q.x - x || 0.01, dz: q.z - z, chain: true })
    }
    return n
  }
  // more: oil (burns), flour (explodes), ice, gen (how often this fire has spread)
  zone(k, x, z, r, time, p, more = {}) {
    if (this.traps.twist.id === 'slippery' && k !== 'fire' && k !== 'gas' && !more.flood) (r *= 1.2), (time *= 1.4)
    const o = { id: this.nextZ++, k, x: r2(x), z: r2(z), r: r2(r), until: this.t + time, by: p?.id ?? '', ...more }
    this.zones.push(o)
    if (this.zones.length > 24) this.zones.shift()
    this.all('zone', this.zInfo(o))
    this.traps.onZone(o)
    return o
  }
  dropZone(z, k = '') {
    this.zones = this.zones.filter((q) => q !== z)
    this.all('zoneoff', { id: z.id, k })
  }
  zInfo(z) {
    return { id: z.id, k: z.k, x: z.x, z: z.z, r: z.r, t: r2(z.until - this.t), oil: z.oil ?? 0 }
  }
  // A spark in or beside standing water shocks everybody in it.
  shockWater(x, z, p) {
    for (const w of this.zones) {
      if (w.k !== 'water' || Math.hypot(w.x - x, w.z - z) > w.r + 0.8 || (w.shockT ?? -9) > this.t - 1.2) continue
      w.shockT = this.t
      this.all('shock', { id: w.id })
      let n = 0
      const zap = this.traps.power(p, 'zap')
      for (const e of [...this.enemies.values()]) if (e.st !== 'ko' && !e.immune && Math.hypot(e.x - w.x, e.z - w.z) < w.r) n++, p && (p.how = 'trap:zap'), this.strike(p, e, { k: 'x', part: 'body', dmg: (e.boss ? 90 : 34) * zap, force: 3, dx: 0.01, dz: 0.01, chain: true }), e.st !== 'ko' && this.status(e, 'shock', 2.4, null, '')
      if (n) this.traps.combo(p, 'shocking', w.x, w.z), this.traps.used(p, 'zap', n)
      for (const q of this.players.values()) if (q !== p && Math.hypot(q.x - w.x, q.z - w.z) < w.r) this.hurt(q, 12, null, 'shock', 0, 0)
    }
  }
  popPart(e, part, hit) {
    const t = part.slice(0, 3) === 'arm' ? 'arm' : part.slice(0, 3) === 'leg' ? 'leg' : 'head'
    const o = this.spawnObj(t, e.x + hit.dx * 0.8, 0.5, e.z + hit.dz * 0.8, true)
    o.seed = e.seed
  }

  // --- Knockouts, count, Cash --------------------------------------------------------------------------------------------
  knockout(e, p, hit) {
    if (e.st === 'ko') return
    this.traps.knockedOut(e)
    if (e.st === 'held') this.letGo(e)
    this.dropEnemyObj(e)
    this.brain.free(e)
    e.st = 'ko'
    e.until = this.t + 6
    e.hp = 0
    if (e.station) e.station.by = 0
    const credits = []
    if (!e.add) {
      for (const [id, dmg] of e.by) {
        const q = this.players.get(id)
        if (q && (id === e.last || dmg >= e.hpMax * ENEMY.assist * (e.boss ? 0.4 : 1))) credits.push(q)
      }
    }
    if (e.boss) this.bosses = this.bosses.filter((b) => b !== e)
    this.all('ko', { e: e.id, by: credits.map((q) => q.id), boss: e.boss ? 1 : 0 })
    // One knockout lowers the count of the whole fight by one, however many had a share in it.
    const T = this.team
    let counts = !this.free && !T.done && credits.length > 0
    if (counts && e.boss) counts = this.M.bosses[T.boss]?.id === e.boss && this.left() <= this.M.bosses[T.boss].at
    else if (counts) counts = T.normals > this.floorEnd()
    if (counts) this.setCount(T.normals - (e.boss ? 0 : 1), T.boss + (e.boss ? 1 : 0))
    for (const q of credits) this.credit(q, e, hit, q.id === e.last, counts)
    if (counts) for (const q of this.players.values()) if (!credits.includes(q)) this.to(q, 'count', { left: this.left(), cash: 0, boss: e.boss || '', total: q.prof.cash })
    if (e.boss) this.brain.bossDone(e), this.liftCheck()
    if (counts && this.left() <= 0) this.clear()
    else if (counts) this.bossCheck()
    if (credits.length && this.r() < 0.35) this.say(e, 'losing', 1)
  }
  left() {
    return this.team.normals + (BOSS_COUNT - this.team.boss)
  }
  credit(p, e, hit, mine, counts) {
    const P = p.prof
    const run = P.run
    P.stats.kos++
    P.stats.week++
    if (counts) run.kos++
    p.streak++
    p.power = Math.min(PLAYER.power.need, p.power + PLAYER.power.perKo * powerBonus(p.prof))
    const more = mine ? this.traps.variety(p, hit) : 0
    let cash = more + (e.boss ? CASH.boss + 12 * Math.max(0, e.bossN) : counts ? CASH.ko : 6)
    if (e.boss) P.stats.bosses++, this.map !== 'restaurant' && moreOf(P).bosses++, this.goal(p, 'boss')
    this.goal(p, 'ko')
    const o = mine && hit.k !== 'x' ? hit.o : ''
    if (mine && hit.k !== 'x') this.traps.mem['w:' + (o || 'fists')] = Math.min(1, (this.traps.mem['w:' + (o || 'fists')] ?? 0) + 0.1)
    if (o) {
      if (OBJ[o].set) this.goal(p, `koSet:${OBJ[o].set}`)
      this.goal(p, `cls:${OBJ[o].cls}`)
      if (hit.k === 't') this.goal(p, 'throwKo')
      if (o === 'fan') P.stats.fanKos++
      const b = bookKo(P, o)
      if (b.cash) (cash += b.cash), this.to(p, 'book', { o, set: b.set, cash: b.cash })
    } else if (mine && hit.k === 'f') this.goal(p, 'fistKo')
    if (!P.knuckles && P.stats.kos >= KNUCKLES_KOS) (P.knuckles = true), this.to(p, 'got', { weapon: 'knuckles' })
    const got = this.cash(p, cash)
    this.xp(p, e.boss ? XP.boss : XP.ko)
    this.to(p, 'count', { left: left(P), cash: got, boss: e.boss || '', total: P.cash })
    this.io.onKo?.(p, e)
    this.dirty(p)
    p.profT = 1
  }
  // why = the words shown for a trick; tooth = pays for teeth
  // mul = more Cash for smaller teams
  cash(p, n, why = '', tooth = false, mul = teamCash(this.players.size)) {
    // Small bonuses add up: what is less than one $ waits for the next time.
    p.frac = (p.frac ?? 0) + n * (cashBonus(p.prof, !!why || tooth) - 1)
    const more = Math.floor(p.frac + 1e-9)
    p.frac -= more
    n += more
    const night = lv(p.prof.run.night).cash
    const got = reward(p.prof, n, this.reward() * night * mul)
    p.prof.run.cash += got
    p.profT = 1
    if (why) this.to(p, 'trick', { why, cash: got })
    return got
  }
  goal(p, ev, n = 1, kind = '') {
    const day = Math.floor(this.now() / DAY)
    for (const g of progress(p.prof, ev, n, day, kind)) {
      const cash = this.cash(p, g.cash)
      this.to(p, 'goal', { ...g, cash })
      this.dirty(p)
    }
    p.profT = 1
  }
  xp(p, n) {
    const up = this.free ? null : gainXp(p.prof, n)
    if (up) this.to(p, 'levelup', up), (p.profT = 1)
  }
  refuse(q) {
    return q.do === 'class' ? 'hub' : ''
  }
  // The last one is out: everybody in the fight has cleared it.
  clear() {
    // The bonus follows the usual size of the team, not who happens to be here for the last hit.
    const mul = teamCash(this.team.time ? this.team.crowd / this.team.time : this.players.size)
    this.team = { normals: NORMALS, boss: 0, time: 0, crowd: 0, done: 1 }
    this.queue.length = 0
    this.past.clear()
    for (const p of this.players.values()) this.fullClear(p, mul)
  }
  fullClear(p, mul) {
    const P = p.prof
    const run = P.run
    // Joined near the end and did too little: the Cash of the knockouts, but no clear.
    if (run.late && run.kos < ROOM.late) return this.endRun(p, { late: 1, need: ROOM.late, stars: 0, bonus: 0 })
    const stars = 1 + (run.outs <= 3 ? 1 : 0) + (run.chal >= 8 ? 1 : 0)
    run.stars = stars
    const bonus = this.cash(p, CASH.fullClear + CASH.star * stars + (run.outs === 0 ? CASH.noKo : 0), '', false, mul)
    P.stats.clears++
    if (run.night === 1) P.stats.nightClears++
    const k = runKey(run.map, run.night)
    P.cleared[k] = (P.cleared[k] ?? 0) + 1
    newTime(P, run.map, run.time)
    this.xp(p, XP.clear)
    const res = this.endRun(p, { stars, bonus })
    this.io.onClear?.(p, res)
  }
  // Shows the results. The next run starts when somebody asks for it (m_run).
  endRun(p, { stars, bonus, ...x }) {
    const P = p.prof
    const run = P.run
    const fav = Object.entries(run.tools).sort((a, b) => b[1] - a[1])[0]
    const res = { ...x, night: run.night, time: Math.round(run.time), kos: run.kos, best: run.best, teeth: run.teeth, fav: fav?.[0] ?? 'fists', far: run.far, multi: run.multi, outs: run.outs, stars, bonus, cash: run.cash }
    p.lastRun = { cash: run.cash, doubled: false }
    P.run = newRun(run.night, run.map)
    P.run.done = 1
    this.to(p, 'clear', res)
    this.dirty(p)
    this.sendProfile(p)
    return res
  }
  // Starts the next 100 for everybody who is still here: the same level, or alone another one.
  m_run(p, m) {
    if (!this.team.done) return
    if (this.players.size === 1 && Number.isInteger(m.level) && unlocked(p.prof, this.map, m.level)) this.lv = m.level
    this.team = { normals: NORMALS, boss: 0, time: 0, crowd: 0, done: 0 }
    this.past.clear()
    for (const q of this.players.values()) {
      q.prof.run = newRun(this.lv, this.map)
      this.dirty(q)
      this.sendProfile(q)
      this.to(q, 'count', { left: this.left(), cash: 0, boss: '', total: q.prof.cash })
    }
    if (this.floor) this.goFloor(0)
  }
  // --- Bosses ------------------------------------------------------------------------------------------------------------------
  bossCheck() {
    if (this.free || this.team.done) return
    const i = this.team.boss
    const b = this.M.bosses[i]
    if (!b || this.left() > b.at || this.queue.includes(i) || this.bosses.some((e) => e.bossN === i && e.st !== 'ko')) return
    this.queue.push(i)
  }
  bossTick() {
    if (!this.queue.length || this.bosses.length >= 2) return
    const i = this.queue.shift()
    if (this.players.size && this.team.boss === i && this.left() <= this.M.bosses[i].at) this.brain.spawnBoss(i)
  }
  // Is this boss on the floor we are on?
  here(b) {
    return (b.floor ?? 0) === (this.floor ?? 0)
  }

  // --- Population ------------------------------------------------------------------------------------------------------------------
  aliveNormals() {
    let n = 0
    for (const e of this.enemies.values()) if (!e.boss && !e.add && !e.decoy && !e.immune && e.st !== 'ko') n++
    return n
  }
  wanted() {
    if (this.free) return this.maxAlive
    if (!this.players.size) return this.maxAlive
    return this.team.done ? 0 : Math.min(this.maxAlive, this.team.normals - this.floorEnd())
  }
  fill(start) {
    const n = this.maxAlive
    const free = this.stations.slice()
    // Every area gets some life first, the rest is random.
    free.sort((a, b) => (b.role !== 'guest') - (a.role !== 'guest') || this.r() - 0.5)
    const crowd = (q) => (this.L.crowd ?? ['guest']).includes(q.role)
    const order = [...free.filter((q) => !crowd(q)).slice(0, 22), ...free.filter(crowd).sort(() => this.r() - 0.5)]
    for (let i = 0; i < n && i < order.length; i++) this.spawn(order[i], start)
  }
  level() {
    return { left: this.left(), night: this.lv }
  }
  spawn(station, instant, entry) {
    const e = this.makeEnemy({ role: station.role, x: station.x, z: station.z, a: station.a })
    e.station = station
    e.act = station.act
    station.by = e.id
    if (instant) {
      e.st = 'calm'
      e.y = station.y
      e.seat = station.seat ?? 0
    } else {
      const d = entry ?? this.L.entries[0]
      e.x = d.x
      e.z = d.z
      e.st = 'enter'
      e.goal = { x: d.inX, z: d.inZ }
    }
    if (!instant) this.traps.special(e)
    if (station.hold) this.giveObj(e, station.hold)
    this.all('spawn', this.eInfo(e))
    return e
  }
  makeEnemy(x) {
    const id = this.nextE++
    if (this.nextE > 60000) this.nextE = 1
    const e = {
      id, role: 'guest', seed: (this.r() * 65536) | 0, boss: '', bossN: -1, name: '', hp: 1, hpMax: 1, segs: 1, inj: 0, teeth: ALL_TEETH, hits: 0, x: 0, z: 0, y: 0, a: 0, vx: 0, vz: 0, st: 'calm', until: 0, act: '', seat: 0,
      station: null, hold: 0, guard: false, by: new Map(), last: '', tgt: '', token: false, think: this.r() * 0.5, anger: 0, calmT: 0, scale: 1, sayT: 0, wear: '', frozen: 0, blind: 0, dizzy: 0, burn: 0, shock: 0, rest: 0, atkN: 0, mood: this.r(), fresh: true, ...x,
    }
    this.enemies.set(id, e)
    return e
  }
  // Health is fixed at the first hit, by how far that player has come.
  toughen(e, p) {
    if (!e.fresh || e.boss) return
    e.fresh = false
    Object.assign(e, freshHp(e.seed, p && !this.free ? left(p.prof) : this.free ? 90 : 100, p?.prof.run.night, e.add))
    this.all('hpmax', { e: e.id, hp: r2(e.hp), hpMax: r2(e.hpMax), segs: e.segs })
  }
  populate(dt) {
    this.spawnT -= dt
    if (this.spawnT > 0) return
    // A full room empties faster, so newcomers arrive faster.
    const want = this.wanted()
    const alive = this.aliveNormals()
    this.spawnT = ENEMY.respawnEvery / (1 + Math.max(0, this.players.size - 1) * 0.7) / (alive < want * 0.5 ? 1.6 : 1)
    if (alive >= want) return
    const s = this.stations.filter((s) => !s.by)
    if (!s.length) return
    // Prefer places nobody is looking at right now.
    const quiet = s.filter((q) => ![...this.players.values()].some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 5))
    const list = quiet.length ? quiet : s
    const to = list[Math.floor(this.r() * list.length)]
    const doors = this.L.entries.slice().sort((a, b) => Math.hypot(a.x - to.x, a.z - to.z) - Math.hypot(b.x - to.x, b.z - to.z))
    this.spawn(to, false, doors[this.r() < 0.7 ? 0 : Math.min(1, doors.length - 1)])
  }

  // --- Objects --------------------------------------------------------------------------------------------------------------------------
  placeObj(p) {
    const d = OBJ[p.t]
    const o = { id: p.i + 1, t: p.t, x: p.x, y: p.y, z: p.z, r: p.r, st: d.fixed ? 'fixed' : 'placed', hp: d.fixed ?? 0, dur: d.dur, home: p, back: 0, by: '', T: 0, room: p.room }
    this.objs.set(o.id, o)
    return o
  }
  spawnObj(t, x, y, z, quiet) {
    const o = { id: this.nextO++, t, x, y, z, r: 0, st: 'loose', hp: 0, dur: OBJ[t].dur, home: null, back: this.t + 45, by: '', T: this.t, room: this.L.roomAt(x, z) }
    if (this.nextO > 60000) this.nextO = 1000
    this.objs.set(o.id, o)
    if (!quiet) this.all('obj', { o: this.oInfo(o), new: 1 })
    else this.all('obj', { o: this.oInfo(o), new: 2 })
    return o
  }
  objEvent(o, x = {}) {
    this.all('obj', { o: this.oInfo(o), ...x })
  }
  m_grab(p, m) {
    if (!this.playable(p)) return
    const o = this.objs.get(m.o)
    const no = () => o && this.to(p, 'obj', { o: this.oInfo(o) })
    if (!o || p.holdE) return
    if (o.st !== 'placed' && o.st !== 'loose') return no()
    if (Math.hypot(o.x - p.x, o.z - p.z) > GRAB_REACH + 1.8 + p.rtt * 5) return no()
    this.dropHeld(p)
    o.st = 'held'
    o.by = p.id
    p.hold = o.id
    p.own = false
    this.all('phold', { id: p.id, o: o.id, t: OBJ[o.t].i })
    if (o.home && o.t === 'shelf') o.home = o.home
  }
  m_own(p) {
    if (!this.playable(p) || p.holdE) return
    if (p.own) return this.dropHeld(p)
    if (p.ownBack > this.t) return this.sendProfile(p)
    this.dropHeld(p)
    p.own = true
    this.all('phold', { id: p.id, o: -1, w: p.prof.weapon })
  }
  m_drop(p, m) {
    if (p.holdE) return this.throwE(p, { vx: 0, vz: 0, vy: 0 })
    this.dropHeld(p, m)
  }
  dropHeld(p, m) {
    if (p.holdE) return this.letGo(this.enemies.get(p.holdE))
    if (p.own) {
      p.own = false
      this.all('phold', { id: p.id, o: 0 })
      return
    }
    const o = this.objs.get(p.hold)
    p.hold = 0
    if (!o) return
    o.st = 'loose'
    o.T = this.t
    o.x = clampNear(num(m?.x, p.x), p.x, 2.5)
    o.z = clampNear(num(m?.z, p.z), p.z, 2.5)
    o.y = 0.3
    o.r = num(m?.r)
    this.objEvent(o, { by: p.id })
    this.all('phold', { id: p.id, o: 0 })
  }
  m_throw(p, m) {
    if (!this.playable(p)) return
    const v = [num(m.vx), num(m.vy), num(m.vz)]
    let sp = Math.hypot(...v)
    if (p.holdE) return this.throwE(p, m)
    const own = p.own
    const o = own ? null : this.objs.get(p.hold)
    if (!o || o.by !== p.id) return
    const max = CLASS[OBJ[o.t].cls].throwSpeed * 1.2
    if (sp > max) (v.forEach((_, i) => (v[i] *= max / sp)), (sp = max))
    p.hold = 0
    o.st = 'fly'
    o.T = this.t
    o.x = clampNear(num(m.x, p.x), p.x, 2)
    o.z = clampNear(num(m.z, p.z), p.z, 2)
    o.y = clamp(num(m.y, 1.4), 0, 5)
    const fx = EFFECTS[OBJ[o.t].fx]
    p.thrown.set(o.id, { t: this.t, x: o.x, z: o.z, v: sp, ty: o.t, left: fx?.through ?? (fx?.curve ? 5 : fx?.bounce ?? { light: 1, medium: 2, heavy: 3, huge: 8 }[OBJ[o.t].cls]), hit: new Set() })
    this.all('phold', { id: p.id, o: 0 }, p.id)
    this.all('throw', { id: p.id, o: o.id, t: OBJ[o.t].i, x: r2(o.x), y: r2(o.y), z: r2(o.z), vx: r2(v[0]), vy: r2(v[1]), vz: r2(v[2]) }, p.id)
    // Nobody reports where it stopped (lost connection): it lies where it would have landed.
    this.later(4.2, () => {
      p.thrown.delete(o.id)
      if (o.st === 'fly') this.settle(o, o.x + v[0] * 0.6, 0.1, o.z + v[2] * 0.6, 0)
    })
  }
  // Something hit by a thrown object: bouncing off, breaking, exploding.
  landThrown(p, id, e) {
    const o = this.objs.get(id)
    if (!o || o.st !== 'fly') return
    o.x = e.x
    o.z = e.z
    if (o.fill) this.traps.spill(o, e.x, e.z, p)
    // Something heavy enough stays on top of them.
    if (e.st !== 'ko' && o.dur > 1 && this.traps.on && this.traps.pin(p, e, o)) return void o.dur--
    if (--o.dur <= 0) this.breakObj(o, p, e.x, 0.8, e.z)
  }
  // Where a thrown or pushed object came to rest, told by the player who moved it.
  m_rest(p, m) {
    const list = Array.isArray(m.l) ? m.l.slice(0, 12) : []
    for (const it of list) {
      const o = Array.isArray(it) ? this.objs.get(it[0]) : null
      if (!o || (o.st !== 'fly' && o.st !== 'loose' && o.st !== 'placed')) continue
      const x = num(it[1], NaN)
      const z = num(it[3], NaN)
      if (!Number.isFinite(x) || !Number.isFinite(z)) continue
      const th = p.thrown.get(o.id)
      const far = th ? th.v * (this.t - th.t + 1) + 4 : 9
      if (Math.hypot(x - (th?.x ?? o.x), z - (th?.z ?? o.z)) > far) continue
      this.settle(o, x, clamp(num(it[2]), -0.5, 5), z, num(it[4]), p.id)
    }
  }
  settle(o, x, y, z, r, by) {
    if (!this.L.roomAt(x, z)) return this.remove(o)
    Object.assign(o, { x: r2(x), y: r2(y), z: r2(z), r: r2(r), st: 'loose', T: this.t, room: this.L.roomAt(x, z) })
    o.back = this.t + 70 + this.r() * 40
    this.objEvent(o, { rest: 1, by })
    const p = this.players.get(by) ?? null
    if (o.fill) this.traps.spill(o, o.x, o.z, p)
    if (o.t === 'cable') this.shockWater(o.x, o.z, p)
    else if (EFFECTS[OBJ[o.t].fx]?.st?.[0] === 'burn') this.traps.ignite(o.x, o.z, 0.4, p)
  }
  // A thrown object broke on a wall or the floor, or an object was smashed on purpose.
  m_smash(p, m) {
    const o = this.objs.get(m.o)
    if (!o) return
    const x = num(m.x, o.x)
    const z = num(m.z, o.z)
    if (o.st === 'fly' && p.thrown.has(o.id)) {
      const th = p.thrown.get(o.id)
      if (Math.hypot(x - th.x, z - th.z) > th.v * (this.t - th.t + 0.4) + 3) return
      const d = OBJ[o.t]
      const brittle = ['glass', 'ceramic', 'food', 'ice', 'balloon'].includes(d.mat) || EFFECTS[d.fx]?.onBreak || d.dur <= 2
      o.dur -= brittle ? 9 : 1
      if (o.dur <= 0) this.breakObj(o, p, x, num(m.y, 0.3), z)
    }
  }
  // Damage to something that is still attached to the building, or standing in the way.
  m_bash(p, m) {
    const o = this.objs.get(m.o)
    if (!o || o.st !== 'fixed' || !this.playable(p)) return
    if (Math.hypot(o.x - p.x, o.z - p.z) > (p.thrown.size ? 26 : 5)) return
    const max = p.hold || p.own || p.thrown.size ? 40 : 14
    o.hp -= clamp(num(m.dmg, 8), 1, max)
    const daze = EFFECTS[OBJ[o.t].fx]?.daze
    if (daze) this.daze(p, o.x, o.z, daze)
    if (o.hp > 0) this.all('shake', { o: o.id, k: r2(1 - o.hp / OBJ[o.t].fixed) })
    else this.comeLoose(o, p, num(m.dx), num(m.dz))
  }
  comeLoose(o, p, dx = 0, dz = 0, n = 1) {
    const d = OBJ[o.t]
    const fx = EFFECTS[d.fx]
    this.footing(o, false)
    if (d.shatter) return this.breakObj(o, p, o.x, o.y + 0.9, o.z)
    o.st = 'loose'
    o.T = this.t
    o.back = this.t + 90
    const y0 = o.y
    o.y = 0.2
    this.objEvent(o, { fall: 1, y0: r2(y0), dx: r2(dx), dz: r2(dz), by: p?.id })
    if (fx?.zone && d.fx === 'burst') this.zone('water', o.x + (o.home.r > 0 ? 1.4 : -1.2), o.z, fx.zone[1], fx.zone[2], p)
    if (d.fx === 'burst') this.traps.flood(p)
    if (d.fx === 'zap') this.shockWater(o.x, o.z, p)
    if (d.hang && y0 > 2) {
      const heavy = d.cls === 'heavy'
      this.later(0.62, () => {
        const under = o.t === 'meat' && [...this.enemies.values()].find((q) => q.st !== 'ko' && Math.hypot(q.x - o.x, q.z - o.z) < 1.1)
        const n = this.blast(p, o.x, o.z, fx?.wide ?? (d.fx === 'fan' ? 1.9 : heavy ? 1.1 : 0.75), fx?.fall ?? (heavy ? 30 : 16), heavy ? 7 : 6.4)
        if (n && p) this.cash(p, CASH.trick * n, d.fx === 'fan' ? 'FAN CLUB!' : 'LOOK UP!')
        if (under && under.st !== 'ko' && o.st === 'loose') this.traps.pin(p, under, o)
      })
    }
    if (fx?.shock && d.fx !== 'zap') this.wetRack(o, p)
    if (fx?.loot && p) this.cash(p, fx.loot, 'JACKPOT!')
    if (d.spill) this.spill(d.spill, o.x, y0 + d.size[1] * 0.6, o.z)
    if (fx?.onLoose && fx.aoe) this.topple(o, p, dx, dz, n)
  }
  // A server rack falls into water: everybody in it gets the blue screen.
  wetRack(o, p) {
    if (!this.zones.some((z) => z.k === 'water' && Math.hypot(z.x - o.x, z.z - o.z) < z.r + 1.6)) return
    this.shockWater(o.x, o.z, p)
    for (const z of this.zones) if (z.k === 'water' && Math.hypot(z.x - o.x, z.z - o.z) < z.r + 1.6) this.shockWater(z.x, z.z, p)
    this.traps.combo(p, 'bluescreen', o.x, o.z)
  }
  // At most six loose pieces at once, whatever falls.
  spill(list, x, y, z) {
    let n = 0
    for (const [t, k] of list) for (let i = 0; i < k && n < 6; i++, n++) this.spawnObj(t, x + (this.r() - 0.5) * 1.2, y, z + (this.r() - 0.5) * 1.2)
  }
  // Ragdolls walk round big things while they stand, and through the place where they stood.
  footing(o, on) {
    const cells = o.home && this.nav.props.get(o.home.i)
    if (cells?.length) this.nav.setCells(cells, on), this.brain.flowT.clear()
  }
  // Tall things fall onto the next one: shelves, bookcases, lockers, server racks.
  topple(o, p, dx, dz, n = 1) {
    if (o.t !== 'shelf') return this.toppleAny(o, p, dx, dz, n)
    const s = dx < 0 ? -1 : 1
    this.later(0.45, () => {
      const under = [...this.enemies.values()].filter((q) => q.st !== 'ko' && !q.boss && Math.hypot(q.x - o.x - s * 1.1, q.z - o.z) < 1.4)
      this.blast(p, o.x + s * 1.1, o.z, ...EFFECTS.topple.aoe, null, 'shelf')
      const e = under.find((q) => q.st !== 'ko')
      if (e && o.st === 'loose') this.traps.pin(p, e, o)
      for (const q of this.objs.values()) if (q !== o && q.t === 'shelf' && q.st === 'fixed' && Math.abs(q.z - o.z) < 2 && (q.x - o.x) * s > 0 && Math.abs(q.x - o.x) < 2.2) this.comeLoose(q, p, s, 0)
    })
  }
  m_dunk(p, m) {
    this.traps.dunk(p, m.o)
  }
  m_pane(p, m) {
    this.panes.hit(p, m)
  }
  // They fall across their thin side, away from the push. wall = the back stands at a wall: always forward,
  // and the next ones in the row come along.
  toppleAny(o, p, dx, dz, n) {
    const d = OBJ[o.t]
    const a = o.home.r + (d.size[0] < d.size[2] ? Math.PI / 2 : 0)
    let fx = Math.sin(a)
    let fz = Math.cos(a)
    if (!d.wall && fx * dx + fz * dz < 0) (fx = -fx), (fz = -fz)
    const far = d.size[1] * 0.55
    const long = Math.max(d.size[0], d.size[2])
    if (n === 4 && p) this.traps.combo(p, 'dominoday', o.x, o.z)
    this.later(0.45, () => {
      const x = o.x + fx * far
      const z = o.z + fz * far
      const under = [...this.enemies.values()].filter((q) => q.st !== 'ko' && !q.boss && Math.hypot(q.x - x, q.z - z) < 1.4)
      this.blast(p, x, z, ...EFFECTS[d.fx].aoe, null, o.t)
      this.hurtNear(x, z, 1, 12)
      const e = under.find((q) => q.st !== 'ko')
      if (e && o.st === 'loose') this.traps.pin(p, e, o)
      for (const q of this.objs.values()) {
        if (q === o || q.st !== 'fixed' || !EFFECTS[OBJ[q.t].fx]?.onLoose) continue
        const along = (q.x - o.x) * fx + (q.z - o.z) * fz
        const side = Math.abs((q.x - o.x) * fz - (q.z - o.z) * fx)
        if (along > 0.2 && along < d.size[1] + 0.9 && side < long * 0.8) this.comeLoose(q, p, fx, fz, n + 1)
        else if (d.wall && Math.abs(along) < 0.6 && side < long + 0.9) this.comeLoose(q, p, fx, fz, n + 1)
      }
    })
  }
  // Used once against a ragdoll or in a throw.
  wear(p, d, hard) {
    if (p.wearTick === this.tickN && d.grip !== 'gun') return
    p.wearTick = this.tickN
    if (p.holdE) {
      const e = this.enemies.get(p.holdE)
      if (e) {
        e.swung = (e.swung ?? 0) + 1
        if (e.swung > OBJ.ragdoll.dur) this.throwE(p, { vx: Math.sin(p.a) * 5, vz: Math.cos(p.a) * 5, vy: 2 })
      }
      return
    }
    if (p.own) {
      p.ownDur -= (hard ? 1.6 : 1) / d.dur
      if (p.ownDur <= 0) {
        p.ownDur = 1
        p.ownBack = this.t + OWNED.recharge
        p.own = false
        this.all('phold', { id: p.id, o: 0, broke: d.i })
      }
      p.profT = 1
      return
    }
    const o = this.objs.get(p.hold)
    if (!o) return
    o.dur -= hard ? 1.6 : 1
    if (o.dur <= 0) {
      p.hold = 0
      this.all('phold', { id: p.id, o: 0 }, p.id)
      const a = p.a
      // A bottle leaves its broken neck in the hand.
      const keep = o.t === 'soda' || o.t === 'hotsauce'
      this.breakObj(o, p, p.x + Math.sin(a) * 1.1, 1.1, p.z + Math.cos(a) * 1.1, keep)
      if (keep) {
        const b = this.spawnObj('brokenbottle', p.x, 1, p.z, true)
        b.st = 'held'
        b.by = p.id
        p.hold = b.id
        this.all('phold', { id: p.id, o: b.id, t: OBJ.brokenbottle.i, swap: 1 })
      }
    } else this.to(p, 'dur', { o: o.id, d: r2(o.dur / d.dur) })
  }
  breakObj(o, p, x, y, z) {
    if (o.st === 'gone') return
    const d = OBJ[o.t]
    const fx = EFFECTS[d.fx]
    if (p && this.M.smash && !d.piece && !p.broke?.has(o.t)) (p.broke ??= new Set()).add(o.t), this.cash(p, CASH.smash, 'SMASHED!')
    this.all('break', { o: o.id, t: d.i, x: r2(x), y: r2(y), z: r2(z), by: p?.id ?? '' })
    if (o.fill) this.traps.spill(o, x, z, p)
    this.remove(o)
    if (d.flask) this.traps.flask(d.flask, x, z, p)
    for (const [t, n] of d.to ?? []) for (let i = 0; i < n; i++) this.spawnObj(t, x + (this.r() - 0.5) * 0.8, y, z + (this.r() - 0.5) * 0.8)
    if (!fx) return
    if (fx.drop) for (const [t, n] of fx.drop) for (let i = 0; i < n; i++) this.spawnObj(t, x + (this.r() - 0.5), y, z + (this.r() - 0.5))
    if (fx.food) for (let i = 0; i < fx.food; i++) this.dropFood(x + (this.r() - 0.5) * 1.6, z + (this.r() - 0.5) * 1.6, 'sweets')
    if (fx.cash && p) this.cash(p, fx.cash, 'KA-CHING!')
    if (fx.zone && (fx.onBreak || fx.zone[0] !== 'water')) this.zone(fx.zone[0], x, z, fx.zone[1], fx.zone[2], p, d.fx === 'oil' ? { oil: 1 } : d.fx === 'flour' ? { flour: 1 } : {})
    if (fx.onBreak && fx.aoe) {
      if (fx.fly) {
        // The gas bottle whizzes about before it goes off.
        const a = this.r() * PI2
        const far = 4.5
        const k = this.nav.ray(x, z, x + Math.sin(a) * far, z + Math.cos(a) * far)
        const bx = x + Math.sin(a) * far * k * 0.9
        const bz = z + Math.cos(a) * far * k * 0.9
        this.all('rocket', { x: r2(x), z: r2(z), bx: r2(bx), bz: r2(bz), t: fx.fly })
        this.later(fx.fly, () => (this.all('boom', { x: r2(bx), z: r2(bz), k: 'gas' }), this.blast(p, bx, bz, ...fx.aoe, null, o.t), this.zone('fire', bx, bz, fx.zone[1], fx.zone[2], p), this.hurtNear(bx, bz, 3.4, 18)))
      } else this.all('boom', { x: r2(x), z: r2(z), k: d.fx }), this.blast(p, x, z, ...fx.aoe, null, o.t)
    }
    if (fx.surprise === 'bag') for (let i = 0; i < 3; i++) this.spawnObj(['book', 'ruler', 'pencil', 'dodgeball', 'duster', 'milkcarton'][Math.floor(this.r() * 6)], x + this.r() - 0.5, y, z + this.r() - 0.5)
    else if (fx.surprise) this.surprise(p, x, z)
    if (fx.daze) this.daze(p, x, z, fx.daze)
    if (fx.chill) for (const q of this.enemies.values()) if (q.st !== 'ko' && q.st !== 'trap' && !q.immune && !q.decoy && Math.hypot(q.x - x, q.z - z) < fx.chill) this.status(q, 'frozen', 4, p, '')
  }
  remove(o) {
    o.st = 'gone'
    o.fill = ''
    o.bash = 0
    o.back = this.t + 45 + this.r() * 45
    if (!o.home) this.objs.delete(o.id), this.all('obj', { gone: o.id })
    else this.all('obj', { gone: o.id })
  }
  // Things come back while nobody is near: deliveries, staff resetting tables.
  restock() {
    const list = this.rl?.length ? this.rl : (this.rl = [...this.objs.values()])
    for (let i = 0; i < 30 && list.length; i++) {
      const o = list.pop()
      if (o.st === 'held' || o.st === 'fly' || o.st === 'placed' || o.st === 'fixed' || o.back > this.t || !this.objs.has(o.id)) continue
      const near = (x, z, d) => [...this.players.values()].some((p) => Math.hypot(p.x - x, p.z - z) < d)
      if (o.st === 'loose' && near(o.x, o.z, 9)) continue
      if (!o.home) {
        this.remove(o)
        continue
      }
      const h = o.home
      const away = ![...this.players.values()].some((p) => p.room === h.room && Math.hypot(p.x - h.x, p.z - h.z) < 12) && !near(h.x, h.z, 8)
      if (!away) continue
      const d = OBJ[o.t]
      Object.assign(o, { x: h.x, y: h.y, z: h.z, r: h.r, st: d.fixed ? 'fixed' : 'placed', hp: d.fixed ?? 0, dur: d.dur, by: '', room: h.room })
      if (o.st === 'fixed') this.footing(o, true)
      this.objEvent(o, { home: 1 })
    }
  }
  giveObj(e, t) {
    const o = { id: this.nextO++, t, x: e.x, y: 1, z: e.z, r: 0, st: 'held', hp: 0, dur: OBJ[t].dur, home: null, back: 0, by: 'e' + e.id, T: this.t, room: '' }
    this.objs.set(o.id, o)
    e.hold = o.id
    this.all('ehold', { e: e.id, o: o.id, t: OBJ[t].i })
    return o
  }
  dropEnemyObj(e) {
    const o = this.objs.get(e.hold)
    e.hold = 0
    if (!o) return
    this.all('ehold', { e: e.id, o: 0 })
    if (o.t === 'drumstick' || e.boss) return this.remove(o)
    Object.assign(o, { st: 'loose', x: r2(e.x + (this.r() - 0.5)), z: r2(e.z + (this.r() - 0.5)), y: 0.6, T: this.t, back: this.t + 60 })
    this.objEvent(o)
  }

  // --- Grabbing and throwing ragdolls ------------------------------------------------------------------------------------------------------
  m_grabE(p, m) {
    if (!this.playable(p) || p.holdE) return
    const e = this.enemies.get(m.e)
    if (!e || e.boss || e.immune || e.decoy || e.sp === 'big' || !['down', 'dazed', 'stun', 'getup'].includes(e.st)) return
    if (Math.hypot(e.x - p.x, e.z - p.z) > GRAB_REACH + 1 + p.rtt * 5) return
    this.dropHeld(p)
    this.toughen(e, p)
    this.brain.free(e)
    e.st = 'held'
    e.heldBy = p.id
    e.swung = 0
    e.until = this.t + 9
    p.holdE = e.id
    this.all('pgrabE', { id: p.id, e: e.id })
  }
  letGo(e) {
    if (!e) return
    const p = this.players.get(e.heldBy)
    if (p && p.holdE === e.id) p.holdE = 0
    e.heldBy = ''
    if (e.st === 'held') {
      e.st = 'down'
      e.until = this.t + 1.2
      if (p) (e.x = p.x + Math.sin(p.a) * 0.9), (e.z = p.z + Math.cos(p.a) * 0.9)
      this.unstick(e)
    }
    this.all('pgrabE', { id: p?.id ?? '', e: 0, was: e.id, x: r2(e.x), z: r2(e.z) })
  }
  throwE(p, m) {
    const e = this.enemies.get(p.holdE)
    p.holdE = 0
    if (!e || e.st !== 'held') return
    e.heldBy = ''
    const vx = num(m.vx)
    const vz = num(m.vz)
    const v = Math.min(11, Math.hypot(vx, vz))
    const l = Math.hypot(vx, vz) || 1
    const dx = vx / l
    const dz = vz / l
    e.x = p.x
    e.z = p.z
    const far = v * 0.62
    let k = this.nav.ray(p.x, p.z, p.x + dx * far, p.z + dz * far)
    if (this.panes.on) {
      e.st = 'down' // let go already, or a knockout on the way out would let go again
      const tell = (x, z) => this.all('ethrown', { id: p.id, e: e.id, x: r2(p.x), y: r2(p.y + 1.1), z: r2(p.z), vx: r2(vx), vy: r2(num(m.vy)), vz: r2(vz), land: [r2(x), r2(z)] })
      if (v >= 3 && this.panes.flies(p, e, p.x, p.z, dx, dz, far, k, () => tell(p.x + dx * 9, p.z + dz * 9))) return
      if (e.gripT > this.t) return (e.st = 'dazed'), (e.until = e.gripT), tell(e.x, e.z)
      k = this.nav.ray(p.x, p.z, p.x + dx * far, p.z + dz * far) // glass that broke is no wall any more
    }
    e.x = p.x + dx * Math.max(0.6, far * k - 0.3)
    e.z = p.z + dz * Math.max(0.6, far * k - 0.3)
    // Whoever has seen the freezer at work holds on to the door frame.
    if (this.L.lock && this.L.roomAt(e.x, e.z) === this.L.lock.room && p.room !== this.L.lock.room && this.r() < this.traps.chance('freezer')) (e.x = p.x + dx * 0.9), (e.z = p.z + dz * 0.9), this.all('evade', { e: e.id, k: 'frame' }), this.say(e, 'learned', 1)
    this.unstick(e)
    e.st = 'down'
    e.until = this.t + 2
    const hoop = this.L.points?.hoops && v > 6 && this.traps.hoopAt(e.x, e.z, 1.5)
    if (hoop) this.all('dunk', { x: hoop[0], z: hoop[1], by: p.id }), this.traps.combo(p, 'slamdunk', hoop[0], hoop[1]), this.status(e, 'dizzy', 3, p, '')
    this.all('ethrown', { id: p.id, e: e.id, x: r2(p.x), y: r2(p.y + 1.1), z: r2(p.z), vx: r2(vx), vy: r2(num(m.vy)), vz: r2(vz), land: [r2(e.x), r2(e.z)] })
    if (v < 3) return
    this.strike(p, e, { k: 'x', part: 'body', dmg: 16 + (k < 0.95 ? 16 : 0), force: 0, dx, dz, chain: true })
    let n = 0
    for (const q of [...this.enemies.values()]) {
      if (q === e || q.st === 'ko' || q.st === 'held' || segDist(q.x, q.z, p.x, p.z, e.x, e.z) > 0.95) continue
      n++
      this.later(Math.hypot(q.x - p.x, q.z - p.z) / 11, () => this.enemies.has(q.id) && q.st !== 'ko' && this.strike(p, q, { k: 'x', part: 'body', dmg: 34, force: 9, dx, dz, chain: true }))
    }
    if (n >= 2) this.cash(p, CASH.trick * n, 'BOWLED OVER!')
    if (n >= 3) this.goal(p, 'multi')
  }

  // --- Power slam, power-ups, food -------------------------------------------------------------------------------------------------------------
  m_power(p) {
    if (!this.playable(p) || p.power < PLAYER.power.need) return
    p.power = 0
    const w = PLAYER.power
    this.all('slam', { id: p.id, x: r2(p.x), z: r2(p.z), r: w.radius })
    p.safe = Math.max(p.safe, this.t + 0.8)
    this.later(0.28, () => {
      const n = this.blast(p, p.x, p.z, w.radius, w.dmg * (1 + (p.prof.knuckles ? 0.1 : 0)), 9.5)
      for (const o of this.objs.values()) if (o.st === 'fixed' && Math.hypot(o.x - p.x, o.z - p.z) < 3) this.comeLoose(o, p, o.x - p.x, o.z - p.z)
      if (n) this.goal(p, 'slam')
      if (n >= 3) this.goal(p, 'multi')
    })
  }
  m_use(p, m) {
    const k = m.id
    const w = POWERS[k]
    if (!w || !this.playable(p)) return
    if (p.cd[k] > this.t) return this.to(p, 'no', { why: 'cooldown', t: r2(p.cd[k] - this.t) })
    if (p.prof.powers[k] < 1) {
      // Not in the pocket: buy one now with Cash.
      const why = act(p.prof, { do: 'power', id: k }, this.now())
      if (why) return this.to(p, 'no', { why })
    }
    p.prof.powers[k]--
    p.cd[k] = this.t + w.cooldown
    this.dirty(p)
    this.sendProfile(p)
    let x = p.x + Math.sin(p.a) * (k === 'nuke' ? 6 : 4.5)
    let z = p.z + Math.cos(p.a) * (k === 'nuke' ? 6 : 4.5)
    const free = this.nav.ray(p.x, p.z, x, z)
    x = p.x + (x - p.x) * free
    z = p.z + (z - p.z) * free
    this.all('usepower', { id: p.id, k, x: r2(x), z: r2(z) })
    const near = (R) => [...this.enemies.values()].filter((e) => e.st !== 'ko' && !e.immune && Math.hypot(e.x - x, e.z - z) < R)
    const end = (dmg) => {
      let fin = w.finish
      for (const e of near(w.radius).sort((a, b) => a.hp - b.hp)) {
        this.toughen(e, p)
        const cap = segHp(e)
        // Weak ragdolls are finished; everybody else (and every boss) keeps standing on something.
        const kill = !e.boss && fin > 0 && e.hp <= dmg * 1.6
        if (kill) fin--
        const d = kill ? 9999 : e.boss ? Math.min(dmg, e.hp - 1, cap * 0.6) : Math.min(dmg, Math.max(0, e.hp - cap * 0.25))
        this.strike(p, e, { k: 'x', part: 'body', dmg: d, force: 12, dx: e.x - x || 0.01, dz: e.z - z, chain: true })
      }
    }
    p.safe = Math.max(p.safe, this.t + (w.time ?? 1.4) + 0.6)
    if (k === 'nuke') this.later(1.25, () => end(w.dmg))
    else {
      const hole = { x, z, r: w.radius, until: this.t + w.time }
      this.hole = hole
      this.later(w.time, () => ((this.hole = null), end(w.dmg)))
    }
  }
  m_food(p, m) {
    if (!this.playable(p) || p.hp >= maxHp(p.prof)) return
    const f = this.food[m.i]
    if (!f || f.back > this.t || Math.hypot(f.x - p.x, f.z - p.z) > 2.6 + p.rtt * 6) return
    f.back = f.once ? 1e9 : this.t + PLAYER.foodBack
    p.hp = Math.min(maxHp(p.prof), p.hp + PLAYER.foodHeal * (f.once ? 0.34 : 1))
    this.all('food', { i: f.i, on: 0, by: p.id })
    this.to(p, 'hp', { hp: r2(p.hp), heal: 1 })
  }
  dropFood(x, z, t) {
    let f = this.food.find((q) => q.once && q.back > 1e8)
    if (!f) this.food.push((f = { i: this.food.length }))
    Object.assign(f, { t, x: r2(x), z: r2(z), room: this.L.roomAt(x, z), once: true, back: 0 })
    this.all('food', { i: f.i, on: 1, t, x: f.x, z: f.z })
  }

  // --- The player gets hurt ------------------------------------------------------------------------------------------------------------------------
  // Judged when the strike has reached the player's screen and the answer has come back.
  judge(p, e, dmg, opts) {
    if (!this.vulnerable(p)) return 'safe'
    const facing = Math.cos(angDiff(Math.atan2(opts.x - p.x, opts.z - p.z), p.a))
    if (p.block && facing > 0.1 && !opts.heavy) {
      if (this.t - p.blockAt <= PLAYER.perfect + p.rtt) {
        p.power = Math.min(PLAYER.power.need, p.power + 9)
        this.goal(p, 'perfect')
        this.cash(p, CASH.trick, 'PERFECT!')
        this.to(p, 'pperfect', { e: e?.id ?? 0 })
        this.all('spark', { x: r2(p.x), z: r2(p.z), id: p.id }, p.id)
        return 'perfect'
      }
      this.hurt(p, dmg * PLAYER.blockCut, e, 'block', opts.x, opts.z)
      return 'block'
    }
    this.hurt(p, dmg, e, opts.k ?? 'hit', opts.x, opts.z, opts.push ?? 0)
    return 'hit'
  }
  hurt(p, dmg, e, k, x = 0, z = 0, push = 0) {
    if (!this.vulnerable(p) && k !== 'block') return
    dmg *= lv(p.prof.run.night).dmg * (left(p.prof) > 93 ? 0.6 : 1)
    p.hp -= dmg
    p.hurtT = this.t
    if (push) p.pushT = this.t + 1
    if (k !== 'block') p.combo = 0
    this.to(p, 'hurt', { hp: r2(Math.max(0, p.hp)), dmg: r2(dmg), k, x: r2(x), z: r2(z), e: e?.id ?? 0, push: r2(push) })
    this.all('phurt', { id: p.id, k }, p.id)
    if (p.hp <= 0) this.playerOut(p, e)
  }
  hurtNear(x, z, r, dmg) {
    for (const p of this.players.values()) if (Math.hypot(p.x - x, p.z - z) < r) this.hurt(p, dmg, null, 'boom', x, z, 5)
  }
  playerOut(p, e) {
    p.hp = 0
    p.st = 'out'
    p.outT = this.t
    p.combo = 0
    p.block = 0
    p.prof.run.outs++
    p.prof.stats.outs++
    this.dropHeld(p)
    this.release(p)
    p.outBy = e?.name || (e ? 'a ragdoll' : 'the floor')
    this.to(p, 'out', { by: p.outBy, wait: PLAYER.outTime, owed: p.owed ? 1 : 0 })
    this.all('pout', { id: p.id, on: 1 }, p.id)
    // Hurt enemies recover a little while the player walks back.
    for (const q of this.enemies.values()) {
      if (!q.by.has(p.id) || q.st === 'ko' || q.fresh) continue
      const seg = Math.ceil(q.hp / segHp(q)) * segHp(q)
      q.hp = Math.min(seg, q.hp + segHp(q) * (q.boss ? 0.15 : 0.5))
      this.all('hpmax', { e: q.id, hp: r2(q.hp), hpMax: r2(q.hpMax) })
      if (q.tgt === p.id) this.brain.calmDown(q)
    }
    if (e && !e.boss) this.say(e, 'winning', 1)
    this.dirty(p)
  }
  m_back(p) {
    if (p.st !== 'out' || this.t - p.outT < PLAYER.outTime - 0.6) return
    const s = (this.team.normals < NORMALS && this.L.late) || this.L.spawn
    this.standUp(p, s.x + (this.r() - 0.5) * 2, s.z, maxHp(p.prof))
    p.a = s.a
  }
  // A verified revive video: back on the spot.
  revive(id) {
    const p = this.players.get(id)
    if (!p) return false
    if (p.st !== 'out') {
      p.owed = true // the video counted, but too late: kept for the next knockout
      return false
    }
    this.standUp(p, p.x, p.z, maxHp(p.prof) * 0.75)
    this.blast(p, p.x, p.z, 3.4, 14, 8)
    return true
  }
  m_owed(p) {
    if (p.owed && p.st === 'out' && this.t - p.outT > PLAYER.outTime - 0.6) (p.owed = false), this.revive(p.id)
  }
  standUp(p, x, z, hp) {
    Object.assign(p, { st: 'play', hp, x, z, y: 0, safe: this.t + PLAYER.safe, first: true })
    this.later(0.7, () => (p.first = false))
    this.to(p, 'backin', { x: r2(x), z: r2(z), hp })
    this.all('pout', { id: p.id, on: 0, x: r2(x), z: r2(z) }, p.id)
  }
  // Ad breaks and hidden tabs (limited, so nobody can hide in one for ever).
  m_hold(p, m) {
    const on = m.on === true && p.holdT < ROOM.holdMax
    p.held = on ? 1 : 0
    if (on) this.release(p)
    else p.safe = Math.max(p.safe, this.t + 2)
    this.all('paway', { id: p.id, on }, p.id)
  }
  // A finisher plays on this player's screen: nobody may hurt them meanwhile.
  m_fin(p) {
    if (this.t < (p.finT ?? 0)) return
    p.finT = this.t + 6
    p.safe = Math.max(p.safe, this.t + 1.9)
  }
  m_emote(p, m) {
    super.m_emote(p, m)
    if (m.on === false) return
    // Calm guests near enough join in.
    for (const e of this.enemies.values()) if (e.st === 'calm' && !e.seat && !e.boss && Math.hypot(e.x - p.x, e.z - p.z) < 7 && this.r() < 0.6) (e.act = 'dance'), this.all('eact', { e: e.id, act: 'dance' })
  }
  m_act(p, m) {
    if (m.do === 'recharge') {
      if (p.ownBack <= this.t) return
      if (p.prof.cash < PRICES.recharge) return this.to(p, 'no', { why: 'cash', do: 'recharge' })
      p.prof.cash -= PRICES.recharge
      p.ownBack = 0
      this.dirty(p)
      this.to(p, 'acted', { do: 'recharge' })
      return this.sendProfile(p)
    }
    super.m_act(p, m)
  }
  fixOwn(p) {
    p.ownBack = 0
    p.ownDur = 1
  }

  // --- Speech ---------------------------------------------------------------------------------------------------------------------------------------------
  say(e, mood, chance = 1, boss = '') {
    if (this.t < e.sayT || this.r() > chance) return
    // At most a few bubbles at once.
    if (this.t < (this.sayT ?? 0)) return
    this.sayT = this.t + (boss ? 0 : 0.5)
    e.sayT = this.t + 4
    const l = boss ? SPEECH.boss[boss] : SPEECH[mood]
    if (l) this.all('say', { e: e.id, m: mood, n: Math.floor(this.r() * l.length), b: boss })
  }

  // --- Time -----------------------------------------------------------------------------------------------------------------------------------------------------
  tick(dt = TICK) {
    this.t += dt
    this.tickN++
    const T = this.t
    if (this.late.length) {
      const due = this.late.filter((l) => l[0] <= T)
      if (due.length) (this.late = this.late.filter((l) => l[0] > T)), due.forEach((l) => l[1]())
    }
    // One clock for the fight: it stands still only while nobody is there to play.
    if (!this.team.done && [...this.players.values()].some((p) => p.st === 'play' && !p.away && !p.held)) (this.team.time += dt), (this.team.crowd += dt * this.players.size)
    for (const p of this.players.values()) this.tickPlayer(p, dt)
    for (const e of [...this.enemies.values()]) {
      if (e.st === 'ko') {
        if (T > e.until) this.enemies.delete(e.id), this.all('gone', { e: e.id })
        continue
      }
      this.brain.tick(e, dt)
    }
    this.traps.tick(dt)
    this.panes.tick()
    if (this.tickLift(dt)) return
    this.tickShots()
    this.tickZones(dt)
    this.bossTick()
    this.populate(dt)
    if (this.tickN % 5 === 0) this.restock()
    if (this.tickN % 15 === 0) this.second()
    this.brain.events(dt)
    this.snapshots()
  }
  tickPlayer(p, dt) {
    p.budget = Math.min(24, p.budget + 2.4)
    if (p.held && (p.holdT += dt) > ROOM.holdMax) p.held = 0
    if (p.st === 'play') {
      if (T_regen(p, this.t)) p.hp = Math.min(PLAYER.regenTo, p.hp + PLAYER.regen * dt)
      if (p.combo && this.t - p.comboT > COMBO.keep) p.combo = 0
    }
    if (!p.away) {
      p.prof.stats.play += dt
      const g = p.prof.gift
      if (g.t < GIFT_AFTER && (g.t += dt) >= GIFT_AFTER) p.profT = 1
      if (p.prof.boost > 0) p.prof.boost = Math.max(0, p.prof.boost - dt)
    }
    if (p.st === 'out' && p.away && this.t - p.outT > 8) this.m_back(p)
    if (p.profT && this.tickN % 6 === p.n % 6) this.sendProfile(p)
    const h = p.holdE && this.enemies.get(p.holdE)
    if (h) {
      h.x = p.x + Math.sin(p.a) * 0.7
      h.z = p.z + Math.cos(p.a) * 0.7
      h.y = p.y
      if (this.t > h.until) this.letGo(h)
    }
  }
  second() {
    for (const f of this.food) if (!f.once && f.back && f.back <= this.t) (f.back = 0), this.all('food', { i: f.i, on: 1, t: f.t, x: f.x, z: f.z })
    this.bossCheck()
    for (const p of this.players.values()) this.to(p, 'me', { hp: r2(p.hp), pw: r2(p.power), combo: p.combo, left: left(p.prof) })
  }
  // Things thrown by enemies.
  shoot(e, p, t, o, opts = {}) {
    const d = Math.hypot(p.x - e.x, p.z - e.z)
    const v = opts.v ?? 11
    const s = { id: this.nextZ++, e: e.id, p: p.id, t, o: o?.id ?? 0, x: p.x + (opts.off ?? 0), z: p.z, dmg: opts.dmg ?? 14, at: this.t + d / v, fx: opts.fx ?? '', heavy: !!opts.heavy, back: opts.back ?? 0, blast: opts.blast }
    this.shots.push(s)
    if (o) (o.st = 'fly'), (e.hold = 0)
    this.all('ethrow', { id: s.id, e: e.id, p: p.id, o: s.o, t: OBJ[t].i, x: r2(e.x), y: r2(e.y + 1.5), z: r2(e.z), tx: r2(s.x), tz: r2(s.z), ty: r2(p.y + 1.1), T: r2(d / v), back: s.back })
    return s
  }
  // The player knocked it back in the air.
  m_bat(p, m) {
    const s = this.shots.find((s) => s.id === m.id && s.p === p.id)
    if (!s || this.t > s.at + p.rtt + 0.1) return
    this.returnShot(p, s)
  }
  returnShot(p, s) {
    this.shots = this.shots.filter((q) => q !== s)
    const e = this.enemies.get(s.e)
    const o = this.objs.get(s.o)
    if (o) this.remove(o)
    if (!e || e.st === 'ko') return
    const d = Math.hypot(p.x - e.x, p.z - e.z)
    this.all('batted', { id: s.id, p: p.id, e: e.id, t: OBJ[s.t].i, x: r2(p.x), z: r2(p.z), T: r2(d / 17) })
    this.cash(p, CASH.trick, 'RETURN TO SENDER!')
    this.later(d / 17, () => this.enemies.has(e.id) && e.st !== 'ko' && (this.strike(p, e, { k: 'x', part: 'head', dmg: s.back || 40, force: 7, dx: e.x - p.x, dz: e.z - p.z }), e.boss && this.brain.interrupt(e, 1.6)))
  }
  tickShots() {
    if (!this.shots.length) return
    for (const s of [...this.shots]) {
      const p = this.players.get(s.p)
      if (this.t < s.at + (p?.rtt ?? 0)) continue
      this.shots = this.shots.filter((q) => q !== s)
      const e = this.enemies.get(s.e)
      const o = this.objs.get(s.o)
      let res = 'miss'
      if (p && Math.hypot(p.x - s.x, p.z - s.z) < 0.95 && !(p.fl & 2 && p.y > 0.9)) res = this.judge(p, e, s.dmg, { x: e?.x ?? s.x, z: e?.z ?? s.z, heavy: s.heavy, k: s.fx || 'thrown', push: 2 })
      this.all('eland', { id: s.id, r: res, x: r2(s.x), z: r2(s.z) })
      if (res === 'perfect' && e) this.returnShot(p, s)
      else if (s.blast) this.all('boom', { x: r2(s.x), z: r2(s.z), k: 'present' }), this.hurtNear(s.x, s.z, 1.8, s.dmg)
      if (o && this.objs.has(o.id)) {
        const d = OBJ[o.t]
        if (['glass', 'ceramic', 'food'].includes(d.mat)) this.breakObj(o, null, s.x, 0.6, s.z)
        else this.settle(o, s.x, 0.1, s.z, this.r() * 6)
      }
    }
  }
  tickZones(dt) {
    if (!this.zones.length && !this.hole) return
    const T = this.t
    this.zones = this.zones.filter((z) => z.until > T)
    const by = (z) => this.players.get(z.by) ?? null
    for (const z of this.zones) {
      z.n = (z.n ?? 0) + 1
      for (const e of this.enemies.values()) {
        if (e.st === 'ko' || e.st === 'down' || e.st === 'held' || e.immune || Math.hypot(e.x - z.x, e.z - z.z) > z.r) continue
        if ((z.k === 'slip' || z.k === 'water' || z.k === 'foam' || z.k === 'ice') && !e.seat && e.st !== 'trap' && Math.hypot(e.vx, e.vz) > 1.6 && T > (e.slipT ?? 0) && this.r() < (z.k === 'water' ? 0.03 : 0.12)) {
          e.slipT = T + 4
          if (e.boss) this.brain.interrupt(e, 1.2)
          else this.strike(by(z), e, { k: 'x', part: 'body', dmg: 6, force: KD, dx: e.vx, dz: e.vz, chain: true }), this.say(e, 'slip', 0.7), by(z) && this.traps.used(by(z), 'slip')
        } else if (z.k === 'fire' && T > (e.fireT ?? 0)) {
          e.fireT = T + 0.8
          this.strike(by(z), e, { k: 'x', part: 'body', dmg: 9, force: 1, dx: e.x - z.x || 0.1, dz: e.z - z.z, chain: true })
          this.status(e, 'burn', 2, by(z), '')
        }
      }
      if (z.k === 'gas') continue
      if (z.k === 'fire' && z.n % 8 === 0) for (const p of this.players.values()) if (Math.hypot(p.x - z.x, p.z - z.z) < z.r * 0.85 && p.y < 0.6) this.hurt(p, 5, null, 'fire', z.x, z.z)
    }
    if (this.hole) {
      const h = this.hole
      for (const e of this.enemies.values()) {
        const dx = h.x - e.x
        const dz = h.z - e.z
        const d = Math.hypot(dx, dz)
        if (d > h.r || e.st === 'ko' || e.immune || e.boss || e.st === 'held' || e.st === 'trap') continue
        const s = Math.min(d, (2.2 + (h.r - d) * 0.7) * dt)
        e.x += (dx / (d || 1)) * s
        e.z += (dz / (d || 1)) * s
        if (e.st !== 'stun') (e.st = 'stun'), (e.seat = 0), this.brain.free(e)
        e.until = h.until + 0.1
      }
    }
  }

  // --- Snapshots: positions of ragdolls and players, a few bytes each ---------------------------------------------------------------------------------------------
  // [count, (id u16, x i16 cm, z i16 cm, y u8 cm/2, angle u8, state u8, flags u8, trap flags u8) ...][count, (n u8, x, z, y i16, a u8, pitch i8, flags u8)...]
  snapshots() {
    const E = [...this.enemies.values()]
    const P = [...this.players.values()]
    for (const p of P) {
      if (p.away) continue
      const far = (this.tickN + p.n) % 5 === 0
      const list = []
      for (const e of E) if (e.st !== 'ko' && (far || Math.abs(e.x - p.x) + Math.abs(e.z - p.z) < 24)) list.push(e)
      const buf = new DataView(new ArrayBuffer(6 + list.length * 11 + P.length * 11))
      buf.setFloat32(0, this.t)
      buf.setUint8(4, list.length)
      let k = 5
      for (const e of list) {
        buf.setUint16(k, e.id)
        buf.setInt16(k + 2, e.x * 100)
        buf.setInt16(k + 4, e.z * 100)
        buf.setUint8(k + 6, clamp(e.y * 50, 0, 255))
        buf.setUint8(k + 7, (((e.a / PI2) * 256) & 255) >>> 0)
        buf.setUint8(k + 8, STATE_I[e.st])
        buf.setUint8(k + 9, (e.guard ? 1 : 0) | (e.anger > 0 ? 2 : 0) | (e.tgt === p.id ? 4 : 0) | (e.burn > this.t ? 8 : 0) | (e.frozen > this.t ? 16 : 0) | (e.blind > this.t ? 32 : 0) | (e.dizzy > this.t ? 64 : 0) | (e.beg ? 128 : 0))
        // 1 scalded, 2 and 4 how cold, 8 expects a trap, 16 oily, 32 fried golden, 64 shocked, 128 solid ice
        buf.setUint8(k + 10, (e.scald > this.t ? 1 : 0) | (e.coldT > this.t ? (e.cold & 3) << 1 : 0) | (e.eye ? 8 : 0) | (e.oily > this.t ? 16 : 0) | (e.gold > this.t ? 32 : 0) | (e.shock > this.t ? 64 : 0) | (e.solid > this.t ? 128 : 0))
        k += 11
      }
      let n = 0
      const at = k++
      for (const q of P) {
        if (q === p) continue
        n++
        k = writePlayer(buf, k, q)
      }
      buf.setUint8(at, n)
      this.io.send(p.id, 's', new Uint8Array(buf.buffer, 0, k))
    }
  }
}
const KD = 6.4
const T_regen = (p, t) => p.hp > 0 && p.hp < PLAYER.regenTo && t - p.hurtT > PLAYER.regenDelay
const clampNear = (v, at, d) => clamp(v, at - d, at + d)
Object.assign(Stage.prototype, LIFT_RULES)
const STO = { placed: 0, fixed: 1, loose: 2, held: 3, fly: 4, gone: 5 }
export const OBJ_STATES = Object.keys(STO)
export function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax
  const dz = bz - az
  const l = dx * dx + dz * dz
  const t = l ? clamp(((px - ax) * dx + (pz - az) * dz) / l, 0, 1) : 0
  return Math.hypot(px - ax - dx * t, pz - az - dz * t)
}
export function readSnapshot(u8) {
  const v = new DataView(u8.buffer, u8.byteOffset, u8.byteLength)
  const out = { t: v.getFloat32(0), e: [], p: [] }
  let k = 5
  for (let i = v.getUint8(4); i > 0; i--, k += 11) out.e.push({ id: v.getUint16(k), x: v.getInt16(k + 2) / 100, z: v.getInt16(k + 4) / 100, y: v.getUint8(k + 6) / 50, a: (v.getUint8(k + 7) / 256) * PI2, st: STATES[v.getUint8(k + 8)], f: v.getUint8(k + 9), g: v.getUint8(k + 10) })
  for (let i = v.getUint8(k++); i > 0; i--, k += 10) out.p.push({ n: v.getUint8(k), x: v.getInt16(k + 1) / 100, z: v.getInt16(k + 3) / 100, y: v.getInt16(k + 5) / 100, a: (v.getUint8(k + 7) / 256) * PI2, pitch: v.getInt8(k + 8) / 60, f: v.getUint8(k + 9) })
  return out
}
export { OBJ_IDS, HARD_MUL, INJ, GONE, BOSS_COUNT, challenge, lineCount }
