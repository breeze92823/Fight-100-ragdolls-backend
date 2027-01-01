// Load: one restaurant with 40 ragdolls and 16 automatic players, in real time, measured in CPU time.
// npx tsx test/load.mjs [seconds] [map]
import { performance } from 'node:perf_hooks'
import { TICK } from '../src/shared/balance.js'
import { newProfile } from '../src/shared/economy.js'
import { MAP_DATA } from '../src/shared/maps/index.js'
import { Stage } from '../src/shared/stage.js'
import { Bot } from '../../Fight-100-ragdolls/scripts/bot.mjs'

const seconds = Number(process.argv[2]) || 60
const bots = new Map()
let bytes = 0
let count = 0
let spent = 0
const S = new Stage(MAP_DATA[process.argv[3] ?? 'restaurant'], { send: (id, t, d) => (bots.get(id)?.hear(t, d), (bytes += d instanceof Uint8Array ? d.length + 4 : JSON.stringify(d).length), count++) }, { seed: 5 })
for (let i = 0; i < 16; i++) {
  const prof = newProfile()
  S.join('b' + i, { name: 'B' + i, profile: prof })
  bots.set('b' + i, new Bot(S, 'b' + i, 'average', i + 1))
}
for (let t = 0; t < seconds; t += TICK) {
  for (const b of bots.values()) b.tick(TICK)
  const t0 = performance.now()
  S.tick(TICK)
  spent += performance.now() - t0
}
let worst = 0
console.log(JSON.stringify({ simulated: seconds, stageCpuPercent: +((spent / 10 / seconds)).toFixed(1), kBperPlayerSecond: +(bytes / 16 / seconds / 1024).toFixed(1), messagesPerPlayerSecond: +(count / 16 / seconds).toFixed(0), alive: S.enemies.size, memoryMB: Math.round(process.memoryUsage().rss / 1e6), worst }))
