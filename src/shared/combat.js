// What one hit does. Pure: the stage uses it to decide, the browser uses it to show the player's own
// hit at once. "Random" results come from a hash of the enemy and its hit number, so both agree.
import { CLASS, COMBO, CRIT_EVERY, CRIT_MUL, DOWN_MUL, ENEMY, HARD_MUL, KD_FORCE, lv, MOVES, OWNED, PART_MUL, SIDE_MUL } from './balance.js'
import { EFFECTS, OBJ } from './objects.js'
import { hitBonus } from './classes.js'
import { hash01 } from './rng.js'

export const PARTS = ['head', 'body', 'armL', 'armR', 'legL', 'legR']
// Injury bits (enemy.inj)
export const INJ = {
  eyeL: 1, eyeR: 2, bump: 4, nose: 8, tongue: 16, torn: 32, hat: 64, glasses: 128,
  armL: 256, armR: 512, legL: 1024, legR: 2048, // hurt: hangs loose or limps
  noArmL: 4096, noArmR: 8192, noLegL: 16384, noLegR: 32768, noHead: 65536, dent: 131072,
}
export const GONE = { armL: INJ.noArmL, armR: INJ.noArmR, legL: INJ.noLegL, legR: INJ.noLegR, head: INJ.noHead }
export const ALL_TEETH = 255
export const teethCount = (m) => {
  let n = 0
  for (let i = 0; i < 8; i++) if (m & (1 << i)) n++
  return n
}
const MINOR = {
  head: ['eyeL', 'bump', 'nose', 'eyeR', 'tongue'], body: ['torn', 'dent', 'tongue'],
  armL: ['armL', 'torn'], armR: ['armR', 'torn'], legL: ['legL', 'dent'], legR: ['legR', 'dent'],
}

export const segHp = (e) => e.hpMax / e.segs
export const segNow = (e) => Math.max(1, Math.ceil(e.hp / segHp(e) - 1e-6))

// hit: { k: 'f' fist | 'w' weapon in hand | 't' thrown | 'x' effect, mv, o: object type, hard, part, combo, spd, knuckles, dmg, force }
export function resolveHit(e, hit) {
  const o = hit.o ? OBJ[hit.o] : null
  const cls = o ? CLASS[o.cls] : null
  const part = PART_MUL[hit.part] ? hit.part : 'body'
  let dmg
  let force
  if (hit.k === 'x') {
    dmg = hit.dmg ?? 0
    force = hit.force ?? 0
  } else if (hit.k === 'f') {
    const m = MOVES[hit.mv] ?? MOVES.jab
    dmg = m.dmg * (hit.knuckles ? 1.2 : 1)
    force = m.force
  } else {
    dmg = o.dmg * (o.owned ? OWNED.bonus : 1)
    force = cls.force
    if (hit.k === 't') {
      const v = Math.min(1.25, Math.max(0.55, (hit.spd ?? cls.throwSpeed) / cls.throwSpeed))
      dmg *= cls.throwMul * v
      force *= 1.15 * v
    } else if (hit.hard) {
      dmg *= HARD_MUL
      force *= 1.35
    }
  }
  dmg *= hitBonus(hit.cls, hit)
  const n = (e.hits ?? 0) + 1
  const crit = hit.k !== 'x' && hash01(e.id, n, 7) < 1 / CRIT_EVERY
  if (hit.k !== 'x') {
    dmg *= PART_MUL[part] * (1 + Math.min(COMBO.max, (hit.combo ?? 0) * COMBO.step))
    if (crit) (dmg *= CRIT_MUL), (force *= 1.35)
  }
  const floor = e.st === 'down' || e.st === 'getup'
  if (floor) dmg *= DOWN_MUL
  if (e.frozen) dmg *= 1.5
  let blocked = false
  if (hit.side) dmg *= SIDE_MUL // others caught by the same swing
  // A raised guard stops quick hits from the front. Hard hits break it.
  const breaks = hit.hard || hit.mv === 'hard' || hit.mv === 'kick' || hit.mv === 'shoulder'
  if (e.guard && breaks && !e.boss) (dmg *= 1.15), (force = Math.max(force, 5))
  else if (e.guard && !hit.behind && hit.k !== 'x') {
    blocked = true
    dmg *= o && (o.cls === 'heavy' || o.cls === 'huge') ? 0.45 : 0.15
    force *= 0.4
  }
  const strong = dmg >= 22
  const sh = segHp(e)
  const now = segNow(e)
  const edge = (now - 1) * sh
  let hp = e.hp - dmg
  let down = false
  let ko = false
  let seg = false
  if (hp <= edge + 0.01) {
    seg = down = true
    hp = Math.max(hp, edge - sh * 0.2)
    if (edge <= 0.01) (ko = true), (hp = 0)
  }
  // Something visible changes at least every few hits: a small injury per step of lost health.
  const step = Math.min(42, sh / 2)
  const minor = !ko && Math.floor((e.hpMax - hp) / step) > Math.floor((e.hpMax - e.hp) / step)
  const resist = e.boss ? 99 : 1 + 0.25 * (e.segs - 1)
  if (!down && !floor && force >= KD_FORCE * resist && !blocked) down = true
  if (e.boss && !ko && !seg) down = false
  if (e.st === 'trap' && !ko) down = false // held by a trap: nobody falls out of it

  // Teeth
  let teeth = e.teeth
  let lost = 0
  if (part === 'head' && (strong || seg) && !blocked && hit.k !== 'x') {
    const want = 1 + Math.floor(hash01(e.id, n, 3) * (dmg > 40 ? 3 : 2))
    for (let i = 0; i < 8 && lost < want; i++) {
      const b = 1 << ((i * 3 + Math.floor(hash01(e.id, n, 5) * 8)) % 8)
      if (teeth & b) (teeth &= ~b), lost++
    }
  }
  // Injuries
  let inj = e.inj
  if ((minor || seg) && !blocked) {
    const list = MINOR[part]
    const k = Math.floor(hash01(e.id, n, 11) * list.length)
    for (let i = 0; i < list.length; i++) {
      const b = INJ[list[(k + i) % list.length]]
      if (!(inj & b)) {
        inj |= b
        break
      }
    }
    if (part === 'head' && strong) inj |= INJ.hat | INJ.glasses
    const limb = part !== 'head' && part !== 'body'
    if (seg && limb) inj |= INJ[part]
  }
  // A strong last hit can pop a part off like a doll's. No head always means a knockout.
  let pop = ''
  if (ko && dmg >= 20 && part !== 'body' && !(inj & GONE[part])) {
    const chance = Math.min(0.75, 0.2 + dmg / 150)
    if (hash01(e.id, n, 13) < chance) pop = part
  } else if (seg && !ko && !e.boss && dmg >= 38 && part !== 'head' && part !== 'body' && !(inj & GONE[part]) && hash01(e.id, n, 17) < 0.3) pop = part
  if (pop) inj |= GONE[pop]
  const fx = !blocked && hit.k !== 'f' && hit.k !== 'x' && o?.fx ? EFFECTS[o.fx] : null
  return { part, dmg, force, crit, blocked, strong, hp, down, ko, seg, minor, teeth, lost, inj, pop, n, st: fx?.st && (!fx.head || part === 'head' || hit.k === 't') ? fx.st : null, bong: e.wear === 'pot' || e.wear === 'bucket' }
}
// Writes the result into the enemy (both sides).
export function applyHit(e, r) {
  e.hits = r.n
  e.hp = r.hp
  e.teeth = r.teeth
  e.inj = r.inj
}
// Health of a ragdoll nobody has touched yet: fixed at its first hit by how far that player has come.
export function freshHp(seed, leftNow, night, add) {
  let row = ENEMY.hpSteps[0]
  for (const s of ENEMY.hpSteps) if (leftNow <= s[0]) row = s
  const hp = row[1] * lv(night).hp * (0.88 + hash01(seed, 1) * 0.24) * (add ? 0.6 : 1)
  return { hp, hpMax: hp, segs: add ? 1 : row[2] }
}
