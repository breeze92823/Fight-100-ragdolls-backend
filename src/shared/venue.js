// Everything one room holds: the hub and the fights behind its garage doors. Knows who is where and
// moves players between places; their profile belongs to the seat, so nothing is lost on the way.
// The server runs one per room, the browser runs one when it plays alone.
import { ROOM } from './balance.js'
import { newRun } from './economy.js'
import { Hub } from './hub.js'
import { RESTAURANT } from './layout.js'
import { newKeep } from './place.js'
import { Stage } from './stage.js'

export class Venue {
  // io: { send(id, type, data), save(id), onKo(p), onClear(p, result) }
  // opts: { reward, launch, now, seed } for the fights; only = a single layout without a hub (practice)
  constructor(io, opts = {}) {
    this.io = io
    this.opts = opts
    this.seats = new Map() // id -> { id, uid, name, look, friends, prof, keep, place, w }
    this.fights = new Set()
    this.bays = Array.from({ length: ROOM.bays }, () => null)
    this.hub = new Hub({ send: io.send, save: io.save }, { now: opts.now, bays: () => this.counts() })
  }
  counts() {
    return this.bays.map((s) => s?.players.size ?? 0)
  }
  player(id) {
    return this.seats.get(id)?.place.players.get(id)
  }
  inFight(id) {
    return this.fights.has(this.seats.get(id)?.place)
  }

  // at = a fight to return to (somebody who signed in while playing)
  join(id, { uid = '', name = 'Player', look = null, profile, friends = [] }, at = null) {
    const seat = { id, uid, name, look, friends, prof: profile, keep: newKeep(), place: null, w: 0 }
    this.seats.set(id, seat)
    if (this.opts.only) at = [...this.fights][0] ?? this.open(this.opts.only)
    else if (at?.players && at !== this.hub && !this.fights.has(at)) this.adopt(at)
    this.put(seat, at ?? this.hub, true)
    return seat
  }
  put(seat, place, fresh = false) {
    seat.place = place
    seat.w++
    if (place !== this.hub && seat.prof.run.done) seat.prof.run = newRun(seat.prof.run.night)
    place.join(seat.id, { uid: seat.uid, name: seat.name, look: seat.look, profile: seat.prof, friends: seat.friends, keep: seat.keep, w: seat.w, fresh })
    if (place !== this.hub) this.tellBays()
  }
  // hold: s an emptied fight waits for its player (signing in takes a moment)
  leave(id, hold = 0) {
    const seat = this.seats.get(id)
    if (!seat) return null
    seat.place.leave(id)
    this.seats.delete(id)
    seat.place.waitT = hold
    this.sweep()
    if (seat.place !== this.hub) this.tellBays()
    return seat
  }

  message(id, type, m) {
    const seat = this.seats.get(id)
    if (!seat) return
    if (type === 'go') return this.go(seat, m)
    if (type === 'home') return this.home(seat)
    seat.place.message(id, type, m)
  }
  // Through a garage door: into its fight, or into a new one when it is empty.
  go(seat, m) {
    if (seat.place !== this.hub) return
    const p = this.hub.players.get(seat.id)
    if (!p || p.budget <= 0) return
    p.budget--
    const i = Number.isInteger(m?.bay) && m.bay >= 0 && m.bay < this.bays.length ? m.bay : this.pick()
    if ((this.bays[i]?.players.size ?? 0) >= ROOM.fight) return this.io.send(seat.id, 'no', { why: 'bay', do: 'go' })
    const fight = this.bays[i] ?? (this.bays[i] = this.open(RESTAURANT))
    this.hub.leave(seat.id)
    this.put(seat, fight)
  }
  // An empty door first, else the one with the fewest players.
  pick() {
    const n = this.counts()
    return n.indexOf(Math.min(...n))
  }
  home(seat) {
    if (!this.fights.has(seat.place) || this.opts.only) return
    // Knocked out: first back on the feet, the platform's countdown must not be skipped.
    if (seat.place.players.get(seat.id)?.st !== 'play') return this.io.send(seat.id, 'no', { why: 'out', do: 'home' })
    const from = seat.place
    from.leave(seat.id)
    from.waitT = 0
    this.sweep()
    this.put(seat, this.hub)
    this.tellBays()
  }

  open(layout) {
    const { reward, launch, now, seed } = this.opts
    const s = new Stage(layout, { send: this.io.send, save: this.io.save, onKo: this.io.onKo, onClear: this.io.onClear }, { reward, launch, now, seed })
    this.fights.add(s)
    return s
  }
  adopt(s) {
    this.fights.add(s)
    const i = this.bays.indexOf(null)
    if (!this.bays.includes(s) && i >= 0) this.bays[i] = s
  }
  // Empty fights disappear at once, unless somebody is expected back.
  sweep(dt = 0) {
    let gone = false
    for (const s of this.fights) {
      if (s.players.size || (s.waitT = (s.waitT ?? 0) - dt) > 0) continue
      this.fights.delete(s)
      const i = this.bays.indexOf(s)
      if (i >= 0) this.bays[i] = null
      gone = true
    }
    if (gone) this.tellBays()
  }
  tellBays() {
    if (this.hub.players.size) this.hub.all('bays', { n: this.counts() })
  }

  // --- The same for every place -------------------------------------------------------------------
  setAway(id, on) {
    this.seats.get(id)?.place.setAway(id, on)
  }
  setLook(id, look) {
    const seat = this.seats.get(id)
    const p = this.player(id)
    if (!p) return
    seat.look = p.look = look
    seat.place.all('plook', { id, look }, id)
  }
  revive(id) {
    return this.seats.get(id)?.place.revive(id) ?? false
  }
  doubleRun(id) {
    const p = this.player(id)
    return p ? this.seats.get(id).place.doubleRun(p) : 0
  }

  // Every place has its own rhythm; empty ones stand still.
  tick(dt) {
    for (const s of [this.hub, ...this.fights]) {
      if (!s.players.size) continue
      s.acc = Math.min(0.3, (s.acc ?? 0) + dt)
      while (s.acc >= s.step) {
        s.acc -= s.step
        if (this.opts.onError) {
          try {
            s.tick(s.step)
          } catch (err) {
            this.opts.onError(err)
          }
        } else s.tick(s.step)
      }
    }
    this.sweep(dt)
  }
}
