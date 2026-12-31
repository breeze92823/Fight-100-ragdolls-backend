// What the hub and a fight have in common: the players in it, checked movement, buying, emotes,
// shoving. A place knows nothing about sockets or saves; `io` does (see venue.js).
import { PLAYER, TICK } from './balance.js'
import { act, lookOf } from './economy.js'
import { rng } from './rng.js'

const PI2 = Math.PI * 2
export const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d)
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v)
export const r2 = (v) => Math.round(v * 100) / 100

// What stays with a player who changes place: the state of the owned weapon, cooldowns (ms on the
// clock), the finished run whose Cash may still be doubled, a revive that came too late.
export const newKeep = () => ({ ownDur: 1, ownBack: 0, nuke: 0, blackhole: 0, lastRun: null, owed: false })

export class Place {
  constructor(layout, io, opts = {}) {
    this.L = layout
    this.io = io
    this.r = rng(opts.seed ?? (Math.random() * 1e9) | 0)
    this.now = opts.now ?? (() => Date.now())
    this.t = 0
    this.tickN = 0
    this.step = opts.step ?? TICK // s per tick, read by the venue
    this.players = new Map()
  }
  all(type, data, except) {
    for (const p of this.players.values()) if (p.id !== except) this.io.send(p.id, type, data)
  }
  to(p, type, data) {
    this.io.send(p.id, type, data)
  }
  dirty(p) {
    this.io.save?.(p.id)
  }
  // The smallest free number: names a player in snapshots.
  freeN() {
    let n = 1
    while ([...this.players.values()].some((q) => q.n === n)) n++
    return n
  }
  playable(p) {
    return !p.away && !p.held
  }

  message(id, type, m) {
    const p = this.players.get(id)
    if (!p) return
    const fn = this['m_' + type]
    if (!fn) return
    if (!m || typeof m !== 'object') m = {}
    // A finite number of messages that cost work, refilled every tick.
    if (type !== 'pose' && type !== 'block' && type !== 'ping') {
      if (p.budget <= 0) return
      p.budget--
    }
    fn.call(this, p, m)
  }
  m_ping(p, m) {
    if (Number.isFinite(m.rtt)) p.rtt = clamp(m.rtt, 0, 0.4)
    this.to(p, 'pong', { c: num(m.c) })
  }
  m_pose(p, m) {
    if (p.st !== 'play') return
    // Sent before the player heard that they are somewhere else now.
    if (m.w !== undefined && m.w !== p.w) return
    const dt = clamp(this.t - p.moveT, 0, 0.6) + TICK
    p.moveT = this.t
    const x = num(m.x, p.x)
    const z = num(m.z, p.z)
    const y = clamp(num(m.y, p.y), -1, 5)
    const d = Math.hypot(x - p.x, z - p.z)
    const max = (PLAYER.sprint + PLAYER.slack + (this.t < p.pushT ? 14 : 0)) * dt + 0.5
    if (d > max && !p.first) {
      p.fixN = (p.fixN ?? 0) + 1
      if (p.fixN > 2) {
        p.fixN = 0
        return this.to(p, 'fix', { x: r2(p.x), y: r2(p.y), z: r2(p.z) })
      }
      p.x += ((x - p.x) * max) / d
      p.z += ((z - p.z) * max) / d
    } else {
      p.fixN = 0
      p.x = x
      p.z = z
    }
    const [x0, z0, x1, z1] = this.L.bounds
    p.x = clamp(p.x, x0, x1)
    p.z = clamp(p.z, z0, z1)
    p.y = y
    p.a = num(m.a, p.a) % PI2
    p.pitch = clamp(num(m.p), -1.6, 1.6)
    p.fl = num(m.f) & 255 // 1 sprint, 2 air, 4 block, 8 charging
    p.room = this.L.roomAt(p.x, p.z) || p.room
  }
  m_shove(p, m) {
    const q = this.players.get(m.id)
    if (!q || !this.playable(p) || !this.playable(q) || Math.hypot(p.x - q.x, p.z - q.z) > 3 || this.t < (p.shoveT ?? 0)) return
    p.shoveT = this.t + 0.4
    q.pushT = this.t + 1
    this.all('shoved', { id: q.id, by: p.id, dx: r2(Math.sin(p.a)), dz: r2(Math.cos(p.a)) })
  }
  m_emote(p, m) {
    this.all('emote', { id: p.id, k: String(m.id ?? '').slice(0, 40), on: m.on !== false })
  }
  // What this place does not allow
  refuse() {
    return ''
  }
  // Shop, daily reward, spin, gift: the same everywhere.
  m_act(p, m) {
    if (m.do === 'tut') return (p.prof.tut = Math.max(p.prof.tut, num(m.n) | 0)), this.dirty(p)
    const q = { do: String(m.do ?? ''), id: String(m.id ?? ''), kind: String(m.kind ?? '') }
    // A double tap never opens two crates or buys two keys.
    if (q.do === 'crate' || q.do === 'key' || q.do === 'keycash') {
      if (this.now() - (p.lastBuy ?? 0) < 400) return
      p.lastBuy = this.now()
    }
    const why = this.refuse(q) || act(p.prof, q, this.now(), this.r)
    if (why) return this.to(p, 'no', { why, do: q.do, id: q.id })
    if (p.prof.fix) this.fixOwn(p), delete p.prof.fix
    if (q.do === 'weapon' && p.own) this.all('phold', { id: p.id, o: -1, w: p.prof.weapon })
    if (q.do === 'cosmetic' || q.do === 'class' || q.do === 'event') this.all('peq', { id: p.id, eq: lookOf(p.prof) })
    this.dirty(p)
    this.to(p, 'acted', { do: q.do, id: q.id, kind: q.kind, got: q.got })
    this.sendProfile(p)
  }
  // A video doubled the Cash of the finished run: once per run, also after leaving the fight.
  doubleRun(p) {
    if (!p.lastRun || p.lastRun.doubled) return 0
    p.lastRun.doubled = true
    p.prof.cash += p.lastRun.cash
    p.prof.earned += p.lastRun.cash
    this.dirty(p)
    this.sendProfile(p)
    return p.lastRun.cash
  }
}

// One player in a snapshot, 10 bytes: n u8, x z y i16 cm, angle u8, pitch i8, flags u8
export function writePlayer(buf, k, q) {
  buf.setUint8(k, q.n)
  buf.setInt16(k + 1, q.x * 100)
  buf.setInt16(k + 3, q.z * 100)
  buf.setInt16(k + 5, q.y * 100)
  buf.setUint8(k + 7, (((q.a / PI2) * 256) & 255) >>> 0)
  buf.setInt8(k + 8, q.pitch * 60)
  buf.setUint8(k + 9, q.fl | (q.block ? 4 : 0))
  return k + 10
}
