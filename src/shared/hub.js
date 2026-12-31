// The hub: players walk about, see each other, buy things. Nobody can be hurt here. Same interface as
// Stage, but it only sends players who moved.
import { GIFT_AFTER, ROOM } from './balance.js'
import { lookOf } from './economy.js'
import { HUB, hubSpawn } from './hubLayout.js'
import { Place, r2, writePlayer } from './place.js'

export class Hub extends Place {
  constructor(io, opts = {}) {
    super(HUB, io, { ...opts, step: ROOM.hubStep })
    this.bays = opts.bays ?? (() => ({ b: [], f: [] })) // doors and open fights, see Venue.board
  }
  join(id, { uid = '', name = 'Player', look = null, profile, friends = [], keep, w = 0, fresh = false }) {
    const n = this.freeN()
    const s = hubSpawn(n)
    const p = { id, uid, name, look, prof: profile, friends: new Set(friends), keep, w, n, x: s.x, y: 0, z: s.z, a: s.a, pitch: 0, fl: 0, room: 'hub', st: 'play', moveT: this.t, pushT: 0, rtt: 0.05, budget: 6, away: false, held: 0, lastRun: keep?.lastRun ?? null, moved: false }
    this.all('join', { ...this.pInfo(p), fresh })
    this.players.set(id, p)
    this.sendAll(p)
    return p
  }
  leave(id) {
    if (!this.players.delete(id)) return
    this.all('leave', { id })
  }
  pInfo(p) {
    return { id: p.id, n: p.n, uid: p.uid, name: p.name, look: p.look, x: r2(p.x), z: r2(p.z), y: r2(p.y), a: r2(p.a), hold: 0, weapon: p.prof.weapon, eq: lookOf(p.prof), st: 'play' }
  }
  sendAll(p) {
    this.to(p, 'world', { place: 'hub', w: p.w, you: p.id, n: p.n, x: r2(p.x), y: r2(p.y), z: r2(p.z), a: r2(p.a), hp: 200, st: 'play', hold: 0, t: r2(this.t), players: [...this.players.values()].filter((q) => q !== p).map((q) => this.pInfo(q)), enemies: [], objs: [], food: [], zones: [], event: '', bays: this.bays() })
    this.sendProfile(p)
  }
  sendProfile(p) {
    const s = (ms) => Math.max(0, (ms - this.now()) / 1000)
    const k = p.keep ?? {}
    p.profT = 0
    this.to(p, 'profile', { ...p.prof, now: this.now(), own1: { dur: k.ownDur ?? 1, back: s(k.ownBack ?? 0) }, cd: { nuke: s(k.nuke ?? 0), blackhole: s(k.blackhole ?? 0) } })
  }
  fixOwn(p) {
    if (p.keep) (p.keep.ownBack = 0), (p.keep.ownDur = 1)
  }
  setAway(id, on) {
    const p = this.players.get(id)
    if (!p) return
    p.away = on
    if (!on) this.sendAll(p)
    this.all('paway', { id, on }, id)
  }
  m_pose(p, m) {
    const was = p.x + p.z * 100 + p.y * 1e4 + p.a * 1e6 + p.fl * 1e8
    super.m_pose(p, m)
    if (was !== p.x + p.z * 100 + p.y * 1e4 + p.a * 1e6 + p.fl * 1e8) p.moved = true
  }
  m_hold(p, m) {
    p.held = m.on === true ? 1 : 0
    this.all('paway', { id: p.id, on: !!p.held }, p.id)
  }
  // Puts a player somewhere; positions still on their way from the old spot are not taken for running.
  stand(id, x, z, a) {
    const p = this.players.get(id)
    if (!p) return
    Object.assign(p, { x, z, y: 0, a, moved: true, w: p.w + 0.001 })
    this.to(p, 'fix', { x: r2(x), y: 0, z: r2(z), w: p.w })
  }
  // "Reset character" of the platform: back to the starting place.
  m_reset(p) {
    const s = hubSpawn(p.n)
    this.stand(p.id, s.x, s.z, s.a)
  }
  // A revive video that ended after its player came back here: kept for the next knockout.
  revive(id) {
    const p = this.players.get(id)
    if (p?.keep) p.keep.owed = true
    return false
  }
  tick(dt) {
    this.t += dt
    this.tickN++
    for (const p of this.players.values()) {
      p.budget = Math.min(24, p.budget + 2.4)
      if (p.away) continue
      p.prof.stats.play += dt
      const g = p.prof.gift
      if (g.t < GIFT_AFTER && (g.t += dt) >= GIFT_AFTER) this.sendProfile(p)
    }
    this.snapshots()
  }
  snapshots() {
    const moved = [...this.players.values()].filter((p) => p.moved)
    if (!moved.length) return
    for (const p of this.players.values()) {
      const n = moved.length - (p.moved ? 1 : 0)
      if (p.away || !n) continue
      const buf = new DataView(new ArrayBuffer(6 + n * 10))
      buf.setFloat32(0, this.t)
      buf.setUint8(5, n)
      let k = 6
      for (const q of moved) if (q !== p) k = writePlayer(buf, k, q)
      this.io.send(p.id, 's', new Uint8Array(buf.buffer))
    }
    for (const p of moved) p.moved = false
  }
}
