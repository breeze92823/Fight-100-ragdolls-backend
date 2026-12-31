// Everything one room holds: the hub, its garage doors and the fights behind them. Knows who is where
// and moves players between places; their profile belongs to the seat, so nothing is lost on the way.
// The server runs one per room, the browser runs one when it plays alone.
import { ROOM } from './balance.js'
import { newRun, unlocked, welcomeKey } from './economy.js'
import { Hub } from './hub.js'
import { HUB_BAYS } from './hubLayout.js'
import { RESTAURANT } from './layout.js'
import { mapReady, SIZES } from './maps.js'
import { newKeep } from './place.js'
import { Stage } from './stage.js'

const LAYOUTS = { restaurant: RESTAURANT }

// A garage door: free -> setup (its leader chooses) -> open (others walk in) -> doors (closing) -> free
const freeBay = (i) => ({ i, st: 'free', who: [], map: '', level: 0, size: 0, until: 0 })

export class Venue {
  // io: { send(id, type, data), save(id), onKo(p), onClear(p, result) }
  // opts: { reward, launch, now, seed } for the fights; only = a single layout without a hub (practice)
  constructor(io, opts = {}) {
    this.io = io
    this.opts = opts
    this.time = 0
    this.nextFight = 1
    this.seats = new Map() // id -> { id, uid, name, look, friends, prof, keep, place, w }
    this.fights = new Set()
    this.bays = Array.from({ length: ROOM.bays }, (_, i) => freeBay(i))
    this.hub = new Hub({ send: io.send, save: io.save }, { now: opts.now, bays: () => this.board() })
  }
  // What the hub shows: every door, and the fights that still have room
  board() {
    return {
      b: this.bays.map((b) => ({ st: b.st, who: b.who, by: this.seats.get(b.who[0])?.name ?? '', map: b.map, level: b.level, size: b.size, t: b.st === 'free' ? 0 : Math.max(0, Math.round((b.until - this.time) * 10) / 10) })),
      f: [...this.fights].filter((s) => s.max > s.players.size && s.players.size && !s.team.done).map((s) => ({ id: s.fid, map: s.map, level: s.lv, left: s.left(), n: s.players.size, max: s.max, who: [...s.players.values()].map((p) => [p.name, p.uid]) })),
    }
  }
  player(id) {
    return this.seats.get(id)?.place.players.get(id)
  }
  inFight(id) {
    return this.fights.has(this.seats.get(id)?.place)
  }
  bayOf(id) {
    return this.bays.find((b) => b.who.includes(id)) ?? null
  }

  // at = a fight to return to (somebody who signed in while playing)
  join(id, { uid = '', name = 'Player', look = null, profile, friends = [] }, at = null) {
    const seat = { id, uid, name, look, friends, prof: profile, keep: newKeep(), place: null, w: 0 }
    this.seats.set(id, seat)
    if (this.opts.only) at = [...this.fights][0] ?? this.open(this.opts.only, 'restaurant', 0, ROOM.maxClients)
    else if (at?.players && at !== this.hub) this.fights.add(at)
    this.put(seat, at ?? this.hub, true)
    return seat
  }
  put(seat, place, fresh = false) {
    seat.place = place
    seat.w++
    if (place === this.hub) seat.prof.run = newRun() // a fight that was left is over
    place.join(seat.id, { uid: seat.uid, name: seat.name, look: seat.look, profile: seat.prof, friends: seat.friends, keep: seat.keep, w: seat.w, fresh })
    if (place !== this.hub) this.tellBays()
  }
  // hold: s an emptied fight waits for its player (signing in takes a moment)
  leave(id, hold = 0) {
    const seat = this.seats.get(id)
    if (!seat) return null
    this.quitBay(id)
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
    if (type === 'home') return this.home(seat)
    const fn = { bay: this.claim, start: this.start, now: this.startNow, quit: this.quit, go: this.go }[type]
    if (!fn) return seat.place.message(id, type, m)
    const p = seat.place === this.hub && this.hub.players.get(id)
    if (!p || p.budget <= 0) return
    p.budget--
    fn.call(this, seat, m && typeof m === 'object' ? m : {})
  }
  no(seat, why, act) {
    this.io.send(seat.id, 'no', { why, do: act })
  }

  // --- Garage doors --------------------------------------------------------------------------------
  // { bay } = the door whose pad somebody stands on; without it the first free one.
  claim(seat, m) {
    const mine = this.bayOf(seat.id)
    const b = Number.isInteger(m.bay) ? this.bays[m.bay] : mine ?? this.bays.find((q) => q.st === 'free')
    if (!b) return this.no(seat, 'bays', 'bay')
    if (b === mine) return
    if (b.st === 'setup') return this.no(seat, 'setup', 'bay')
    if (b.st === 'doors') return this.no(seat, 'full', 'bay')
    if (b.st === 'open') {
      if (!unlocked(seat.prof, b.map, b.level)) return this.no(seat, 'locked', 'bay')
      // Joining means standing there: nobody is pulled into a fight from the other end of the hall.
      if (!this.onPad(seat.id, b, 1.5)) return this.no(seat, 'far', 'bay')
    }
    this.quitBay(seat.id)
    b.who.push(seat.id)
    if (b.st === 'free') (b.st = 'setup'), (b.until = this.time + ROOM.setup)
    if (b.st === 'open' && b.who.length >= b.size) this.close(b)
    else this.tellBays()
  }
  // { map, level, size }: alone at once, otherwise the door opens for others.
  start(seat, m) {
    const { map, level, size } = m
    if (!mapReady(map) || !LAYOUTS[map] || !Number.isInteger(level) || !SIZES.includes(size)) return this.no(seat, 'unknown', 'start')
    if (!unlocked(seat.prof, map, level)) return this.no(seat, 'locked', 'start')
    if (size === 1) {
      this.quitBay(seat.id)
      return this.begin([seat], map, level, 1)
    }
    let b = this.bayOf(seat.id)
    if (b && b.st !== 'setup') return
    if (!b) {
      b = this.bays.find((q) => q.st === 'free')
      if (!b) return this.no(seat, 'bays', 'start')
      b.who.push(seat.id)
    }
    Object.assign(b, { st: 'open', map, level, size, until: this.time + ROOM.wait })
    // The leader stands on the pad while others come.
    const pad = HUB_BAYS[b.i]
    this.hub.stand(seat.id, pad.x, pad.z - 0.3, 0)
    this.tellBays()
  }
  startNow(seat) {
    const b = this.bayOf(seat.id)
    if (b?.st === 'open' && b.who[0] === seat.id) this.close(b)
  }
  quit(seat) {
    this.quitBay(seat.id)
  }
  // Out of a door. The next one leads; an empty door is free again.
  quitBay(id) {
    const b = this.bayOf(id)
    if (!b) return
    b.who = b.who.filter((q) => q !== id)
    if (!b.who.length) this.bays[b.i] = freeBay(b.i)
    this.tellBays()
  }
  onPad(id, b, more = 0) {
    const p = this.hub.players.get(id)
    const pad = HUB_BAYS[b.i]
    return !!p && Math.abs(p.x - pad.x) < pad.w / 2 + more && Math.abs(p.z - pad.z) < pad.d / 2 + more
  }
  close(b) {
    b.st = 'doors'
    b.until = this.time + ROOM.doors
    for (const id of b.who) this.io.send(id, 'doors', { bay: b.i })
    this.tellBays()
  }
  tickBays() {
    for (const b of this.bays) {
      if (b.st === 'free') continue
      if (b.st === 'open') for (const id of b.who) if (!this.onPad(id, b, 0.7)) this.quitBay(id), this.io.send(id, 'bayoff', { why: 'left' })
      if (this.bays[b.i] !== b || this.time < b.until) continue
      if (b.st === 'setup') {
        const id = b.who[0]
        this.quitBay(id)
        this.io.send(id, 'bayoff', { why: 'slow' })
      } else if (b.st === 'open') this.close(b)
      else {
        const who = b.who.map((id) => this.seats.get(id)).filter((s) => s?.place === this.hub)
        this.bays[b.i] = freeBay(b.i)
        if (who.length) this.begin(who, b.map, b.level, b.size)
      }
    }
  }

  // --- Fights ----------------------------------------------------------------------------------------
  begin(seats, map, level, max) {
    const s = this.open(LAYOUTS[map], map, level, max)
    for (const seat of seats) this.enter(seat, s)
    return s
  }
  enter(seat, s) {
    this.hub.leave(seat.id)
    this.put(seat, s)
  }
  // Into a fight that is going on and has room
  go(seat, m) {
    const s = [...this.fights].find((f) => f.fid === m.fight)
    if (!s || !s.players.size || s.team.done) return this.no(seat, 'gone', 'go')
    if (s.players.size >= s.max) return this.no(seat, 'full', 'go')
    if (!unlocked(seat.prof, s.map, s.lv)) return this.no(seat, 'locked', 'go')
    this.quitBay(seat.id)
    this.enter(seat, s)
  }
  home(seat) {
    if (!this.fights.has(seat.place) || this.opts.only) return
    // Knocked out: first back on the feet, the platform's countdown must not be skipped.
    if (seat.place.players.get(seat.id)?.st !== 'play') return this.no(seat, 'out', 'home')
    const from = seat.place
    from.leave(seat.id)
    from.waitT = 0
    this.sweep()
    const key = welcomeKey(seat.prof)
    this.put(seat, this.hub)
    if (key) this.io.save?.(seat.id), this.io.send(seat.id, 'gotkey', { n: 1 })
    this.tellBays()
  }
  // max = players this fight may hold, lv = its level of difficulty
  open(layout, map, level, max) {
    const { reward, launch, now, seed } = this.opts
    const s = new Stage(layout, { send: this.io.send, save: this.io.save, onKo: this.io.onKo, onClear: this.io.onClear }, { reward, launch, now, seed })
    Object.assign(s, { fid: this.nextFight++, map, lv: level, max })
    this.fights.add(s)
    return s
  }
  // Empty fights disappear at once, unless somebody is expected back.
  sweep(dt = 0) {
    let gone = false
    for (const s of this.fights) {
      if (s.players.size || (s.waitT = (s.waitT ?? 0) - dt) > 0) continue
      this.fights.delete(s)
      gone = true
    }
    if (gone) this.tellBays()
  }
  tellBays() {
    if (this.hub.players.size) this.hub.all('bays', this.board())
  }

  // --- The same for every place -------------------------------------------------------------------
  setAway(id, on) {
    if (on) this.quitBay(id)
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
    this.time += dt
    this.tickBays()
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
    // Running fights in the hub's list: their counts, now and then
    if (this.time < (this.listAt ?? 0)) return
    this.listAt = this.time + 5
    const list = JSON.stringify(this.board().f)
    if (list !== this.listWas) (this.listWas = list), this.tellBays()
  }
}
