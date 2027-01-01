// Sixteen real socket clients in one room, each with a simulated ping: they meet in the hub, go through
// the garage doors (four groups of four, or sixteen fights alone), and come back once in between.
//   npx tsx test/clients.mjs [seconds] [ping ms] [solo|team] [map]
// Starts its own server on port 2599 and prints its CPU, knockouts, refused hits and traffic.
import { spawn } from 'node:child_process'
import { Client } from '@colyseus/sdk'
import { CLASS, MOVES, RULES_VERSION } from '../src/shared/balance.js'
import { HUB_BAYS } from '../src/shared/hubLayout.js'
import { MAP_DATA } from '../src/shared/maps/index.js'
import { Nav } from '../src/shared/nav.js'
import { OBJ, OBJ_IDS } from '../src/shared/objects.js'
import { readSnapshot } from '../src/shared/stage.js'

const SECONDS = Number(process.argv[2]) || 40
const PING = Number(process.argv[3]) || 150
const SOLO = process.argv[4] === 'solo'
const MAP = process.argv[5] || 'restaurant'
const START = { map: MAP, level: 0, size: SOLO ? 1 : 4 }
const srv = spawn(process.execPath, ['--import', 'tsx', 'test/serve-cpu.ts'], { env: { ...process.env, PORT: '2599' } })
const cpu = []
srv.stdout.on('data', (d) => String(d).split('\n').filter((l) => l.startsWith('CPU')).forEach((l) => cpu.push(l)))
srv.stderr.on('data', (d) => /error/i.test(String(d)) && console.log('SERVER', String(d).slice(0, 300)))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
for (let i = 0; i < 60; i++) {
  if (await fetch('http://localhost:2599/health').then((r) => r.ok).catch(() => false)) break
  await sleep(250)
}
const [LAYOUT] = MAP_DATA[MAP].floors
const DOORS = LAYOUT.doors
const nav = new Nav(LAYOUT)
const lag = () => PING / 2 + Math.random() * 20
class Player {
  constructor(i) {
    Object.assign(this, { i, e: new Map(), o: new Map(), x: 0, z: 14, a: 0, left: 100, sent: 0, denied: 0, bytes: 0, fixes: 0, hold: 0, next: 0, others: 0, kos: 0, traps: 0, seen: 0, out: false, out_: { x: 0, z: 0 } })
  }
  async join() {
    this.room = await new Client('ws://localhost:2599').joinOrCreate('game', { rules: RULES_VERSION, token: '' })
    this.room.onMessage('*', (t, d) => {
      this.bytes += d?.length ?? JSON.stringify(d ?? '').length
      setTimeout(() => this.on(t, d), lag())
    })
  }
  // Walks to the pad of the door where a leader waits and has room
  async toDoor() {
    const mine = P.indexOf(this) % 4
    const at = HUB_BAYS[mine]
    for (let i = 0; i < 80 && Math.hypot(at.x - this.x, at.z - this.z) > 0.4; i++) {
      const l = Math.hypot(at.x - this.x, at.z - this.z)
      this.x += ((at.x - this.x) / l) * Math.min(l, 0.42)
      this.z += ((at.z - this.z) / l) * Math.min(l, 0.42)
      this.send('pose', { x: this.x, y: 0, z: this.z, a: 0, p: 0, f: 1, w: this.w })
      await sleep(66)
    }
    await sleep(100)
    this.send('bay', { bay: mine })
  }
  send(t, d = {}) {
    setTimeout(() => this.room.connection.isOpen && this.room.send(t, d), lag())
  }
  on(t, d) {
    if (t === 'world') {
      this.e.clear()
      this.o.clear()
      this.hold = 0
      this.place = d.place
      this.w = d.w
      this.trips = (this.trips ?? 0) + 1
      Object.assign(this, { x: d.x, z: d.z, id: d.you })
      for (const e of d.enemies) this.e.set(e.id, e)
      for (const o of d.objs) this.o.set(o[0], o)
    } else if (t === 's') {
      const s = readSnapshot(new Uint8Array(d))
      for (const q of s.e) Object.assign(this.e.get(q.id) ?? {}, q)
      this.others = s.p.length
    } else if (t === 'spawn') this.e.set(d.id, d)
    else if (t === 'gone') this.e.delete(d.e)
    else if (t === 'ko') this.e.get(d.e) && (this.e.get(d.e).st = 'ko')
    else if (t === 'e') this.denied++
    else if ((t === 'door' || t === 'trap' || t === 'mach') && d.by && d.by !== this.id) this.seen++
    else if (t === 'fix') (this.fixes += d.w ? 0 : 1), (this.x = d.x), (this.z = d.z), (this.w = d.w ?? this.w)
    else if (t === 'count') (this.left = d.left), this.kos++
    else if (t === 'out') (this.out = true), setTimeout(() => this.send('back'), 5200)
    else if (t === 'backin') (this.out = false), (this.x = d.x), (this.z = d.z)
    else if (t === 'break' && d.by === this.id) this.hold = 0
    else if (t === 'phold' && d.id === this.id) this.hold = d.o > 0 ? OBJ_IDS[d.t] ?? 0 : 0
  }
  tick(dt, now) {
    if (this.out || !this.id || this.place !== LAYOUT.id) return
    let best = null
    let bd = 1e9
    for (const e of this.e.values()) {
      if (e.st === 'ko' || e.boss === 'manager') continue
      const d = Math.hypot(e.x - this.x, e.z - this.z)
      if (d < bd) (bd = d), (best = e)
    }
    // Doors within reach are shut and opened all the time; the freezer runs whenever it can.
    if (now > (this.doorT ?? 0)) {
      this.doorT = now + 700
      const d = DOORS.find((q) => Math.hypot(q.x - this.x, q.z - this.z) < 2.8)
      if (d) this.traps++, this.send('operate', { id: d.id, do: this.traps % 3 ? 'use' : 'bash' })
      this.send('operate', { id: 'dial2', do: 'use' })
    }
    if (!best) return
    let dx = best.x - this.x
    let dz = best.z - this.z
    this.a = Math.atan2(dx, dz)
    if (bd > 1.5) {
      if (nav.ray(this.x, this.z, best.x, best.z) < 0.98) nav.dir(nav.to(best.x, best.z), this.x, this.z, this.out_), (dx = this.out_.x), (dz = this.out_.z)
      const l = Math.hypot(dx, dz) || 1
      const s = Math.min(bd - 1.2, 5 * dt)
      this.x += (dx / l) * s
      this.z += (dz / l) * s
    }
    this.send('pose', { x: this.x, y: 0, z: this.z, a: this.a, p: 0, f: 0, w: this.w })
    if (bd < 2 && now > this.next) {
      const o = this.hold && OBJ[this.hold]
      this.next = now + (o ? CLASS[o.cls].time : MOVES.jab.time) * 1050
      this.sent++
      this.send('hit', { k: o ? 'w' : 'f', mv: 'jab', e: best.id, part: ['head', 'body', 'armL'][this.sent % 3], dx, dz })
      if (!o && this.sent % 9 === 0) for (const q of this.o.values()) if (Math.hypot(q[3] - this.x, q[5] - this.z) < 2.4) return this.send('grab', { o: q[0] })
    }
  }
}
const P = Array.from({ length: 16 }, (_, i) => new Player(i))
for (const p of P) await p.join()
const rooms = new Set(P.map((p) => p.room.roomId))
await sleep(1500)
const inHub = Math.min(...P.map((p) => p.place === 'hub' ? 1 : 0))
// The first four lead, the others walk to their doors.
const together = async () => {
  if (SOLO) return P.forEach((p) => p.send('start', START))
  P.slice(0, 4).forEach((p) => p.send('start', START))
  await sleep(500)
  await Promise.all(P.slice(4).map((p) => p.toDoor()))
}
void together()
setTimeout(() => P.forEach((p) => p.send('home')), SECONDS * 500)
setTimeout(() => void together(), SECONDS * 500 + 1500)
const t0 = Date.now()
let last = t0
await new Promise((r) => {
  const id = setInterval(() => {
    const now = Date.now()
    for (const p of P) p.tick((now - last) / 1000, now)
    last = now
    if (now - t0 > SECONDS * 1000) clearInterval(id), r()
  }, 66)
})
const sum = (k) => P.reduce((n, p) => n + p[k], 0)
console.log(JSON.stringify({ rooms: rooms.size, metInHub: !!inHub, placesSeen: Math.min(...P.map((p) => p.trips)), seesOthers: Math.min(...P.map((p) => p.others)), ping: PING, hits: sum('sent'), denied: sum('denied'), corrections: sum('fixes'), knockoutsCounted: sum('kos'), trapsUsed: sum('traps'), seenFromTeammates: sum('seen'), left: P.map((p) => p.left).join(' '), kBps: +(sum('bytes') / 16 / SECONDS / 1024).toFixed(1) }))
console.log(cpu.slice(1).join('\n'))
srv.kill()
process.exit(0)
