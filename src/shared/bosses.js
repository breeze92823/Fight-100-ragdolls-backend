// The special moves of bosses, shared by all maps. Each move: warning time, range, what happens.
// The bosses themselves are in the maps.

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
const speakers = (S) => [...S.objs.values()].filter((o) => o.t === 'speaker' && (o.st === 'placed' || o.st === 'loose') && S.L.roomAt(o.x, o.z) === S.L.music).length

const helpers = (S, e) => [...S.enemies.values()].filter((q) => q.owner === e.id && q.st !== 'ko').length
function call(S, e, p, role, n) {
  for (let i = 0; i < n; i++) {
    const g = S.makeEnemy({ role, x: e.x + (i ? 1.4 : -1.4), z: e.z, name: '', add: true, owner: e.id, mood: 0.6 })
    g.st = 'chase'
    S.unstick(g)
    S.all('spawn', S.eInfo(g))
    Object.assign(g, { anger: 1, tgt: p.id, calmT: S.t + 30 })
  }
}
const puddle = (S, x, z, k, r, time, after) => S.later(after, () => S.L.roomAt(x, z) && S.zone(k, x, z, r, time, null))
const caseBy = (S, p) => [...S.objs.values()].find((o) => o.t === 'bookcase' && o.st === 'fixed' && Math.abs(o.z - p.z) < 1.6 && Math.abs(o.x - p.x) < 2.6)
// Circles on the floor where the player stands; something comes down there.
const drops = (n, dmg, k, hurt = 'ice') => (S, e, p) => {
  for (let i = 0; i < n; i++) S.later(0.2 + i * 0.35, () => {
    const { x, z } = p
    S.all('drop', { x, z, k, t: 0.8 })
    S.later(0.8 + p.rtt, () => near(p, { x, z }) < 0.9 && S.judge(p, e, dmg, { x: p.x, z: p.z, heavy: true, k: hurt }))
  })
}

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
      const g = S.makeEnemy({ role: S.M.bosses[e.bossN]?.guards ?? 'guard', x: e.x + (i ? 1.4 : -1.4), z: e.z, name: '', add: true, owner: e.id, mood: 0.6 })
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
  // --- The School
  whistle: { wind: 0.9, rest: 1.1, range: 18, blind: true, when: (S, e) => helpers(S, e) < 2, fire: (S, e, p) => (S.all('whistle', { e: e.id }), call(S, e, p, S.M.bosses[e.bossN].calls ?? 'guest', 2)) },
  gravy: { wind: 0.95, rest: 1.2, range: 12, blind: true, fire: (S, e, p) => (S.all('drop', { x: p.x, z: p.z, k: 'water', t: 0.7 }), puddle(S, p.x, p.z, 'slip', 2, 12, 0.7), S.later(0.7, () => S.judge(p, e, 10, { x: e.x, z: e.z, k: 'water', push: 2 }))) },
  flasks: { wind: 0.85, rest: 1.4, range: 15, min: 2, fire: (S, e, p, B) => {
    volley(['flaskgreen', 'flaskorange', 'flaskpurple'], 3, 0.5, { dmg: 11, v: 10, back: 55 })(S, e, p, B)
    ;['slip', 'fire', 'smoke'].forEach((k, i) => puddle(S, p.x + (S.r() - 0.5) * 2.4, p.z + (S.r() - 0.5) * 2.4, k, k === 'fire' ? 1 : 1.5, k === 'fire' ? 4 : 9, 0.9 + i * 0.5))
  } },
  books: { wind: 0.75, rest: 1.3, range: 15, min: 1.8, fire: volley('book', 4, 0.32, { dmg: 11, v: 12, back: 50 }) },
  shhh: { wind: 1.05, rest: 1.1, range: 10, blind: true, fire: (S, e, p, B) => (S.say(e, '', 1, e.boss), ring(8, 17)(S, e, p, B)) },
  // The nearest bookcase still standing goes over, towards the player.
  casepush: { wind: 1.1, rest: 1.3, range: 14, blind: true, when: (S, e, p) => !!caseBy(S, p), fire: (S, e, p) => {
    const o = caseBy(S, p)
    if (o) S.all('drop', { x: o.x + Math.sign(p.x - o.x) * 1.1, z: o.z, k: 'dust', t: 0.4 }), S.later(0.4, () => o.st === 'fixed' && S.comeLoose(o, null, Math.sign(p.x - o.x) || 1, 0))
  } },
  dodgeballs: { wind: 0.8, rest: 1.3, range: 16, min: 2.4, fire: volley('dodgeball', 5, 0.26, { dmg: 10, v: 13, back: 48 }) },
  trophies: { wind: 0.85, rest: 1.3, range: 14, min: 2.2, fire: volley(['trophy', 'globe', 'trophy'], 3, 0.38, { dmg: 14, v: 12, back: 54 }) },
  // All doors shut and stay shut for 8 seconds.
  detention: { wind: 1.1, rest: 0.9, range: 16, blind: true, phase: 1, when: (S) => S.t > (S.traps.lockT ?? 0) + 25, fire: (S, e) => {
    S.traps.lockT = S.t + 8
    S.say(e, '', 1, e.boss)
    S.all('locked', { t: 8 })
    for (const D of S.traps.doors) if (D.s === 0) S.traps.shut(D, null)
  } },
  // --- The Tower
  onemore: { wind: 1.0, rest: 1.1, range: 9, blind: true, fire: (S, e, p, B) => (S.say(e, '', 1, e.boss), ring(7.5, 16)(S, e, p, B)) },
  papers: { wind: 0.75, rest: 1.2, range: 15, min: 2, fire: volley(['book', 'laptop', 'book'], 4, 0.3, { dmg: 11, v: 12, back: 50 }) },
  keyboards: { wind: 0.8, rest: 1.3, range: 15, min: 2, fire: volley(['pckeys', 'pckeys', 'monitor'], 3, 0.4, { dmg: 13, v: 11.5, back: 52 }) },
  whip: { wind: 0.9, rest: 1.1, range: 3.8, fire: melee(4, 19, 5) },
  floorsparks: { wind: 1.0, rest: 1.4, range: 14, blind: true, fire: drops(4, 12, 'bolt', 'shock') },
  spin: { wind: 1.0, rest: 1.4, range: 3.4, fire: melee(3.5, 24, 8, true) },
  // A long line on the floor: step aside.
  laser: { wind: 1.0, rest: 1.3, range: 18, fire: (S, e, p) => {
    const a = Math.atan2(p.x - e.x, p.z - e.z)
    const [dx, dz] = [Math.sin(a), Math.cos(a)]
    const far = 16 * S.nav.ray(e.x, e.z, e.x + dx * 16, e.z + dz * 16)
    S.all('laser', { e: e.id, x: e.x, z: e.z, a, l: far, t: 0.9 })
    S.later(0.9 + p.rtt, () => {
      if (e.st === 'ko') return
      for (const q of S.players.values()) {
        const u = (q.x - e.x) * dx + (q.z - e.z) * dz
        if (u > 0 && u < far + 0.5 && Math.abs((q.x - e.x) * dz - (q.z - e.z) * dx) < 0.7) S.judge(q, e, 24, { x: e.x, z: e.z, heavy: true, k: 'shock', push: 4 })
      }
    })
  } },
  stones: { wind: 0.85, rest: 1.3, range: 14, min: 2, fire: volley('hotstone', 3, 0.42, { dmg: 14, v: 11, back: 52 }) },
  steam: { wind: 1.0, rest: 1.3, range: 5, fire: (S, e) => { S.zone('smoke', e.x, e.z, 3, 6, null); for (const p of S.players.values()) if (near(p, e) < 3.3) S.judge(p, e, 16, { x: e.x, z: e.z, k: 'fire', push: 4 }) } },
  suitcases: { wind: 0.85, rest: 1.4, range: 14, min: 2.5, fire: volley('suitcase', 3, 0.46, { dmg: 16, v: 10, back: 56 }) },
  bellring: { wind: 1.0, rest: 1.1, range: 9, blind: true, fire: ring(7, 15, 'sound') },
  rotorwind: { wind: 1.0, rest: 1.0, range: 14, blind: true, fire: (S, e) => { S.all('gust', { x: e.x, z: e.z }); for (const p of S.players.values()) if (near(p, e) < 9) S.judge(p, e, 9, { x: e.x, z: e.z, push: 13, k: 'wind' }) } },
  golds: { wind: 0.9, rest: 1.3, range: 14, min: 2.2, fire: volley('goldbar', 3, 0.4, { dmg: 16, v: 11.5, back: 60 }) },
  moneyrain: { wind: 1.1, rest: 1.2, range: 18, blind: true, phase: 1, fire: drops(6, 13, 'money') },
}
