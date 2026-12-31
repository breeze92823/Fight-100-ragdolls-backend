// The ten bosses as data, and their special moves. Each move: warning time, range, what happens.
import { OBJ } from './objects.js'

const near = (p, e) => Math.hypot(p.x - e.x, p.z - e.z)
const melee = (range, dmg, push, heavy) => (S, e, p, B) => {
  const n = e.atkN
  S.later(p.rtt, () => {
    if (e.atkN !== n || e.st === 'ko' || e.st === 'down' || e.st === 'stagger') return
    let hit = 'miss'
    for (const q of S.players.values()) {
      if (near(q, e) > range || (q === p ? false : Math.cos(Math.atan2(q.x - e.x, q.z - e.z) - e.a) < 0.4)) continue
      hit = S.judge(q, e, dmg, { x: e.x, z: e.z, push, heavy })
    }
    S.all('eswing', { e: e.id, r: hit })
    if (hit === 'perfect') B.interrupt(e, 1.8)
  })
}
const dash = (v, time, dmg, rest, x = {}) => (S, e, p) => {
  const d = near(p, e) || 1
  e.a = Math.atan2(p.x - e.x, p.z - e.z)
  e.st = 'dash'
  e.dash = { x: (p.x - e.x) / d, z: (p.z - e.z) / d, v, until: S.t + time, dmg, rest, hit: false, push: 9, heavy: true, ...x }
}
// A ring runs along the floor: jump over it.
const ring = (r, dmg, k = 'ring') => (S, e) => {
  S.all('wave', { e: e.id, x: e.x, z: e.z, r, k })
  const v = 9
  const hit = new Set()
  const t0 = S.t
  const step = () => {
    const R = (S.t - t0) * v
    for (const p of S.players.values()) {
      if (hit.has(p.id)) continue
      const d = near(p, { x: e.x, z: e.z })
      if (d > R + 0.4 || d > r) continue
      hit.add(p.id)
      if (!(p.fl & 2) && p.y - S.L.floorY(p.x, p.z) < 0.35) S.judge(p, e, dmg, { x: e.x, z: e.z, push: 5, k: 'wave' })
    }
    if (R < r) S.later(0.06, step)
  }
  step()
}
const volley = (t, n, gap, opts) => (S, e, p) => {
  for (let i = 0; i < n; i++) S.later(i * gap, () => e.st !== 'ko' && e.st !== 'down' && S.players.has(p.id) && S.shoot(e, p, Array.isArray(t) ? t[i % t.length] : t, null, { off: i % 2 ? 0.25 : 0, ...opts }))
}
const speakers = (S) => [...S.objs.values()].filter((o) => o.t === 'speaker' && (o.st === 'placed' || o.st === 'loose') && S.L.roomAt(o.x, o.z) === 'stage').length

export const MOVE = {
  swipe: { wind: 0.75, rest: 0.8, range: 2.5, fire: melee(2.7, 18, 4) },
  slam: { wind: 1.05, rest: 1.2, range: 3, fire: (S, e, p, B) => (melee(2.6, 26, 6, true)(S, e, p, B), S.all('boom', { x: e.x + Math.sin(e.a) * 1.6, z: e.z + Math.cos(e.a) * 1.6, k: 'dust' })) },
  charge: { wind: 1.1, rest: 1.1, range: 14, min: 2.5, fire: dash(12.5, 1.5, 26, 1.1, { crash: true }) },
  trays: { wind: 0.8, rest: 1.5, range: 15, min: 2, fire: volley('tray', 3, 0.42, { dmg: 13, v: 10.5, back: 58 }) },
  trayspin: { wind: 0.9, rest: 1.1, range: 3, fire: melee(3, 20, 6) },
  flambe: {
    wind: 1.15, rest: 1.3, range: 5.5, fire: (S, e) => {
      for (let i = 1; i <= 3; i++) S.later(i * 0.12, () => S.zone('fire', e.x + Math.sin(e.a) * i * 1.35, e.z + Math.cos(e.a) * i * 1.35, 0.95, 2.6, null))
      for (const p of S.players.values()) if (near(p, e) < 4.6 && Math.cos(Math.atan2(p.x - e.x, p.z - e.z) - e.a) > 0.72) S.judge(p, e, 20, { x: e.x, z: e.z, heavy: true, k: 'fire', push: 2 })
      S.all('flame', { e: e.id })
    },
  },
  panclap: { wind: 0.85, rest: 1.5, range: 2.3, fire: melee(2.5, 22, 5) },
  hamspin: { wind: 1.0, rest: 1.5, range: 3.6, fire: melee(3.6, 27, 8, true) },
  slide: { wind: 0.9, rest: 1.2, range: 12, min: 2.5, fire: dash(10.5, 1.0, 20, 1.3, { crash: true, heavy: false }) },
  icicles: { wind: 1.0, rest: 1.4, range: 12, blind: true, fire: (S, e, p) => {
    for (let i = 0; i < 4; i++) S.later(0.2 + i * 0.35, () => {
      const x = p.x
      const z = p.z
      S.all('drop', { x, z, k: 'icicle', t: 0.8 })
      S.later(0.8 + p.rtt, () => near(p, { x, z }) < 0.9 && S.judge(p, e, 14, { x: p.x, z: p.z, heavy: true, k: 'ice' }))
    })
  } },
  plunge: { wind: 0.75, rest: 0.9, range: 2.4, fire: (S, e, p, B) => (melee(2.5, 16, 2)(S, e, p, B), S.later(p.rtt + 0.02, () => near(p, e) < 2.5 && !p.block && S.vulnerable(p) && S.to(p, 'goop', { k: 'plunger', t: 1.6 }))) },
  burst: { wind: 1.1, rest: 1.3, range: 14, blind: true, fire: (S, e, p) => (S.zone('water', p.x, p.z, 2.8, 20, null), S.all('drop', { x: p.x, z: p.z, k: 'water', t: 0.1 }), S.judge(p, e, 9, { x: e.x, z: e.z, k: 'water', push: 6 })) },
  parcels: { wind: 0.8, rest: 1.4, range: 14, min: 3, fire: volley(['box', 'can', 'box'], 3, 0.4, { dmg: 13, v: 10, back: 45 }) },
  ram: { wind: 1.15, rest: 1.2, range: 14, min: 2.4, fire: dash(11.5, 1.4, 27, 1.2, { crash: true }) },
  decoys: { wind: 0.9, rest: 0.8, range: 16, blind: true, when: (S, e) => ![...S.enemies.values()].some((q) => q.owner === e.id && q.decoy), fire: (S, e, p) => {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * 6.28 + S.r()
      const d = S.makeEnemy({ role: 'clown', x: p.x + Math.sin(a) * 3.4, z: p.z + Math.cos(a) * 3.4, name: '', decoy: true, owner: e.id, scale: e.scale, seed: e.seed })
      d.st = 'walk'
      d.until = S.t + 11
      S.unstick(d)
      S.all('spawn', S.eInfo(d))
    }
    const a = S.r() * 6.28
    e.x = p.x + Math.sin(a) * 4
    e.z = p.z + Math.cos(a) * 4
    S.unstick(e)
    S.all('puff', { e: e.id, x: e.x, z: e.z })
  } },
  bombs: { wind: 0.85, rest: 1.3, range: 14, min: 2, fire: volley('present', 3, 0.5, { dmg: 17, v: 8, blast: true, back: 50 }) },
  cakes: { wind: 0.7, rest: 1.1, range: 12, min: 1.5, fire: volley('cake', 2, 0.5, { dmg: 10, v: 10, fx: 'cake', back: 40 }) },
  soundwave: { wind: 1.0, rest: 1.0, range: 16, blind: true, when: (S) => speakers(S) > 0, fire: (S, e) => { for (let i = 0; i < 1 + e.phase; i++) S.later(i * 0.94, () => e.st !== 'ko' && speakers(S) && ring(9, 11 + speakers(S) * 3, 'sound')(S, e)) } },
  guitarslam: { wind: 0.9, rest: 1.0, range: 2.8, fire: melee(2.9, 24, 6) },
  hop: { wind: 1.0, rest: 1.2, range: 9, min: 2, fire: (S, e, p) => {
    const x = p.x
    const z = p.z
    S.all('leap', { e: e.id, x, z, t: 0.55 })
    S.later(0.55, () => (e.st === 'ko' || ((e.x = x), (e.z = z), S.unstick(e), (e.y = S.L.floorY(e.x, e.z)), ring(4, 20)(S, e))))
  } },
  grab: { wind: 0.95, rest: 1.3, range: 2.2, fire: (S, e, p, B) => {
    const n = e.atkN
    S.later(p.rtt, () => {
      if (e.atkN !== n || near(p, e) > 2.4) return void S.all('eswing', { e: e.id, r: 'miss' })
      const r = S.judge(p, e, 24, { x: e.x, z: e.z, push: 14, heavy: !(p.block && S.t - p.blockAt < 0.4) })
      S.all('eswing', { e: e.id, r })
      if (r === 'perfect') B.interrupt(e, 2)
    })
  } },
  guards: { wind: 1.0, rest: 1.2, range: 18, blind: true, when: (S, e) => [...S.enemies.values()].filter((q) => q.owner === e.id && q.st !== 'ko').length < 1, fire: (S, e, p) => {
    for (let i = 0; i < 2; i++) {
      const g = S.makeEnemy({ role: e.boss === 'manager' ? 'office' : 'guard', x: e.x + (i ? 1.4 : -1.4), z: e.z, name: '', add: true, owner: e.id, mood: 0.6 })
      g.st = 'chase'
      S.unstick(g)
      S.all('spawn', S.eInfo(g))
      g.anger = 1
      g.tgt = p.id
      g.calmT = S.t + 30
    }
  } },
  golf: { wind: 0.85, rest: 1.3, range: 14, min: 2.2, fire: volley(['globe', 'book', 'phone'], 3, 0.38, { dmg: 13, v: 12, back: 52 }) },
  deskflip: { wind: 1.2, rest: 1.3, range: 10, phase: 1, fire: ring(6.5, 22) },
  tantrum: { wind: 1.1, rest: 1.0, range: 14, min: 2, phase: 2, fire: volley(['typewriter', 'trophy', 'monitor', 'book', 'plant'], 5, 0.36, { dmg: 15, v: 11.5, back: 60 }) },
  overtime: { wind: 1.0, rest: 0.9, range: 14, min: 2.5, phase: 2, fire: dash(12, 1.2, 24, 1, { crash: true }) },
}

const B = (id, at, name, role, room, x, z, hp, segs, moves, x2 = {}) => ({ id, at, name, role, room, x, z, hp, segs, moves, speed: 2.9, ...x2 })
export const BOSSES = [
  B('biker', 93, 'The Biker', 'biker', 'dining', 2.2, 11.6, 950, 4, ['swipe', 'slam', 'charge', 'charge'], { scale: 1.2 }),
  B('waiter', 84, 'The Head Waiter', 'waiter', 'dining', -8.4, 7.0, 1150, 4, ['trays', 'trayspin', 'trays'], { keep: 5.5, hold: 'tray' }),
  B('chef', 75, 'The Head Chef', 'headchef', 'kitchen', -5, -15.8, 1300, 4, ['flambe', 'panclap', 'swipe'], { guard: true, hold: 'pan', scale: 1.2 }),
  B('butcher', 65, 'The Butcher', 'butcher', 'freezer', 9, -12.9, 1400, 4, ['hamspin', 'slide', 'icicles'], { hold: 'ham', scale: 1.25 }),
  B('plumber', 55, 'The Plumber', 'plumber', 'toilets', -21, 11, 1450, 4, ['burst', 'plunge', 'swipe', 'burst'], { hold: 'plunger', scale: 1.15 }),
  B('driver', 45, 'The Delivery Driver', 'driver', 'store', -20.6, -12.6, 1500, 4, ['ram', 'parcels', 'swipe'], { hold: 'handtruck', scale: 1.18 }),
  B('clown', 35, 'The Party Clown', 'clown', 'party', 15, 9.6, 1500, 4, ['decoys', 'bombs', 'cakes', 'swipe'], { keep: 3.6, scale: 1.12 }),
  B('rockstar', 25, 'The Rock Star', 'rockstar', 'stage', 23, 7, 1500, 4, ['soundwave', 'guitarslam', 'hop', 'soundwave'], { hold: 'guitar', scale: 1.15 }),
  B('security', 12, 'The Head of Security', 'security', 'dining', -3, 12.6, 1700, 4, ['grab', 'guards', 'charge', 'swipe'], { scale: 1.28 }),
  B('manager', 1, 'The Manager', 'manager', 'office', 20.4, -10.4, 2300, 4, ['golf', 'swipe', 'guards', 'deskflip', 'tantrum', 'overtime'], { hold: 'golfclub', scale: 1.15, pause: 0.7 }),
]
void OBJ
