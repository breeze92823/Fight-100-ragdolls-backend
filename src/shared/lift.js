// Floor by floor: the lift of a map with several floors. More methods of Stage.
// Out: lift { open, t, in, all } (t = seconds until it leaves, in = players inside), ride { to, t }.
import { maxHp } from './classes.js'
import { NORMALS } from './economy.js'
import { PLAYER } from './balance.js'

export const LIFT = { wait: 12, ride: 1.6, heal: 50 }

export const LIFT_RULES = {
  // How many normal ragdolls are left for the floors above. Each floor has a fixed number.
  floorEnd() {
    let n = NORMALS
    for (let i = 0; i <= this.floor; i++) n -= this.M.floors[i].normals ?? NORMALS
    return Math.max(0, n)
  },
  liftInfo() {
    const ps = this.riders()
    return { open: this.lift.open ? 1 : 0, t: Math.max(0, Math.round(this.lift.t * 10) / 10), in: ps.filter((p) => this.inLift(p)).length, all: ps.length, f: this.floor, n: this.M.floors.length }
  },
  riders() {
    return [...this.players.values()].filter((p) => p.st === 'play' && !p.away)
  },
  inLift(p) {
    return this.L.roomAt(p.x, p.z) === 'lift'
  },
  tellLift() {
    this.all('lift', this.liftInfo())
  },
  // Both bosses of this floor are out and its ragdolls too: DING!
  liftCheck() {
    if (this.lift.open || this.free || this.team.done || this.floor + 1 >= this.M.floors.length) return
    const bosses = this.M.bosses.filter((b) => (b.floor ?? 0) <= this.floor).length
    if (this.team.boss < bosses || this.team.normals > this.floorEnd()) return
    this.lift.open = true
    this.lift.t = 0
    for (const D of this.traps.doors) if (D.d.lift) this.traps.unlock(D)
    this.tellLift()
  },
  // Before the floor is done the door is open only for those who have just arrived. It shuts behind them.
  liftDoor() {
    const D = this.traps.doors.find((q) => q.d.lift)
    if (!D) return
    const near = (q, r) => Math.hypot(q.x - D.d.x, q.z - D.d.z) < r
    if ([...this.players.values()].some((p) => this.inLift(p))) return void (D.s === 1 && this.traps.unlock(D))
    if (D.s !== 0 || [...this.players.values()].some((p) => near(p, 1.5)) || [...this.enemies.values()].some((e) => e.st !== 'ko' && e.st !== 'trap' && (near(e, 1) || this.inLift(e)))) return
    D.s = 1
    this.traps.setNav(D, true)
    this.traps.tellDoor(D, 'shut')
  },
  // Returns true when the floor was changed: nothing of this tick goes on.
  tickLift(dt) {
    const l = this.lift
    if (!l.open) {
      if (this.M.floors.length > 1 && this.tickN % 5 === 0) this.liftDoor(), this.liftCheck()
      return false
    }
    if (l.go) {
      if (this.t < l.go) return false
      this.goFloor(this.floor + 1)
      return true
    }
    const ps = this.riders()
    const n = ps.filter((p) => this.inLift(p)).length
    if (n !== l.n) (l.n = n), (l.told = this.t), n && !l.t && (l.t = LIFT.wait), this.tellLift()
    if (!n || !l.t) return (l.t = 0), false
    l.t -= dt
    if (n === ps.length) l.t = Math.min(l.t, 0.7)
    if (l.t > 0) return false
    // Everybody rides, wherever they are.
    l.go = this.t + LIFT.ride
    for (const p of this.players.values()) this.dropHeld(p), this.release(p), (p.safe = l.go + PLAYER.safe)
    this.all('ride', { to: this.floor + 1, t: LIFT.ride })
    return false
  },
  goFloor(floor) {
    this.load(floor)
    let k = 0
    const s = (floor === 0 && this.team.normals === NORMALS ? this.L.spawn : this.L.late) ?? this.L.spawn
    for (const p of this.players.values()) {
      Object.assign(p, {
        x: s.x + ((k % 3) - 1) * 0.9, z: s.z - Math.floor(k / 3) * 0.9, y: 0, a: s.a, room: this.L.roomAt(s.x, s.z), st: 'play', hp: Math.min(maxHp(p.prof), Math.max(0, p.hp) + LIFT.heal), safe: this.t + PLAYER.safe,
        hold: 0, holdE: 0, own: false, block: 0, holdDoor: 0, first: true, moveT: this.t,
      })
      p.w = Math.round((p.w + 0.01) * 100) / 100 // steps sent from the old floor no longer count
      p.thrown.clear()
      p.att.clear()
      k++
    }
    for (const p of this.players.values()) this.sendAll(p), (p.first = true)
    this.later(0.7, () => { for (const p of this.players.values()) p.first = false })
    this.bossCheck()
  },
}
