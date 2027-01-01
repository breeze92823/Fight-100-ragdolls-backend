// Classes: a small bonus and some gear, never the player's own avatar or hitbox. Read by the server and
// by the client's instant hits, so both always agree. Everything costs Cash or a key earned by playing.
import { OBJ } from './objects.js'
import { PLAYER } from './balance.js'

// odds = share in the class crate (percent); no odds = not in the crate
export const CLASSES = {
  brawler: { name: 'Brawler', text: 'Fists hit 5% harder.', price: 0 },
  waiter: { name: 'Waiter', text: 'Walks 5% faster.', price: 3500, odds: 20 },
  chef: { name: 'Chef', text: 'Kitchen things hit 10% harder.', price: 3500, odds: 20 },
  pitcher: { name: 'Pitcher', text: 'Throws hit 10% harder.', price: 3500, odds: 20 },
  bouncer: { name: 'Bouncer', text: '20 more health.', price: 6000, odds: 15 },
  rocker: { name: 'Rocker', text: 'Power fills 10% faster.', price: 6000, odds: 15 },
  dentist: { name: 'Dentist', text: 'Teeth and trick hits pay 25% more.', price: 9000, odds: 10 },
  landlord: { name: 'The Landlord', text: 'Everything pays 8% more Cash.', price: 24000 },
}
export const CRATE = Object.keys(CLASSES).filter((id) => CLASSES[id].odds)
export const KEY_PRICE = 2000
export const KEY_CASH = 1000 // for a key that is left when every class of the crate is owned

// The chances right now: owned classes are out, the rest is scaled to 100%.
export function crateOdds(owned) {
  const rest = CRATE.filter((id) => !owned.includes(id))
  const sum = rest.reduce((n, id) => n + CLASSES[id].odds, 0)
  return rest.map((id) => [id, (CLASSES[id].odds / sum) * 100])
}
export function openCrate(owned, rnd = Math.random) {
  const list = crateOdds(owned)
  let k = rnd() * 100
  return (list.find(([, o]) => (k -= o) < 0) ?? list.at(-1))?.[0] ?? null
}

// --- The bonuses --------------------------------------------------------------------------------------
export function hitBonus(cls, hit) {
  if (cls === 'brawler') return hit.k === 'f' ? 1.05 : 1
  if (cls === 'pitcher') return hit.k === 't' ? 1.1 : 1
  if (cls === 'chef') return hit.o && hit.k !== 'x' && (OBJ[hit.o]?.set === 'kitchen' || OBJ[hit.o]?.cook) ? 1.1 : 1
  return 1
}
export const maxHp = (prof) => PLAYER.hp + (prof?.cls === 'bouncer' ? 20 : 0)
export const walkBonus = (prof) => (prof?.cls === 'waiter' ? 1.05 : 1)
export const powerBonus = (prof) => (prof?.cls === 'rocker' ? 1.1 : 1)
// trick = pays for teeth and trick hits
export const cashBonus = (prof, trick) => (prof?.cls === 'landlord' ? 1.08 : prof?.cls === 'dentist' && trick ? 1.25 : 1)

// --- Levels --------------------------------------------------------------------------------------------
export const XP = { ko: 10, boss: 60, clear: 500 }
export const xpFor = (level) => 220 + 60 * (level - 1) // from this level to the next
export function levelOf(xp) {
  let level = 1
  while (xp >= xpFor(level) && level < 999) xp -= xpFor(level++)
  return { level, have: Math.floor(xp), need: xpFor(level) }
}
// Every second level gives a key.
export const keysBetween = (from, to) => Math.floor(to / 2) - Math.floor(from / 2)
