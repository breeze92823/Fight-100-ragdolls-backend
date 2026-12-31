// The real server with its CPU use printed every 5 s (for test/clients.mjs).
import "../src/index.js";
let last = process.cpuUsage();
let t = performance.now();
setInterval(() => {
  const now = process.cpuUsage(last);
  const ms = performance.now() - t;
  console.log(`CPU ${(((now.user + now.system) / 1000 / ms) * 100).toFixed(1)}% of one core, ${Math.round(process.memoryUsage().rss / 1e6)} MB`);
  last = process.cpuUsage();
  t = performance.now();
}, 5000);
