// What ragdolls decide: calm life, the shock of the first punch, fighting, fleeing, bosses, events.
// Warnings come first in every attack: the strike is judged only after the wind-up has been shown.
import { ATTACKS, ENEMY, lv, TICK } from './balance.js'
import { INJ } from './combat.js'
import { left } from './economy.js'
import { OBJ } from './objects.js'
import { BOSSES, MOVE } from './bosses.js'

const TAU = Math.PI * 2
const turn = (a, b, max) => {
  const d = Math.atan2(Math.sin(b - a), Math.cos(b - a))
  return Math.abs(d) <= max ? b : a + Math.sign(d) * max
}
const CHAT = { party: 'party', kitchen: 'kitchen', office: 'office', store: 'store', toilets: 'toilets', freezer: 'freezer', stage: 'band' }
const NEAR_WEAPONS = { waitress: ['tray', 'plate'], chef: ['pan', 'rollingpin'], band: ['guitar', 'micstand', 'drumstick'], worker: ['broom', 'box'], party: ['present', 'woodstool'], office: ['phone', 'book'] }
export const EVENTS = [
  { id: 'lightsout', name: 'LIGHTS OUT!', time: 22 }, { id: 'birthday', name: 'BIRTHDAY SONG!', time: 20 }, { id: 'foodfight', name: 'FOOD FIGHT!', time: 26 },
  { id: 'rush', name: 'RUSH HOUR!', time: 24 }, { id: 'fire', name: 'KITCHEN FIRE!', time: 24 }, { id: 'inspector', name: 'HEALTH INSPECTOR!', time: 30 },
  { id: 'powercut', name: 'POWER CUT!', time: 18 }, { id: 'burst', name: 'BURST MAIN!', time: 24 }, { id: 'heatwave', name: 'HEATWAVE!', time: 24 }, { id: 'breakdown', name: 'FREEZER BREAKDOWN!', time: 24 },
]

export class Brain {
  constructor(S) {
    this.S = S
    this.out = { x: 0, z: 0 }
    this.push = { x: 0, z: 0 }
    this.flowT = new Map() // player id -> { field, t }
  }

  // --- Helpers ----------------------------------------------------------------------------------------------
  target(e) {
    const p = this.S.players.get(e.tgt)
    return p && p.st === 'play' && !p.away && !p.held ? p : null
  }
  nearest(e, max = 99) {
    let best = null
    let bd = max
    for (const p of this.S.players.values()) {
      if (!this.S.playable(p)) continue
      const d = Math.hypot(p.x - e.x, p.z - e.z)
      if (d < bd) (bd = d), (best = p)
    }
    return best
  }
  angryAt(p) {
    let n = 0
    for (const e of this.S.enemies.values()) if (e.tgt === p.id && e.anger > 0 && e.st !== 'ko') n++
    return n
  }
  room(p) {
    const l = left(p.prof)
    return l > 96 ? 2 : l > 93 ? 3 : l > 65 ? 5 : ENEMY.angryMax
  }
  tokens(p) {
    const l = left(p.prof)
    return ENEMY.tokens[l > 65 ? 0 : l > 35 ? 1 : 2]
  }
  free(e) {
    e.token = false
    e.atkN++
    const p = this.S.players.get(e.tgt)
    p?.att.delete(e.id)
    if (e.station && e.station.by === e.id && e.st !== 'calm' && e.st !== 'walk') e.left = true
  }
  interrupt(e, time) {
    if (e.st === 'down' || e.st === 'ko') return
    if (e.st === 'trap') return
    this.free(e)
    e.st = 'stagger'
    e.until = this.S.t + time
    e.guard = false
    this.S.all('atkstop', { e: e.id, t: time })
  }
  chaseField(p) {
    let f = this.flowT.get(p.id)
    if (!f) this.flowT.set(p.id, (f = { field: new Uint16Array(this.S.nav.n), t: -9 }))
    if (this.S.t - f.t > 0.45) {
      f.t = this.S.t + (p.n % 5) * 0.04
      this.S.nav.flow(this.S.nav.nearest(p.x, p.z), f.field)
    }
    return f.field
  }

  // Walks one step, sliding along what is in the way and keeping a little distance from others.
  move(e, dx, dz, speed, dt, face = true) {
    const S = this.S
    let px = 0
    let pz = 0
    for (const q of S.enemies.values()) {
      if (q === e || q.st === 'ko' || q.st === 'held' || q.st === 'down') continue
      const x = e.x - q.x
      const z = e.z - q.z
      if (x > 0.8 || x < -0.8 || z > 0.8 || z < -0.8) continue
      const d = Math.hypot(x, z)
      if (d < 0.75) (px += (x / (d || 1)) * (0.75 - d) * 2.4), (pz += (z / (d || 1)) * (0.75 - d) * 2.4)
    }
    // Nobody walks into a player.
    for (const p of S.players.values()) {
      const x = e.x - p.x
      const z = e.z - p.z
      const d = Math.hypot(x, z)
      if (d < 1 && p.st === 'play') (px += (x / (d || 1)) * (1 - d) * 5), (pz += (z / (d || 1)) * (1 - d) * 5)
    }
    const push = this.push
    push.x = push.z = 0
    S.traps.steer(e, push)
    px += push.x
    pz += push.z
    speed *= S.traps.pace(e)
    const hurtLeg = (e.inj & INJ.legL ? 1 : 0) + (e.inj & INJ.legR ? 1 : 0) + (e.inj & (INJ.noLegL | INJ.noLegR) ? 2 : 0)
    speed *= [1, 0.8, 0.65, 0.55, 0.5][hurtLeg]
    if (e.frozen > S.t) speed = 0
    const k = 1 - Math.exp(-9 * dt)
    e.vx += (dx * speed + px - e.vx) * k
    e.vz += (dz * speed + pz - e.vz) * k
    const nx = e.x + e.vx * dt
    const nz = e.z + e.vz * dt
    const inside = S.nav.free(e.x, e.z)
    if (!inside) {
      // Pushed into furniture or through a wall: back to the nearest open floor.
      const c = S.nav.nearest(e.x, e.z, 12)
      const x = c >= 0 ? S.nav.cx(c % S.nav.w) : S.L.spawn.x
      const z = c >= 0 ? S.nav.cz((c / S.nav.w) | 0) : S.L.spawn.z
      const d = Math.hypot(x - e.x, z - e.z)
      if (c < 0 || d < 0.3) (e.x = x), (e.z = z)
      else (e.x += ((x - e.x) / d) * Math.min(d, 4 * dt)), (e.z += ((z - e.z) / d) * Math.min(d, 4 * dt))
    } else if (S.nav.free(nx, nz)) (e.x = nx), (e.z = nz)
    else if (S.nav.free(nx, e.z)) (e.x = nx), (e.vz = 0)
    else if (S.nav.free(e.x, nz)) (e.z = nz), (e.vx = 0)
    else e.vx = e.vz = 0
    e.y = S.L.floorY(e.x, e.z)
    const v = Math.hypot(e.vx, e.vz)
    if (face && v > 0.4) e.a = turn(e.a, Math.atan2(e.vx, e.vz), 9 * dt)
    return v
  }
  stand(e, dt) {
    this.move(e, 0, 0, 0, dt, false)
  }
  faceTo(e, x, z, dt, rate = 7) {
    e.a = turn(e.a, Math.atan2(x - e.x, z - e.z), rate * dt)
  }
  walkTo(e, x, z, speed, dt) {
    const S = this.S
    const d = Math.hypot(x - e.x, z - e.z)
    if (d < 0.35) return true
    if (d < 1.2 && S.nav.ray(e.x, e.z, x, z) >= 1) return this.move(e, (x - e.x) / d, (z - e.z) / d, Math.min(speed, d * 3), dt), false
    const cells = S.nav.dir(S.nav.to(x, z), e.x, e.z, this.out)
    if (cells >= 65535) return !S.traps.stuck(e) // a shut door is in the way
    if (cells <= 1) return true // as close as the furniture allows
    this.move(e, this.out.x, this.out.z, speed, dt)
    return false
  }
  // Stands up from a chair before doing anything else.
  rise(e) {
    if (!e.seat && this.S.nav.free(e.x, e.z)) return
    e.seat = 0
    if (!this.S.nav.free(e.x, e.z)) this.S.unstick(e)
    e.y = this.S.L.floorY(e.x, e.z)
  }

  // --- Reactions -------------------------------------------------------------------------------------------------
  onHit(e, p, r, was, hit = {}) {
    const S = this.S
    if (e.boss) {
      if (r.force > 6 && was !== 'wind' && was !== 'dash') this.interrupt(e, 0.3)
      return this.anger(e, p)
    }
    if (was === 'held' || was === 'down' || was === 'getup' || was === 'stun' || was === 'trap') return
    this.rise(e)
    this.free(e)
    e.guard = false
    e.st = 'stagger'
    e.until = S.t + Math.min(0.75, 0.2 + r.force * 0.05)
    // After a few quick hits in a row the experienced ones cover up for a moment.
    e.row = S.t - (e.rowT ?? -9) < 1.4 ? (e.row ?? 0) + 1 : 1
    e.rowT = S.t
    // They cover up sooner against a weapon that has beaten many of them.
    if (e.row >= 4 - Math.round(5 * S.traps.chance('w:' + (hit.o ?? 'fists'))) && p && left(p.prof) < 90 && !(e.inj & (INJ.noArmL | INJ.noArmR)) && e.mood > 0.3) (e.row = 0), (e.guardT = S.t + 1.3 + e.mood)
    // Shoved back a little.
    e.vx = r.dx ?? 0
    const l = S.landing(e, Math.sin(e.a + Math.PI), Math.cos(e.a + Math.PI), 0)
    void l
    if (p) {
      const dx = e.x - p.x
      const dz = e.z - p.z
      const d = Math.hypot(dx, dz) || 1
      const push = Math.min(0.55, r.force * 0.07)
      const k = S.nav.ray(e.x, e.z, e.x + (dx / d) * push, e.z + (dz / d) * push)
      e.x += (dx / d) * push * k
      e.z += (dz / d) * push * k
    }
    S.say(e, r.part === 'head' ? 'hurt' : 'hurt', 0.12)
    this.anger(e, p)
  }
  anger(e, p) {
    if (!p) return
    e.anger = 1
    e.calmT = this.S.t + ENEMY.calmAfter
    if (!this.target(e) || e.tgt !== p.id) (e.tgt = p.id)
    if (e.boss) return
    // Some would rather run once they are badly hurt.
    if (e.segs > 1 && e.hp < e.hpMax / e.segs && !e.begged && e.mood > 0.8) {
      e.begged = true
      e.beg = true
      this.S.say(e, 'begging', 1)
    }
  }
  // The room notices: shock first, then everybody decides.
  alarm(e, p) {
    if (!p) return
    const S = this.S
    if (S.t < (p.alarmT ?? 0)) return
    p.alarmT = S.t + 1.4
    let friends = this.angryAt(p)
    const room = this.room(p)
    let shouted = false
    for (const q of S.enemies.values()) {
      if (q === e || q.boss || q.immune || q.decoy || (q.st !== 'calm' && q.st !== 'walk')) continue
      const d = Math.hypot(q.x - e.x, q.z - e.z)
      if (d > 10 || (d > 4 && S.nav.ray(q.x, q.z, e.x, e.z) < 0.6)) continue
      this.rise(q)
      q.st = 'shock'
      q.until = S.t + 0.5 + S.r() * 0.7
      q.from = p.id
      const join = friends < room && d < 6.5 && q.mood > 0.25
      if (join) friends++
      q.plan = join ? 'fight' : q.mood < 0.45 ? 'hide' : 'flee'
      if (!shouted && S.r() < 0.6) (shouted = true), S.say(q, 'shock', 1)
    }
  }
  calmDown(e) {
    this.free(e)
    e.guard = false
    if (!e.fresh && !e.boss && e.st !== 'ko') {
      const seg = e.hpMax / e.segs
      e.hp = Math.min(Math.ceil(e.hp / seg) * seg, e.hp + seg * 0.5)
      this.S.all('hpmax', { e: e.id, hp: Math.round(e.hp * 100) / 100, hpMax: Math.round(e.hpMax * 100) / 100 })
    }
    e.tgt = ''
    e.anger = 0
    e.beg = false
    if (e.boss || e.st === 'ko' || e.st === 'down' || e.st === 'held' || e.st === 'trap') return
    e.st = 'walk'
  }
  blocked(e, p) {
    if (!e.boss && e.st === 'circle') e.guardT = Math.max(e.guardT, this.S.t + 0.5)
    this.S.say(e, 'taunt', 0.3, e.boss)
    if (p) this.anger(e, p)
  }

  // --- One ragdoll, one tick -----------------------------------------------------------------------------------------
  tick(e, dt) {
    const S = this.S
    const T = S.t
    if (e.burn > T && T > (e.burnT ?? 0)) {
      e.burnT = T + 0.9
      S.strike(S.players.get(e.burnBy) ?? null, e, { k: 'x', part: 'body', dmg: e.boss ? 7 : 6, force: 0, dx: 0.01, dz: 0.01, chain: true })
      if (e.st === 'ko') return
    }
    if (e.wear && T > e.wearT) (e.wear = ''), S.all('status', { e: e.id, k: '', wear: '' })
    if (e.frozen && T > e.frozen) e.frozen = 0 // or every later hit would count as one on ice
    if (e.immune) return this.managerIdle(e, dt)
    if (e.decoy) return e.until < T ? this.popDecoy(e, null) : this.wander(e, dt)
    switch (e.st) {
      case 'calm': return this.calm(e, dt)
      case 'enter': {
        const d = Math.hypot(e.goal.x - e.x, e.goal.z - e.z)
        if (d < 0.5) return void (e.st = e.anger ? 'chase' : 'walk')
        const s = (ENEMY.walk * 1.4 * dt) / d
        e.x += (e.goal.x - e.x) * s
        e.z += (e.goal.z - e.z) * s
        e.vx = ((e.goal.x - e.x) / d) * 2
        e.vz = ((e.goal.z - e.z) / d) * 2
        e.a = turn(e.a, Math.atan2(e.goal.x - e.x, e.goal.z - e.z), 6 * dt)
        return
      }
      case 'walk': return this.walk(e, dt)
      case 'shock': {
        const p = S.players.get(e.from)
        if (p) this.faceTo(e, p.x, p.z, dt)
        this.stand(e, dt)
        if (T < e.until) return
        if (e.plan === 'fight' && p) (e.st = 'chase'), this.anger(e, p), S.say(e, 'angry', 0.5)
        else this.runAway(e, p)
        return
      }
      case 'flee': {
        const near = this.nearest(e, 3.2)
        if (this.walkTo(e, e.goal.x, e.goal.z, ENEMY.flee, dt) || T > e.until) {
          e.st = 'dummy'
          e.act = 'hide'
          e.until = T + 7 + S.r() * 8
          S.all('eact', { e: e.id, act: 'hide' })
        } else if (near && S.r() < 0.01) S.say(e, 'scared', 1)
        return
      }
      case 'dummy': // cowering
        this.stand(e, dt)
        if (T > e.until) {
          e.st = 'walk'
          e.beg = false
        } else if (this.nearest(e, 2.4) && S.r() < 0.02) S.say(e, 'scared', 1)
        return
      case 'stagger':
        this.stand(e, dt)
        if (T > e.until) e.st = e.boss || e.anger ? 'chase' : 'walk'
        return
      case 'down':
        if (T > e.until) (e.st = 'getup'), (e.until = T + ENEMY.getup)
        return
      case 'getup':
        if (T > e.until) (e.st = e.boss ? 'chase' : 'dazed'), (e.until = T + ENEMY.dazed * (0.6 + e.mood * 0.6))
        return
      case 'dazed':
        this.stand(e, dt)
        if (T < e.until) return
        if (e.beg) return this.runAway(e, S.players.get(e.last))
        e.st = 'chase'
        if (!this.target(e)) this.calmDown(e)
        else S.say(e, 'angry', 0.25)
        return
      case 'stun': return this.stunned(e, dt)
      case 'held': return
      case 'trap': return S.traps.holdTick(e, dt)
      case 'bang': return S.traps.bang(e, dt)
      case 'errand': return S.traps.errandTick(e, dt)
      case 'dodge':
        this.stand(e, dt)
        if (T > e.until) e.st = e.anger ? 'chase' : 'walk'
        return
      case 'wind': return this.wind(e, dt)
      case 'dash': return this.dash(e, dt)
      case 'rest':
        this.stand(e, dt)
        if (this.target(e)) this.faceTo(e, this.target(e).x, this.target(e).z, dt, 3)
        if (T > e.until) e.st = 'chase'
        return
      case 'seek': return this.seek(e, dt)
      default: return e.boss ? this.bossChase(e, dt) : this.chase(e, dt)
    }
  }

  // --- Calm life -----------------------------------------------------------------------------------------------------------
  calm(e, dt) {
    const S = this.S
    const s = e.station
    e.vx = e.vz = 0
    if (e.boss) return void (e.st = 'chase')
    if (S.t < e.think) return
    e.think = S.t + 0.7 + S.r() * 1.2
    const p = this.nearest(e, 11)
    if (p && !e.seat && e.act !== 'cook' && !s?.route && Math.hypot(p.x - e.x, p.z - e.z) < 2.6) {
      e.a = Math.atan2(p.x - e.x, p.z - e.z)
      S.say(e, 'looked', 0.25)
    } else if (s) e.a = s.a
    if (p) {
      if (e.act === 'stuck') S.say(e, 'toilets', 0.3)
      else if (s?.route) S.say(e, 'serve', 0.1)
      else S.say(e, S.r() < 0.45 ? 'chat' : CHAT[S.L.roomAt(e.x, e.z)] ?? 'chat', 0.09)
    }
    if (s?.route && S.r() < 0.35) {
      e.leg = ((e.leg ?? 0) + 1) % s.route.length
      e.st = 'walk'
    }
  }
  walk(e, dt) {
    const S = this.S
    let s = e.station
    if (!s || (s.by && s.by !== e.id)) {
      const free = S.stations.filter((q) => !q.by)
      if (!free.length) return this.stand(e, dt)
      s = e.station = free[Math.floor(S.r() * free.length)]
      s.by = e.id
    }
    const [x, z] = s.route ? s.route[(e.leg ?? 0) % s.route.length] : [s.x, s.z]
    if (!this.walkTo(e, x, z, ENEMY.walk, dt)) return
    e.st = 'calm'
    e.vx = e.vz = 0
    if (!s.route) (e.x = s.x), (e.z = s.z), (e.a = s.a), (e.y = s.y), (e.seat = s.seat ?? 0)
    e.act = s.act
    e.left = false
    S.all('eact', { e: e.id, act: e.act, seat: e.seat })
    if (s.hold && !e.hold) S.giveObj(e, s.hold)
  }
  wander(e, dt) {
    if (!e.goal || this.walkTo(e, e.goal.x, e.goal.z, 2.2, dt)) {
      const c = this.S.nav.nearest(e.x + (this.S.r() - 0.5) * 6, e.z + (this.S.r() - 0.5) * 6)
      if (c >= 0) e.goal = { x: this.S.nav.cx(c % this.S.nav.w), z: this.S.nav.cz((c / this.S.nav.w) | 0) }
    }
  }
  runAway(e, p) {
    const S = this.S
    this.free(e)
    this.rise(e)
    let best = null
    let score = -1e9
    for (let i = 0; i < 7; i++) {
      const s = S.stations[Math.floor(S.r() * S.stations.length)]
      const away = p ? Math.hypot(s.x - p.x, s.z - p.z) : 5
      const far = Math.hypot(s.x - e.x, s.z - e.z)
      const v = Math.min(away, 14) - far * 0.45
      if (v > score) (score = v), (best = s)
    }
    const c = S.nav.nearest(best.x, best.z, 8)
    e.goal = { x: S.nav.cx(c % S.nav.w), z: S.nav.cz((c / S.nav.w) | 0) }
    e.st = 'flee'
    e.until = S.t + 8
    e.anger = 0
    e.tgt = ''
    S.say(e, 'scared', 0.5)
  }
  stunned(e, dt) {
    const S = this.S
    const T = S.t
    if (T > e.until) {
      e.st = e.anger ? 'chase' : 'walk'
      this.rise(e)
      return
    }
    if (e.frozen > T || e.shock > T) return void (e.vx = e.vz = 0)
    if (e.burn > T || e.scald > T || e.blind > T) {
      if (T > (e.stumT ?? 0)) (e.stumT = T + 0.4 + S.r() * 0.6), (e.stumA = S.r() * TAU)
      this.rise(e)
      this.move(e, Math.sin(e.stumA), Math.cos(e.stumA), e.burn > T || e.scald > T ? 4 : 1.1, dt)
      // Blind punches hit whoever stands there.
      if (e.blind > T && S.r() < 0.015) for (const q of S.enemies.values()) if (q !== e && !q.boss && q.st !== 'ko' && q.st !== 'down' && Math.hypot(q.x - e.x, q.z - e.z) < 1.1) return void S.strike(S.players.get(e.last) ?? null, q, { k: 'x', part: 'head', dmg: 8, force: 2, dx: q.x - e.x, dz: q.z - e.z, chain: true })
    } else this.stand(e, dt)
  }

  // --- Fighting -----------------------------------------------------------------------------------------------------------------
  chase(e, dt) {
    const S = this.S
    const p = this.target(e)
    e.guard = !!p && (e.guardT ?? 0) > S.t && Math.hypot(p.x - e.x, p.z - e.z) < 4
    if (e.guard) {
      e.st = 'circle'
      this.faceTo(e, p.x, p.z, dt)
      return this.stand(e, dt)
    }
    if (!p || S.t > e.calmT) {
      if (S.r() < 0.5) S.say(e, 'winning', 0.2)
      return this.calmDown(e)
    }
    this.rise(e)
    const dx = p.x - e.x
    const dz = p.z - e.z
    const d = Math.hypot(dx, dz)
    if (d < 9) e.calmT = Math.max(e.calmT, S.t + 8)
    // An attack place opens for those who are close.
    if (!e.token && d < 6 && p.att.size < this.tokens(p) && S.t > e.rest && S.vulnerable(p)) (e.token = true), p.att.add(e.id)
    if (e.token && (d > 9 || !S.vulnerable(p))) (e.token = false), p.att.delete(e.id)
    const sight = d < 14 && S.nav.ray(e.x, e.z, p.x, p.z, 0.4) >= 0.98
    if (S.t > e.think && !e.hold && !(e.inj & INJ.noArmR && e.inj & INJ.noArmL) && d > 1.8) {
      e.think = S.t + 2.5 + S.r() * 3
      if (S.r() < (e.token ? 0.18 : 0.4) && this.findWeapon(e)) return
    }
    if (e.token) {
      e.st = 'chase'
      const mv = this.choose(e, d, sight, p)
      if (mv) return this.begin(e, p, mv)
      if (sight && d < 1.5) return this.faceTo(e, p.x, p.z, dt), this.stand(e, dt)
      if (sight) return void this.move(e, dx / d, dz / d, ENEMY.speed * (d > 4 ? 1.15 : 0.9), dt)
      if (S.nav.dir(this.chaseField(p), e.x, e.z, this.out) >= 65535 && S.traps.stuck(e)) return
      return void this.move(e, this.out.x, this.out.z, ENEMY.speed * 1.1, dt)
    }
    // Waiting for a turn: circle, taunt.
    if (d > 4.4 || !sight) {
      e.st = 'chase'
      if (S.nav.dir(this.chaseField(p), e.x, e.z, this.out) >= 65535 && S.traps.stuck(e)) return
      return void this.move(e, this.out.x, this.out.z, ENEMY.speed, dt)
    }
    e.st = 'circle'
    const side = e.seed & 1 ? 1 : -1
    const inOut = d < 2.7 ? -0.8 : d > 3.6 ? 0.6 : 0
    this.move(e, (dx / d) * inOut + (-dz / d) * side * 0.75, (dz / d) * inOut + (dx / d) * side * 0.75, 1.7, dt, false)
    this.faceTo(e, p.x, p.z, dt)
    S.say(e, 'taunt', 0.004)
    if (e.hold && OBJ[S.objs.get(e.hold)?.t]?.cls !== 'huge' && sight && S.r() < 0.006 && S.vulnerable(p) && d > 2.5) this.begin(e, p, 'throw')
  }
  findWeapon(e) {
    const S = this.S
    let best = null
    let bd = 4.5
    for (const o of S.objs.values()) {
      if ((o.st !== 'placed' && o.st !== 'loose') || o.claim > S.t) continue
      const c = OBJ[o.t].cls
      if (c === 'huge' || OBJ[o.t].piece) continue
      const d = Math.hypot(o.x - e.x, o.z - e.z)
      if (d < bd && S.nav.ray(e.x, e.z, o.x, o.z) > 0.5) (bd = d), (best = o)
    }
    if (!best) {
      // Everybody knows where the own things are kept.
      const list = NEAR_WEAPONS[e.role]
      if (!list || S.r() > 0.25) return false
      S.giveObj(e, list[Math.floor(S.r() * list.length)])
      return false
    }
    best.claim = S.t + 4
    e.st = 'seek'
    e.want = best.id
    e.until = S.t + 4
    e.token = false
    S.players.get(e.tgt)?.att.delete(e.id)
    return true
  }
  seek(e, dt) {
    const S = this.S
    const o = S.objs.get(e.want)
    if (!o || (o.st !== 'placed' && o.st !== 'loose') || S.t > e.until) return void (e.st = 'chase')
    const d = Math.hypot(o.x - e.x, o.z - e.z)
    if (d > 1.15) {
      if (this.walkTo(e, o.x, o.z, ENEMY.speed, dt) && d > 1.9) e.st = 'chase'
      return
    }
    o.st = 'held'
    o.by = 'e' + e.id
    e.hold = o.id
    e.st = 'chase'
    S.all('ehold', { e: e.id, o: o.id, t: OBJ[o.t].i })
  }
  choose(e, d, sight, p) {
    if (!sight) return ''
    const S = this.S
    const arms = 2 - (e.inj & INJ.noArmL ? 1 : 0) - (e.inj & INJ.noArmR ? 1 : 0)
    const hold = e.hold ? OBJ[S.objs.get(e.hold)?.t] : null
    if (hold) {
      if (d < ATTACKS.swing.range - 0.3) return 'swing'
      if (d > 3.5 && d < ATTACKS.throw.range && S.r() < 0.05) return 'throw'
      return ''
    }
    if (d > 2.6 && d < ATTACKS.tackle.range && S.r() < 0.03 && left(p.prof) < 90) return 'tackle'
    if (d > 1.65) return ''
    if (!arms) return S.r() < 0.5 ? 'headbutt' : 'kick'
    const r = S.r()
    return r < 0.45 ? 'punch' : r < 0.7 ? 'hook' : r < 0.88 ? 'kick' : 'headbutt'
  }
  begin(e, p, id) {
    const S = this.S
    const mv = ATTACKS[id]
    const night = lv(p.prof.run.night).wind
    // New players get longer warnings.
    const wind = mv.wind * night * (left(p.prof) > 90 ? 1.25 : 1)
    e.st = 'wind'
    e.mv = id
    e.until = S.t + wind
    e.atkN++
    S.all('atk', { e: e.id, mv: id, p: p.id, w: Math.round(wind * 100) / 100, o: e.hold })
  }
  wind(e, dt) {
    const S = this.S
    const p = this.target(e)
    if (!p) return this.calmDown(e)
    const mv = e.bossMv ?? ATTACKS[e.mv]
    const leftT = e.until - S.t
    if (leftT > 0.16) this.faceTo(e, p.x, p.z, dt, e.boss ? 5 : 6)
    if (!e.bossMv && mv.range < 3 && leftT > 0.2 && Math.hypot(p.x - e.x, p.z - e.z) > mv.range - 0.5) this.move(e, Math.sin(e.a), Math.cos(e.a), 1.6, dt, false)
    else this.stand(e, dt)
    if (S.t < e.until) return
    if (e.bossMv) return this.bossFire(e, p)
    if (e.mv === 'tackle') {
      e.st = 'dash'
      e.dash = { x: Math.sin(e.a), z: Math.cos(e.a), v: mv.dash, until: S.t + 0.42, dmg: mv.dmg, rest: mv.rest, hit: false, push: 6 }
      return
    }
    e.st = 'rest'
    e.until = S.t + mv.rest * (0.7 + S.r() * 0.6)
    e.rest = S.t + mv.rest * 1.4
    const n = e.atkN
    if (e.mv === 'throw') {
      const o = S.objs.get(e.hold)
      if (o) S.shoot(e, p, o.t, o, { dmg: mv.dmg })
    } else {
      S.later(p.rtt, () => {
        if (e.atkN !== n || e.st === 'ko' || e.st === 'down' || e.st === 'stagger') return
        const d = Math.hypot(p.x - e.x, p.z - e.z)
        if (d > mv.range + 0.3) return void S.all('eswing', { e: e.id, r: 'miss' })
        const res = S.judge(p, e, mv.dmg, { x: e.x, z: e.z, push: e.mv === 'kick' || e.mv === 'swing' ? 3 : 1.2 })
        S.all('eswing', { e: e.id, r: res })
        if (res === 'perfect') this.interrupt(e, 1.5)
        else if (res === 'hit' && e.hold && S.r() < 0.3) {
          const o = S.objs.get(e.hold)
          e.hold = 0
          if (o) S.all('ehold', { e: e.id, o: 0 }), S.breakObj(o, null, p.x, 1.2, p.z)
        }
      })
    }
    // Let somebody else have a go.
    if (S.r() < 0.55) (e.token = false), p.att.delete(e.id)
  }
  dash(e, dt) {
    const S = this.S
    const D = e.dash
    const nx = e.x + D.x * D.v * dt
    const nz = e.z + D.z * D.v * dt
    e.vx = D.x * D.v
    e.vz = D.z * D.v
    if (!S.nav.free(nx, nz)) {
      e.vx = e.vz = 0
      if (D.crash) return this.crash(e)
      D.until = 0
    } else (e.x = nx), (e.z = nz), (e.y = S.L.floorY(nx, nz))
    if (!D.hit) {
      for (const p of S.players.values()) {
        if (!S.vulnerable(p) || Math.hypot(p.x - e.x, p.z - e.z) > 1.15 || p.y > 1) continue
        D.hit = true
        const res = S.judge(p, e, D.dmg, { x: e.x, z: e.z, push: D.push, heavy: D.heavy })
        S.all('eswing', { e: e.id, r: res })
        if (res === 'perfect') return this.interrupt(e, 1.8)
        break
      }
    }
    if (S.t < D.until) return
    e.st = 'rest'
    e.until = S.t + D.rest
    e.rest = e.until
    e.vx = e.vz = 0
  }
  crash(e) {
    const S = this.S
    e.st = 'stun'
    e.dizzy = S.t + 2.8
    e.until = S.t + 2.8
    S.all('crash', { e: e.id, x: e.x, z: e.z })
    S.say(e, 'hurt', 1)
    if (e.hold && e.boss === 'driver') {
      for (const o of S.objs.values()) if (o.t === 'shelf' && o.st === 'fixed' && Math.hypot(o.x - e.x, o.z - e.z) < 2.4) S.comeLoose(o, S.players.get(e.tgt), o.x - e.x, 0)
    }
    S.strike(S.players.get(e.tgt) ?? null, e, { k: 'x', part: 'head', dmg: e.hpMax * 0.045, force: 0, dx: 0.01, dz: 0.01, chain: true })
  }

  // --- Bosses ------------------------------------------------------------------------------------------------------------------------
  spawnBoss(i) {
    const S = this.S
    const b = BOSSES[i]
    let e = null
    if (b.id === 'manager') for (const q of S.enemies.values()) if (q.boss === 'manager' && q.immune) e = q
    if (!e) e = S.makeEnemy({ role: b.role, x: b.x, z: b.z })
    // A room full of players makes a boss tougher, but never a wall.
    const near = [...S.players.values()].filter((p) => p.prof.run.boss === i && left(p.prof) <= b.at).length
    const night = Math.max(...[...S.players.values()].map((p) => lv(p.prof.run.night).hp))
    Object.assign(e, { boss: b.id, bossN: i, name: b.name, hpMax: b.hp * night * (1 + 0.35 * Math.max(0, near - 1)), segs: b.segs, st: 'chase', immune: false, fresh: false, scale: b.scale ?? 1.12, act: '', seat: 0, mv: '', next: S.t + 1.8, phase: 0, anger: 1, calmT: 1e9, x: b.x, z: b.z, inj: 0, teeth: 255, hits: 0 })
    e.hp = e.hpMax
    e.by.clear()
    S.unstick(e)
    e.y = S.L.floorY(e.x, e.z)
    S.bosses.push(e)
    S.all('spawn', S.eInfo(e))
    if (b.hold) S.giveObj(e, b.hold)
    S.all('boss', { e: e.id, id: b.id, name: b.name, x: b.x, z: b.z })
    S.say(e, '', 1, b.id)
    return e
  }
  bossDone(e) {
    const S = this.S
    for (const q of [...S.enemies.values()]) if (q.owner === e.id && q.st !== 'ko') q.decoy ? this.popDecoy(q, null) : (q.st = 'walk')
    if (e.boss === 'manager') S.later(20, () => this.manager())
  }
  bossTarget(e) {
    const b = BOSSES[e.bossN]
    let p = this.target(e)
    if (p && p.prof.run.boss === e.bossN && Math.hypot(p.x - e.x, p.z - e.z) < 24) return p
    // Those who need this boss come first.
    let best = null
    let bd = 1e9
    for (const q of this.S.players.values()) {
      if (!this.S.playable(q)) continue
      const mine = q.prof.run.boss === e.bossN && left(q.prof) <= b.at
      const d = Math.hypot(q.x - e.x, q.z - e.z) + (mine ? 0 : 30)
      if (d < bd && (mine || e.by.has(q.id))) (bd = d), (best = q)
    }
    e.tgt = best?.id ?? ''
    return best
  }
  bossChase(e, dt) {
    const S = this.S
    const b = BOSSES[e.bossN]
    const p = this.bossTarget(e)
    const home = { x: b.x, z: b.z }
    e.phase = e.segs - Math.max(1, Math.ceil(e.hp / (e.hpMax / e.segs)))
    if (!p) {
      if (S.t > e.next) (e.next = S.t + 6), S.say(e, '', 0.6, b.id)
      this.walkTo(e, home.x, home.z, ENEMY.walk, dt)
      return
    }
    const d = Math.hypot(p.x - e.x, p.z - e.z)
    // Bosses wait in their own area until the player comes.
    if (!e.met) {
      if (d < 9.5 && (S.L.roomAt(p.x, p.z) === b.room || d < 6)) (e.met = true), (e.next = S.t + 1.4), S.say(e, '', 1, b.id), S.all('bossmet', { e: e.id })
      else {
        if (S.t > (e.pace ?? 0)) (e.pace = S.t + 3), (e.goal = { x: home.x + (S.r() - 0.5) * 3, z: home.z + (S.r() - 0.5) * 3 })
        this.walkTo(e, e.goal.x, e.goal.z, ENEMY.walk, dt)
        return
      }
    }
    const sight = S.nav.ray(e.x, e.z, p.x, p.z, 0.4) >= 0.98
    e.guard = !!b.guard && sight && d < 5
    if (S.t > e.next && S.vulnerable(p)) {
      const list = b.moves.filter((m) => d <= MOVE[m].range && d >= (MOVE[m].min ?? 0) && (sight || MOVE[m].blind) && (MOVE[m].phase ?? 0) <= e.phase && m !== e.lastMv && (!MOVE[m].when || MOVE[m].when(S, e, p)))
      if (list.length) {
        const id = list[Math.floor(S.r() * list.length)]
        const mv = MOVE[id]
        const rage = 1 - 0.1 * e.phase
        const w = mv.wind * rage * lv(p.prof.run.night).wind
        e.guard = false
        e.lastMv = list.length > 1 || b.moves.length > 2 ? id : ''
        e.st = 'wind'
        e.mv = id
        e.bossMv = mv
        e.until = S.t + w
        e.atkN++
        S.all('atk', { e: e.id, mv: id, p: p.id, w: Math.round(w * 100) / 100, o: e.hold, boss: 1 })
        S.say(e, '', 0.28, b.id)
        return
      }
    }
    const speed = b.speed * (1 + 0.08 * e.phase)
    if (sight && d < (b.keep ?? 1.6)) {
      this.faceTo(e, p.x, p.z, dt, 4)
      if (b.keep && d < b.keep - 1) this.move(e, (e.x - p.x) / d, (e.z - p.z) / d, speed * 0.8, dt, false)
      else this.stand(e, dt)
      return
    }
    if (sight) this.move(e, (p.x - e.x) / d, (p.z - e.z) / d, speed, dt)
    else if (S.nav.dir(this.chaseField(p), e.x, e.z, this.out) < 65535 || !S.traps.stuck(e)) this.move(e, this.out.x, this.out.z, speed, dt)
  }
  bossFire(e, p) {
    const S = this.S
    const mv = e.bossMv
    const b = BOSSES[e.bossN]
    e.bossMv = null
    e.st = 'rest'
    e.until = S.t + mv.rest
    e.next = S.t + mv.rest + (b.pause ?? 0.9) * (1 - 0.15 * e.phase)
    mv.fire(S, e, p, this)
  }
  popDecoy(e, p) {
    const S = this.S
    if (e.st === 'ko') return
    S.enemies.delete(e.id)
    S.all('pop', { e: e.id, x: e.x, z: e.z })
    const boss = S.enemies.get(e.owner)
    if (p && boss) S.say(boss, '', 0.4, boss.boss)
  }

  // --- The Manager before his turn: at the desk, or in the panic room ---------------------------------------------------------------------
  manager() {
    const S = this.S
    for (const e of S.enemies.values()) if (e.boss === 'manager' && e.st !== 'ko') return
    const e = S.makeEnemy({ role: 'manager', boss: 'manager', bossN: 9, name: 'The Manager', x: 20.4, z: -15.2, a: 0, act: 'desk', seat: 0.5, immune: true, scale: 1.12 })
    e.hp = e.hpMax = 100
    e.fresh = false
    S.all('spawn', S.eInfo(e))
  }
  immune(e, p) {
    const S = this.S
    if (e.panic) return S.say(e, 'panic', 1)
    e.panic = true
    e.seat = 0
    e.st = 'flee'
    S.unstick(e)
    S.say(e, 'panic', 1)
    S.all('dodge', { e: e.id })
    void p
  }
  managerIdle(e, dt) {
    const S = this.S
    if (!e.panic) {
      if (S.t > e.think) {
        e.think = S.t + 5
        const p = this.nearest(e, 7)
        if (p) S.say(e, 'office', 0.5)
      }
      return
    }
    if (e.st === 'dummy') return
    // Runs to the panic room door and shuts it behind him.
    if (this.walkTo(e, 22.6, -16.6, 6.5, dt)) (e.x = 24.6), (e.z = -17), (e.a = -Math.PI / 2), (e.st = 'dummy'), (e.act = 'panic'), S.all('eact', { e: e.id, act: 'panic' })
  }

  // --- Small events between bosses ----------------------------------------------------------------------------------------------------------------
  events(dt) {
    const S = this.S
    if (S.free) return
    if (S.event) {
      if (S.t > S.event.until) S.all('event', { id: S.event.id, on: 0 }), (S.event = null), (S.eventT = 120 + S.r() * 60)
      else this.eventTick(dt)
      return
    }
    if (!S.players.size || S.bosses.some((b) => b.met)) return
    if ((S.eventT -= dt) > 0) return
    const list = EVENTS.filter((v) => v.id !== S.lastEvent)
    const v = list[Math.floor(S.r() * list.length)]
    this.startEvent(v)
  }
  startEvent(v) {
    const S = this.S
    S.lastEvent = v.id
    S.event = { ...v, until: S.t + v.time, k: 0 }
    S.all('event', { id: v.id, on: 1, name: v.name, t: v.time })
    if (v.id === 'fire') for (const x of [-8, -5, -2]) S.zone('fire', x, -16.6, 1.1, v.time, null)
    if (v.id === 'inspector') {
      const e = S.makeEnemy({ role: 'inspector', x: -3, z: 14, act: 'work', name: 'Inspector', add: true })
      e.st = 'walk'
      S.all('spawn', S.eInfo(e))
      S.event.e = e.id
    }
    if (v.id === 'rush') S.spawnT = 0
    S.traps.event(v.id, v.time)
  }
  eventTick(dt) {
    const S = this.S
    const v = S.event
    v.k += dt
    if (v.id === 'foodfight' && v.k > 0.8) {
      v.k = 0
      const ps = [...S.players.values()].filter((p) => S.vulnerable(p) && ['dining', 'party', 'kitchen', 'stage'].includes(p.room))
      const es = [...S.enemies.values()].filter((e) => !e.boss && !e.hold && ['calm', 'shock', 'circle', 'dummy', 'chase'].includes(e.st))
      if (!ps.length || !es.length) return
      const p = ps[Math.floor(S.r() * ps.length)]
      const near = es.filter((e) => Math.hypot(e.x - p.x, e.z - p.z) < 11)
      const e = near[Math.floor(S.r() * near.length)]
      if (e) S.shoot(e, p, S.r() < 0.6 ? 'cakeslice' : 'burgerprop', null, { dmg: 5, v: 9, off: (S.r() - 0.5) * 1.4, fx: 'cake' })
    } else if (v.id === 'birthday' && v.k > 1.4) {
      v.k = 0
      for (const e of S.enemies.values()) if (e.st === 'calm' && !e.seat && S.r() < 0.4) (e.act = 'dance'), S.all('eact', { e: e.id, act: 'dance' })
    }
    void TICK
  }
}
