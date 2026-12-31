// Packs (once per player) and events with a real end date. All prices are Cash.
export const PACKS = {
  starter: { name: 'Starter Pack', price: 6500, weapon: 'hammer', keys: 1, text: 'Giant Hammer and 1 key' },
  pro: { name: 'Pro Pack', price: 7500, keys: 3, power: ['nuke', 'blackhole'], text: '3 keys, 1 Nuke and 1 Black Hole' },
}
// from / to: month (1 to 12) and day, every year, in UTC; `to` is the first day without the event.
export const EVENTS = {
  winter: { name: 'Winter Bundle', from: [12, 15], to: [1, 8], price: 12000, items: [['hat', 'santa'], ['gloves', 'mittens'], ['goo', 'frost'], ['koFx', 'snow']], text: 'Winter hat, mittens, frost goo and snow knockouts' },
}
// The event running at this moment: { id, ...event, end (ms) } or null
export function eventNow(now) {
  const d = new Date(now)
  for (const id in EVENTS) {
    const e = EVENTS[id]
    for (const y of [d.getUTCFullYear() - 1, d.getUTCFullYear()]) {
      const a = Date.UTC(y, e.from[0] - 1, e.from[1])
      const b = Date.UTC(e.to[0] < e.from[0] ? y + 1 : y, e.to[0] - 1, e.to[1])
      if (now >= a && now < b) return { id, ...e, end: b }
    }
  }
  return null
}
