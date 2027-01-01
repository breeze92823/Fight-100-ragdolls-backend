// The player's saved profile and everything that changes it: Cash, unlocks, challenges, the object
// book, daily rewards, the free spin, the free gift. Pure functions on a plain object. Everything is
// bought with Cash earned by playing. Nothing costs premium currency.
import { CASH, GIFT_AFTER, KNUCKLES_KOS, LEVELS, PRICES } from './balance.js'
import { CLASSES, crateOdds, KEY_CASH, KEY_PRICE, keysBetween, levelOf, openCrate, XP } from './classes.js'
import { MAPS } from './maps.js'
import { eventNow, PACKS } from './offers.js'
import { OBJ, PLACEABLE, SETS, setItems } from './objects.js'
import { hash01 } from './rng.js'
import { COMBOS, TACTICS, UPGRADES } from './trapdata.js'

export const DAY = 86_400_000
export const BOSS_COUNT = 10
export const NORMALS = 90
const HOME = 'restaurant' // the first map: old saves and records belong to it

// --- Catalogue ---------------------------------------------------------------------------------------
export const WEAPONS = {
  nunchucks: { name: 'Nunchucks', price: 0, text: 'Fast and noisy. Yours from the start.' },
  hammer: { name: 'Giant Hammer', price: 6000, gift: true, text: 'Slow, huge, shakes the floor. Free with your first gift.' },
  freezeray: { name: 'Freeze Ray', price: PRICES.freezeray, text: 'Freezes ragdolls solid. Then hit them.' },
  spikedclub: { name: 'Spiked Club', price: PRICES.spikedclub, text: 'Rubber spikes. Real launch power.' },
  flamethrower: { name: 'Flamethrower', price: PRICES.flamethrower, text: 'Sets the room running.' },
}
export const POWERUPS = {
  blackhole: { name: 'Black Hole', price: PRICES.blackhole, text: 'Pulls everybody in. Finishes up to 3 weak ragdolls.' },
  nuke: { name: 'Nuke', price: PRICES.nuke, text: 'Flattens the area. Finishes up to 5 weak ragdolls.' },
}
const C = (kind, list) => Object.fromEntries(list.map(([id, name, price, v, ev]) => [id, { id, kind, name, price, v, ev }])) // ev = only from the bundle of that event
export const COSMETICS = {
  gloves: C('gloves', [['none', 'Bare Hands', 0, '#f6eec0'], ['red', 'Boxing Red', 800, '#e0262b'], ['blue', 'Ocean Blue', 800, '#2f7bff'], ['lime', 'Slime Green', 1500, '#7ee03a'], ['pink', 'Bubblegum', 1500, '#ff7cc4'], ['black', 'Midnight', 3000, '#2a2c38'], ['gold', 'Solid Gold', 9000, '#ffc531'], ['mittens', 'Mittens', 0, '#dff1ff', 'winter']]),
  goo: C('goo', [['purple', 'Grape', 0, '#a24bf0'], ['green', 'Slime', 1000, '#5fd13a'], ['blue', 'Blueberry', 1000, '#3b8dff'], ['pink', 'Strawberry', 1000, '#ff5fa8'], ['orange', 'Marmalade', 1800, '#ff9a1f'], ['rainbow', 'Party Mix', 7000, 'rainbow'], ['frost', 'Frost', 0, '#8fdcff', 'winter']]),
  koFx: C('koFx', [['stars', 'Stars', 0, 'stars'], ['confetti', 'Confetti', 1200, 'confetti'], ['feathers', 'Feathers', 2000, 'feathers'], ['coins', 'Coin Shower', 3500, 'coins'], ['fireworks', 'Fireworks', 6000, 'fireworks'], ['snow', 'Snow', 0, 'snow', 'winter']]),
  finisher: C('finisher', [['classic', 'Big Swing', 0, 'classic'], ['uppercut', 'Rocket Uppercut', 2500, 'uppercut'], ['spin', 'Whirlwind', 4000, 'spin'], ['slam', 'Table Slam', 6500, 'slam']]),
  hat: C('hat', [['none', 'No Hat', 0, ''], ['party', 'Party Hat', 600, 'partyhat'], ['chef', 'Chef Hat', 1400, 'chefhat'], ['pot', 'Pot Helmet', 2200, 'pot'], ['crown', 'Diner Crown', 10000, 'crown'], ['santa', 'Winter Hat', 0, 'santa', 'winter']]),
}
export const DAILY = [
  { cash: 300 }, { cash: 450 }, { power: 'blackhole' }, { cash: 700 }, { spin: 1 }, { cash: 1000 }, { power: 'nuke', cash: 800 },
]
export const WEDGES = [
  { id: 'c200', w: 28, cash: 200, label: '$200' }, { id: 'c400', w: 22, cash: 400, label: '$400' }, { id: 'bh', w: 12, power: 'blackhole', label: 'Black Hole' },
  { id: 'c700', w: 14, cash: 700, label: '$700' }, { id: 'fix', w: 12, fix: 1, label: 'Weapon Fix' }, { id: 'nuke', w: 6, power: 'nuke', label: 'Nuke' },
  { id: 'c1500', w: 5, cash: 1500, label: '$1,500' }, { id: 'c5000', w: 1, cash: 5000, label: '$5,000' },
]

// --- Challenges -----------------------------------------------------------------------------------------
// ev = what counts: ko, koSet:<set>, throwKo, head, teeth, multi, block, tool:<id>, boss, cls:<class>, slam, limb
export const CHALLENGES = [
  { id: 'k10', text: 'Knock out 10 ragdolls', ev: 'ko', n: 10, cash: 60 },
  { id: 'kitchen8', text: '8 knockouts with kitchen items', ev: 'koSet:kitchen', n: 8, cash: 100 },
  { id: 'throw6', text: '6 knockouts by throwing', ev: 'throwKo', n: 6, cash: 90 },
  { id: 'head25', text: 'Land 25 head hits', ev: 'head', n: 25, cash: 80 },
  { id: 'teeth20', text: 'Knock out 20 teeth', ev: 'teeth', n: 20, cash: 90 },
  { id: 'multi6', text: 'Hit 3 or more at once, 6 times', ev: 'multi', n: 6, cash: 110 },
  { id: 'block5', text: '5 perfect blocks', ev: 'perfect', n: 5, cash: 110 },
  { id: 'dining8', text: '8 knockouts with dining items', ev: 'koSet:dining', n: 8, cash: 90 },
  { id: 'heavy8', text: '8 knockouts with heavy things', ev: 'cls:heavy', n: 8, cash: 100 },
  { id: 'fist8', text: '8 knockouts with bare hands', ev: 'fistKo', n: 8, cash: 100 },
  { id: 'party5', text: '5 knockouts with party items', ev: 'koSet:party', n: 5, cash: 100 },
  { id: 'stage5', text: '5 knockouts with instruments', ev: 'koSet:stage', n: 5, cash: 110 },
  { id: 'limb4', text: 'Pop off 4 parts', ev: 'limb', n: 4, cash: 90 },
  { id: 'slam3', text: 'Use the power slam 3 times', ev: 'slam', n: 3, cash: 80 },
  { id: 'toilet4', text: '4 knockouts with toilet items', ev: 'koSet:toilets', n: 4, cash: 110 },
  { id: 'office4', text: '4 knockouts with office items', ev: 'koSet:office', n: 4, cash: 110 },
  { id: 'freezer4', text: '4 knockouts with frozen things', ev: 'koSet:freezer', n: 4, cash: 110 },
  { id: 'store5', text: '5 knockouts with storeroom items', ev: 'koSet:store', n: 5, cash: 110 },
  { id: 'kinds8', text: 'Hit with 8 different objects', ev: 'kind', n: 8, cash: 110 },
  { id: 'huge5', text: '5 knockouts with huge things', ev: 'cls:huge', n: 5, cash: 110 },
  { id: 'slam5', text: 'Slam 5 ragdolls with doors', ev: 'trap:slam', n: 5, cash: 110 },
  { id: 'pin4', text: 'Pin 4 ragdolls under heavy things', ev: 'trap:pin', n: 4, cash: 120 },
  { id: 'freeze3', text: 'Freeze 3 at once in the freezer', ev: 'freeze3', n: 1, cash: 150 },
  { id: 'hot6', text: 'Splash 6 ragdolls with hot water or oil', ev: 'trap:hot', n: 6, cash: 120 },
  { id: 'combo5', text: 'Make 5 trap combos', ev: 'combo', n: 5, cash: 130 },
  { id: 'machine5', text: 'Hit 5 ragdolls with machines', ev: 'trap:machine', n: 5, cash: 120 },
  // New goals always go at the end. Each is passed over on maps without these things.
  { id: 'class6', text: '6 knockouts with classroom things', ev: 'koSet:class', n: 6, cash: 110 },
  { id: 'sports6', text: '6 knockouts with sports things', ev: 'koSet:sports', n: 6, cash: 110 },
  { id: 'lab4', text: '4 knockouts with lab things', ev: 'koSet:lab', n: 4, cash: 120 },
  { id: 'desk6', text: '6 knockouts with office supplies', ev: 'koSet:desk', n: 6, cash: 110 },
  { id: 'tech5', text: '5 knockouts with computer parts', ev: 'koSet:tech', n: 5, cash: 120 },
  { id: 'hotel5', text: '5 knockouts with hotel things', ev: 'koSet:hotel', n: 5, cash: 110 },
  { id: 'rich4', text: '4 knockouts with expensive things', ev: 'koSet:penthouse', n: 4, cash: 130 },
  { id: 'canteen5', text: '5 knockouts with canteen things', ev: 'koSet:canteen', n: 5, cash: 110 },
]
const DAILY_POOL = [
  { ev: 'ko', n: 60, text: 'Knock out 60 ragdolls', cash: 320 }, { ev: 'teeth', n: 80, text: 'Knock out 80 teeth', cash: 320 }, { ev: 'throwKo', n: 20, text: '20 knockouts by throwing', cash: 360 },
  { ev: 'boss', n: 3, text: 'Beat 3 bosses', cash: 420 }, { ev: 'perfect', n: 15, text: '15 perfect blocks', cash: 360 }, { ev: 'multi', n: 15, text: 'Hit 3 or more at once, 15 times', cash: 360 },
  { ev: 'kind', n: 25, text: 'Hit with 25 different objects', cash: 380 }, { ev: 'trap', n: 20, text: 'Catch 20 ragdolls in traps', cash: 380 }, { ev: 'combo', n: 8, text: 'Make 8 trap combos', cash: 380 }, { ev: 'trap:freezer', n: 8, text: 'Freeze 8 ragdolls', cash: 360 }, { ev: 'limb', n: 12, text: 'Pop off 12 parts', cash: 320 },
]
export const dailyChallenges = (day) => [0, 1, 2].map((i) => DAILY_POOL[(Math.floor(hash01(day, i, 1) * 3) + i * 3) % DAILY_POOL.length])

// --- Profile ------------------------------------------------------------------------------------------------
const num = (v, d = 0, max = 1e12) => (typeof v === 'number' && Number.isFinite(v) ? Math.max(0, Math.min(max, v)) : d)
// What one player does in one fight; night = level of difficulty (LEVELS), map = MAPS. normals, boss and
// time are the fight's own (Stage.team), copied here. A run ends with the fight and is never continued.
export function newRun(night = 0, map = 'restaurant') {
  return { normals: NORMALS, boss: 0, night, map, time: 0, kos: 0, best: 0, teeth: 0, far: 0, multi: 0, outs: 0, tools: {}, cash: 0, chal: 0, stars: 0 }
}
export const runKey = (map, level) => `${map}:${level}`
const KEYS = MAPS.flatMap((m) => LEVELS.map((_, i) => runKey(m.id, i)))
export const unlocked = (p, map, level) => level === 0 || (!!LEVELS[level] && (p.cleared[runKey(map, level - 1)] ?? 0) > 0)
export function newProfile(now = Date.now()) {
  return {
    v: 1, cash: 0, earned: 0, run: newRun(), cleared: {}, xp: 0, keys: 0, welcome: 0, classes: ['brawler'], cls: 'brawler', packs: [], own: ['nunchucks'], weapon: 'nunchucks', knuckles: false, powers: { nuke: 0, blackhole: 0 },
    cos: { gloves: ['none'], goo: ['purple'], koFx: ['stars'], finisher: ['classic'], hat: ['none'] }, eq: { gloves: 'none', goo: 'purple', koFx: 'stars', finisher: 'classic', hat: 'none' },
    book: {}, sets: [], chal: { i: 0, n: 0, kinds: [] }, day: { d: 0, n: [0, 0, 0], done: [0, 0, 0], kinds: [] }, daily: { day: 0, last: -1 }, spin: { free: 1, d: -1, extra: 0 },
    gift: { t: 0, n: 0 }, stats: { kos: 0, teeth: 0, clears: 0, bosses: 0, play: 0, outs: 0, combo: 0, far: 0, multi: 0, fastest: 0, fanKos: 0, nightClears: 0, strike: 0, week: 0 },
    video: {}, boost: 0, seen: now, tut: 0,
    recipes: {}, mast: {}, ups: [], // combos found, traps practised, trap upgrades bought
  }
}
// Whatever the database holds becomes a valid profile: unknown ids and wild numbers are dropped.
export function readProfile(raw, now = Date.now()) {
  const p = newProfile(now)
  if (!raw || typeof raw !== 'object') return p
  p.cash = Math.floor(num(raw.cash))
  p.earned = Math.floor(num(raw.earned))
  if (Array.isArray(raw.own)) for (const w of raw.own) if (WEAPONS[w] && !p.own.includes(w)) p.own.push(w)
  if (p.own.includes(raw.weapon)) p.weapon = raw.weapon
  p.knuckles = raw.knuckles === true
  for (const k in p.powers) p.powers[k] = Math.floor(num(raw.powers?.[k], 0, 99))
  for (const k in p.cos) {
    if (Array.isArray(raw.cos?.[k])) for (const id of raw.cos[k]) if (COSMETICS[k][id] && !p.cos[k].includes(id)) p.cos[k].push(id)
    if (p.cos[k].includes(raw.eq?.[k])) p.eq[k] = raw.eq[k]
  }
  if (raw.book && typeof raw.book === 'object') for (const [k, v] of Object.entries(raw.book)) if (OBJ[k]) p.book[k] = Math.floor(num(v))
  if (Array.isArray(raw.sets)) p.sets = raw.sets.filter((s) => SETS[s])
  const kinds = (l) => (Array.isArray(l) ? l.filter((k) => OBJ[k]).slice(0, 60) : [])
  if (raw.chal) p.chal = { i: Math.floor(num(raw.chal.i)), n: num(raw.chal.n), kinds: kinds(raw.chal.kinds) }
  if (raw.day && Array.isArray(raw.day.n) && Array.isArray(raw.day.done)) p.day = { d: Math.floor(num(raw.day.d)), n: [0, 1, 2].map((i) => num(raw.day.n[i])), done: [0, 1, 2].map((i) => (raw.day.done[i] ? 1 : 0)), kinds: kinds(raw.day.kinds) }
  if (raw.daily) p.daily = { day: Math.floor(num(raw.daily.day, 0, DAILY.length)), last: Number.isFinite(raw.daily.last) ? Math.floor(raw.daily.last) : -1 }
  if (raw.spin) p.spin = { free: Math.floor(num(raw.spin.free, 0, 9)), d: Number.isFinite(raw.spin.d) ? Math.floor(raw.spin.d) : -1, extra: Math.floor(num(raw.spin.extra, 0, 9)) }
  if (raw.gift) p.gift = { t: num(raw.gift.t, 0, 1e6), n: Math.floor(num(raw.gift.n)) }
  for (const k in p.stats) p.stats[k] = num(raw.stats?.[k])
  if (raw.cleared && typeof raw.cleared === 'object') {
    for (const k of KEYS) if (num(raw.cleared[k]) >= 1) p.cleared[k] = Math.floor(num(raw.cleared[k]))
  } else {
    // A save from before there were levels: Normal and Night Shift, counted together.
    const n = Math.floor(p.stats.nightClears)
    const all = Math.floor(p.stats.clears)
    if (all > 0) p.cleared[runKey('restaurant', 0)] = Math.max(1, all - n)
    if (n > 0) p.cleared[runKey('restaurant', 1)] = n
  }
  if (raw.more && typeof raw.more === 'object') {
    const times = Object.fromEntries(MAPS.filter((m) => m.id !== HOME && num(raw.more.times?.[m.id]) > 0).map((m) => [m.id, Math.floor(num(raw.more.times[m.id]))]))
    p.more = { bosses: Math.floor(num(raw.more.bosses)), times }
  }
  if (raw.video && typeof raw.video === 'object') for (const [k, v] of Object.entries(raw.video).slice(0, 20)) if (/^[a-z0-9-]{1,32}$/.test(k)) p.video[k] = Math.floor(num(v, 0, 99))
  // Levels came later: older saves get the XP their knockouts would have given.
  p.xp = Number.isFinite(raw.xp) ? Math.floor(num(raw.xp)) : Math.floor(p.stats.kos * XP.ko + p.stats.bosses * (XP.boss - XP.ko) + p.stats.clears * XP.clear)
  p.keys = Math.floor(num(raw.keys, 0, 999))
  p.welcome = raw.welcome ? 1 : 0
  if (Array.isArray(raw.classes)) for (const c of raw.classes) if (Object.hasOwn(CLASSES, c) && !p.classes.includes(c)) p.classes.push(c)
  if (p.classes.includes(raw.cls)) p.cls = raw.cls
  if (Array.isArray(raw.packs)) p.packs = [...new Set(raw.packs.filter((k) => typeof k === 'string' && /^[a-z0-9-]{1,24}$/.test(k)))].slice(0, 60)
  p.boost = num(raw.boost, 0, 86400)
  p.seen = num(raw.seen, now, 1e15)
  p.tut = num(raw.tut, 0, 99)
  for (const [k, ids] of [['recipes', COMBOS], ['mast', TACTICS]]) for (const id in ids) if (num(raw[k]?.[id]) >= 1) p[k][id] = Math.floor(num(raw[k][id], 0, 1e6))
  if (Array.isArray(raw.ups)) p.ups = Object.keys(UPGRADES).filter((id) => raw.ups.includes(id))
  return p
}
export const hasProgress = (p) => p.earned > 0 || p.stats.kos > 0 || p.stats.play > 600
export const left = (p) => p.run.normals + (BOSS_COUNT - p.run.boss)

// Every reward from play goes through here (event multiplier, Night Shift, video boost).
export function reward(p, amount, mul = 1) {
  const n = Math.max(0, Math.round(amount * mul * (p.boost > 0 ? 2 : 1)))
  p.cash += n
  p.earned += n
  return n
}

// XP for knockouts and clears. Returns { level, keys } when a level was reached, else null.
export function gainXp(p, n) {
  const was = levelOf(p.xp).level
  p.xp += n
  const { level } = levelOf(p.xp)
  if (level === was) return null
  const keys = keysBetween(was, level)
  p.keys += keys
  return { level, keys }
}
// The key everybody gets on the first way back from a fight
export function welcomeKey(p) {
  if (p.welcome || !p.stats.kos) return false
  p.welcome = 1
  p.keys++
  return true
}
// How others see what was bought here
export const lookOf = (p) => ({ ...p.eq, cls: p.cls })
export const challenge = (p) => CHALLENGES[p.chal.i % CHALLENGES.length]
// A goal this map has nothing for is passed over, for free. The list goes round, so it comes back.
// can(ev) = can this be done here?
export function passGoals(p, can) {
  let n = 0
  while (n < CHALLENGES.length && !can(challenge(p).ev)) (p.chal = { i: p.chal.i + 1, n: 0, kinds: [] }), n++
  return n > 0
}
// What is counted for the other maps only. Everything in stats goes over all maps, except stats.fastest,
// which is the Restaurant's. Made when first needed: a save without other maps never has it.
export const moreOf = (p) => (p.more ??= { bosses: 0, times: {} })
export const bestTime = (p, map) => (map === HOME ? p.stats.fastest : p.more?.times[map] ?? 0)
export function newTime(p, map, t) {
  const was = bestTime(p, map)
  if (was && t >= was) return
  if (map === HOME) p.stats.fastest = Math.round(t)
  else moreOf(p).times[map] = Math.round(t)
}
export const clearsOf = (p, map) => LEVELS.reduce((n, _, i) => n + (p.cleared[runKey(map, i)] ?? 0), 0)
// Counts something that happened. Returns finished goals: [{ kind: 'chal' | 'day', text, cash }]
export function progress(p, ev, n = 1, day = 0, kind = '') {
  const done = []
  const c = challenge(p)
  const add = (box, goal) => {
    if (goal.ev !== ev) return 0
    if (ev === 'kind') {
      if (box.kinds.includes(kind)) return 0
      box.kinds.push(kind)
    }
    return n
  }
  p.chal.n += add(p.chal, c)
  if (p.chal.n >= c.n) {
    done.push({ kind: 'chal', text: c.text, cash: c.cash })
    p.chal = { i: p.chal.i + 1, n: 0, kinds: [] }
    p.run.chal++
  }
  if (p.day.d !== day) p.day = { d: day, n: [0, 0, 0], done: [0, 0, 0], kinds: [] }
  dailyChallenges(day).forEach((g, i) => {
    if (p.day.done[i]) return
    p.day.n[i] = Math.min(g.n, p.day.n[i] + add(p.day, g))
    if (p.day.n[i] >= g.n) (p.day.done[i] = 1), done.push({ kind: 'day', text: g.text, cash: g.cash })
  })
  return done
}
// First knockout with an object: Cash, and a reward when its set is complete.
export function bookKo(p, id) {
  const first = !p.book[id]
  p.book[id] = (p.book[id] ?? 0) + 1
  const out = { first: first && PLACEABLE.includes(id), cash: 0, set: '' }
  if (out.first) out.cash += CASH.firstUse
  const set = OBJ[id].set
  if (set && !p.sets.includes(set) && setItems(set).every((k) => p.book[k])) {
    p.sets.push(set)
    out.set = set
    out.cash += CASH.set
  }
  return out
}

// --- Buying and claiming. Each returns '' or the reason it did not work. -------------------------------------
export function act(p, m, now = Date.now(), rnd = Math.random) {
  const day = Math.floor(now / DAY)
  const pay = (price) => {
    if (p.cash < price) return 'cash'
    p.cash -= price
    return ''
  }
  switch (m.do) {
    case 'weapon': {
      const w = WEAPONS[m.id]
      if (!w) return 'unknown'
      if (!p.own.includes(m.id)) {
        const no = pay(w.price)
        if (no) return no
        p.own.push(m.id)
      }
      p.weapon = m.id
      return ''
    }
    case 'power': {
      const w = POWERUPS[m.id]
      if (!w) return 'unknown'
      if (p.powers[m.id] >= 99) return 'full'
      const no = pay(w.price)
      if (!no) p.powers[m.id]++
      return no
    }
    case 'swap': {
      // Another goal instead of this one
      const no = pay(PRICES.swap)
      if (!no) p.chal = { i: p.chal.i + 1, n: 0, kinds: [] }
      return no
    }
    case 'knuckles':
      if (p.knuckles) return 'owned'
      if (p.stats.kos >= KNUCKLES_KOS) return (p.knuckles = true), ''
      {
        const no = pay(PRICES.knuckles)
        if (!no) p.knuckles = true
        return no
      }
    case 'upgrade': {
      const u = Object.hasOwn(UPGRADES, m.id) && UPGRADES[m.id]
      if (!u) return 'unknown'
      if (p.ups.includes(m.id)) return 'owned'
      const no = pay(u.price)
      if (!no) p.ups.push(m.id)
      return no
    }
    case 'cosmetic': {
      const c = COSMETICS[m.kind]?.[m.id]
      if (!c) return 'unknown'
      if (!p.cos[m.kind].includes(m.id)) {
        if (c.ev) return 'event'
        const no = pay(c.price)
        if (no) return no
        p.cos[m.kind].push(m.id)
      }
      p.eq[m.kind] = m.id
      return ''
    }
    case 'class': {
      const c = Object.hasOwn(CLASSES, m.id) && CLASSES[m.id]
      if (!c) return 'unknown'
      if (!p.classes.includes(m.id)) {
        const no = pay(c.price)
        if (no) return no
        p.classes.push(m.id)
      }
      p.cls = m.id
      return ''
    }
    case 'key': {
      if (!crateOdds(p.classes).length) return 'owned'
      if (p.keys >= 999) return 'full'
      const no = pay(KEY_PRICE)
      if (!no) p.keys++
      return no
    }
    // A key nobody needs any more
    case 'keycash':
      if (crateOdds(p.classes).length) return 'unknown'
      if (p.keys < 1) return 'key'
      p.keys--
      p.cash += KEY_CASH
      return ''
    case 'crate': {
      if (!crateOdds(p.classes).length) return 'owned'
      if (p.keys < 1) return 'key'
      p.keys--
      const id = openCrate(p.classes, rnd)
      p.classes.push(id)
      m.got = { cls: id }
      return ''
    }
    case 'pack': {
      const k = Object.hasOwn(PACKS, m.id) && PACKS[m.id]
      if (!k) return 'unknown'
      if (p.packs.includes(m.id) || (k.weapon && p.own.includes(k.weapon))) return 'owned'
      const no = pay(k.price)
      if (no) return no
      p.packs.push(m.id)
      p.keys = Math.min(999, p.keys + (k.keys ?? 0))
      if (k.weapon) give(p, { weapon: k.weapon })
      for (const w of k.power ?? []) give(p, { power: w })
      return ''
    }
    case 'event': {
      const e = eventNow(now)
      if (!e || e.id !== m.id) return 'over'
      if (e.items.every(([kind, id]) => p.cos[kind].includes(id))) return 'owned'
      const no = pay(e.price)
      if (no) return no
      for (const [kind, id] of e.items) {
        if (!p.cos[kind].includes(id)) p.cos[kind].push(id)
        p.eq[kind] = id
      }
      return ''
    }
    case 'daily': {
      if (p.daily.last === day) return 'later'
      if (p.daily.day >= DAILY.length) p.daily.day = 0
      const r = DAILY[p.daily.day]
      p.daily.day++
      p.daily.last = day
      give(p, r)
      m.got = r
      return ''
    }
    case 'spin': {
      if (p.spin.d !== day) (p.spin.d = day), (p.spin.free = Math.max(1, p.spin.free))
      if (p.spin.free > 0) p.spin.free--
      else if (p.spin.extra > 0) p.spin.extra--
      else return 'later'
      let k = rnd() * WEDGES.reduce((n, w) => n + w.w, 0)
      const w = WEDGES.find((w) => (k -= w.w) < 0) ?? WEDGES[0]
      give(p, w)
      m.got = w
      return ''
    }
    case 'gift': {
      if (p.gift.t < GIFT_AFTER) return 'later'
      p.gift.t = 0
      p.gift.n++
      const r = p.gift.n === 1 && !p.own.includes('hammer') ? { weapon: 'hammer', cash: 200 } : { cash: 500, power: p.gift.n % 2 ? 'nuke' : 'blackhole' }
      give(p, r)
      m.got = r
      return ''
    }
    default:
      return 'unknown'
  }
}
export function give(p, r) {
  if (r.cash) (p.cash += r.cash), (p.earned += r.cash)
  if (r.power) p.powers[r.power] = Math.min(99, p.powers[r.power] + 1)
  if (r.spin) p.spin.extra += r.spin
  if (r.fix) p.fix = 1
  if (r.weapon && !p.own.includes(r.weapon)) (p.own.push(r.weapon), (p.weapon = r.weapon))
}
export const spinsNow = (p, now = Date.now()) => (p.spin.d !== Math.floor(now / DAY) ? Math.max(1, p.spin.free) : p.spin.free) + p.spin.extra
export const dailyReady = (p, now = Date.now()) => p.daily.last !== Math.floor(now / DAY)
