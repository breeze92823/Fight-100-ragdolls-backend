// What the server tells Bloxity about players: leaderboards, profile stats, Game Ribbons and video
// items. All numbers come from the profiles this server owns, never from a client message.
import { env, hosted, report, untilDone } from "./boxity.js";
import { clearsOf } from "../shared/economy.js";

type Profile = any;
const legion = (uid: string) => `legion_${uid}`;

// Keys and ids are permanent on Bloxity: never rename or reuse one. Both lists wait for the owner's
// approval (APPROVALS.md in the client repo); set these to true only after a clear yes.
export const APPROVED = { ribbons: true, videoItems: true }; // by the owner, 31 December 2026: keys and ids are permanent

// --- Leaderboards -------------------------------------------------------------------------------
export const BOARDS = [
  { id: "kos", label: "Total knockouts", order: "desc", mode: "best", format: "number", reset: "none" },
  { id: "teeth", label: "Teeth knocked out", order: "desc", mode: "best", format: "number", reset: "none" },
  { id: "fastest", label: "Fastest full clear", order: "asc", mode: "best", format: "time", reset: "none" },
  { id: "week", label: "Knockouts this week", order: "desc", mode: "sum", format: "number", reset: "weekly" },
];
// --- Profile stats ("Only in this game") --------------------------------------------------------------
// Play time is left out on purpose: Bloxity counts it itself and asks games not to send it.
export const STATS = [
  { key: "kos", label: "Knockouts", type: "number", sortOrder: 1 },
  { key: "teeth", label: "Teeth knocked out", type: "number", sortOrder: 2 },
  { key: "clears", label: "Full clears", type: "number", sortOrder: 3 },
  { key: "combo", label: "Best combo", type: "number", sortOrder: 4 },
];
const CEIL: Record<string, number> = { number: 1e9, currency: 1e12, seconds: 31_536_000_000 };
export function statValues(p: Profile): Record<string, number> {
  const s = p.stats;
  const raw: Record<string, number> = { kos: s.kos, teeth: s.teeth, clears: s.clears, combo: s.combo };
  return Object.fromEntries(STATS.filter((s) => Number.isFinite(raw[s.key]) && raw[s.key] >= 0 && raw[s.key] <= CEIL[s.type]).map((s) => [s.key, raw[s.key]]));
}

const scores = new Map<string, { board: string; userId: string; score: number }>();
const stats = new Map<string, { userId: string; values: Record<string, number> }>();

const best = (board: string, uid: string, score: number) => score > 0 && scores.set(`${board}|${legion(uid)}`, { board, userId: legion(uid), score: Math.floor(score) });
// After every knockout.
export function queueKo(uid: string, p: Profile) {
  if (!uid || !hosted()) return;
  best("kos", uid, p.stats.kos);
  best("teeth", uid, p.stats.teeth);
  const k = `week|${legion(uid)}`;
  scores.set(k, { board: "week", userId: legion(uid), score: (scores.get(k)?.score ?? 0) + 1 });
  stats.set(legion(uid), { userId: legion(uid), values: statValues(p) });
}
// After a full clear and when a player leaves.
export function queueStats(uid: string, p: Profile) {
  if (!uid || !hosted()) return;
  if (p.stats.fastest > 0) best("fastest", uid, p.stats.fastest * 1000);
  best("kos", uid, p.stats.kos);
  stats.set(legion(uid), { userId: legion(uid), values: statValues(p) });
}

export async function flushReports() {
  if (!hosted()) return;
  while (scores.size) {
    const batch = [...scores.entries()].slice(0, 200);
    for (const [k] of batch) scores.delete(k);
    const r = await report("/v1/leaderboards/hosted/{game}/report", { boards: BOARDS, scores: batch.map(([, v]) => v) });
    if (!r || r.status >= 500) {
      // Put them back, without losing anything queued meanwhile.
      for (const [k, v] of batch) {
        const now = scores.get(k);
        if (!now) scores.set(k, v);
        else if (v.board === "week") now.score += v.score;
      }
      break;
    }
    if (r.body?.dropped) console.log("[leaderboards]", JSON.stringify(r.body.dropped));
  }
  while (stats.size) {
    const batch = [...stats.entries()].slice(0, 200);
    for (const [k] of batch) stats.delete(k);
    const r = await report("/v1/games/{game}/stats", { definitions: STATS, players: batch.map(([, v]) => v) });
    if (!r || r.status >= 500) {
      for (const [k, v] of batch) if (!stats.has(k)) stats.set(k, v);
      break;
    }
    if (r.body?.dropped) console.log("[stats]", JSON.stringify(r.body.dropped));
  }
}

// --- Game Ribbons -----------------------------------------------------------------------------------------
const ribbon = (key: string, name: string, description: string, icon: string, rarity: string, has: (p: Profile) => boolean) => ({ key, name, description, icon, rarity, has });
// These ribbons are about the Restaurant and stay that way: new maps must not make them easier or harder.
const PAGES = ["dining", "party", "stage", "kitchen", "freezer", "store", "toilets", "office"];
export const RIBBONS = [
  ribbon("first-punch", "First Punch", "Knock out your first ragdoll.", "👊", "common", (p) => p.stats.kos >= 1),
  ribbon("biker", "Road Closed", "Beat The Biker.", "🏍️", "common", (p) => p.stats.bosses - (p.more?.bosses ?? 0) >= 1),
  ribbon("strike", "Strike", "Hit 5 ragdolls with one throw.", "🎳", "uncommon", (p) => p.stats.strike >= 5),
  ribbon("fan-club", "Fan Club", "Knock out 3 ragdolls with ceiling fans.", "🌀", "uncommon", (p) => p.stats.fanKos >= 3),
  ribbon("combo30", "Hands Full", "Reach a combo of 30.", "🔥", "rare", (p) => p.stats.combo >= 30),
  ribbon("dentist", "Dentist", "Knock out 500 teeth.", "🦷", "rare", (p) => p.stats.teeth >= 500),
  ribbon("closed", "Closed for Business", "Clear the whole restaurant.", "🍽️", "epic", (p) => clearsOf(p, "restaurant") >= 1),
  ribbon("collector", "Tools of the Trade", "Complete every page of the object book.", "📖", "epic", (p) => PAGES.every((s) => p.sets.includes(s))),
  ribbon("night", "Night Manager", "Clear the Night Shift.", "🌙", "legendary", (p) => (p.cleared["restaurant:1"] ?? 0) >= 1),
];
const owned = new Map<string, Set<string>>();
const asked = new Map<string, number>(); // when we last asked what somebody owns
export const ASK_AGAIN = { ms: 60_000 };
let ribbonsOff = false;
export async function ribbonsJoined(uid: string, p: Profile) {
  if (!uid || !APPROVED.ribbons || ribbonsOff || !hosted()) return;
  asked.set(uid, Date.now());
  const r = await report("/v1/game-badges/hosted/{game}/owned", { gameSlug: env.slug(), userIds: [legion(uid)] });
  if (!r || r.status >= 300) return void (r?.status === 403 && (ribbonsOff = true));
  if (!asked.has(uid)) return; // left meanwhile
  owned.set(uid, new Set(r.body?.owned?.[uid] ?? r.body?.owned?.[legion(uid)] ?? []));
  await ribbonsCheck(uid, p);
}
export async function ribbonsCheck(uid: string, p: Profile) {
  const have = owned.get(uid);
  if (!APPROVED.ribbons || ribbonsOff) return;
  // The question failed when they joined: ask again, at most once a minute.
  if (!have) return void (asked.has(uid) && Date.now() - asked.get(uid)! >= ASK_AGAIN.ms && (await ribbonsJoined(uid, p)));
  const won = RIBBONS.filter((b) => !have.has(b.key) && b.has(p));
  if (!won.length) return;
  for (const b of won) have.add(b.key);
  const r = await report("/v1/game-badges/hosted/{game}/award", { gameSlug: env.slug(), awards: won.map((b) => ({ userId: legion(uid), key: b.key })) });
  if (!r || r.status >= 300) for (const b of won) have.delete(b.key); // try again later
}
export const ribbonsLeft = (uid: string) => (asked.delete(uid), owned.delete(uid));

// --- Video items: watched videos instead of money ---------------------------------------------------------------
export const VIDEO_ITEMS = [
  { id: "black-hole", name: "Black Hole", description: "One Black Hole.", videos: 1, kind: "repeatable", best: false, give: (p: Profile) => void (p.powers.blackhole = Math.min(99, p.powers.blackhole + 1)) },
  { id: "nuke", name: "Nuke", description: "One Nuke.", videos: 2, kind: "repeatable", best: false, give: (p: Profile) => void (p.powers.nuke = Math.min(99, p.powers.nuke + 1)) },
  { id: "double-cash", name: "Double Cash", description: "Double Cash for 10 minutes.", videos: 2, kind: "timed", best: true, give: (p: Profile) => void (p.boost += 600) },
  { id: "party-goo", name: "Party Mix Goo", description: "Rainbow goo, yours forever.", videos: 10, kind: "permanent", best: false, give: (p: Profile) => void (p.cos.goo.includes("rainbow") || (p.cos.goo.push("rainbow"), (p.eq.goo = "rainbow"))) },
];
let videoConfig: any = null;
export const videoItemsConfig = () => (APPROVED.videoItems ? videoConfig : null);
// One verified video for an item. Returns true when the item was given.
export function addVideo(p: Profile, id: string): { given: boolean; n: number; need: number } | null {
  const it = VIDEO_ITEMS.find((v) => v.id === id);
  const cfg = videoConfig?.items?.find((x: any) => x.id === id);
  if (!APPROVED.videoItems || !it || cfg?.enabled === false) return null;
  if (it.kind === "permanent" && p.cos.goo.includes("rainbow")) return null;
  const need = Math.max(1, Number(cfg?.videos) || it.videos);
  const n = (p.video[id] ?? 0) + 1;
  p.video[id] = n >= need ? 0 : n;
  if (n >= need) it.give(p);
  return { given: n >= need, n: p.video[id], need };
}

export function installReports() {
  if (!hosted()) return;
  setInterval(() => void flushReports(), 20_000).unref();
  const declare = (path: string, body: unknown) =>
    untilDone(async () => {
      const r = await report(path, body);
      if (r && r.status < 300) return true;
      return r && (r.status === 401 || r.status === 403) ? (console.warn("[boxity] refused", path, r.status), false) : null;
    });
  declare("/v1/leaderboards/hosted/{game}/report", { boards: BOARDS, scores: [] });
  if (APPROVED.ribbons) declare("/v1/game-badges/hosted/{game}/declare", { gameSlug: env.slug(), badges: RIBBONS.map(({ has: _has, ...b }) => b) });
  // Reviving by video is the "GET BACK UP!" button.
  declare("/v1/video-rewards/hosted/{game}/declare", { gameSlug: env.slug(), revive: true, items: APPROVED.videoItems ? VIDEO_ITEMS.map(({ give: _give, ...v }) => v) : [] });
  const poll = async () => {
    const r = await report(`/v1/video-rewards/${encodeURIComponent(env.slug())}`);
    if (r && r.status < 300 && r.body?.config) videoConfig = r.body.config;
  };
  void poll();
  setInterval(() => void poll(), 60_000).unref();
}
export const __queues = { scores, stats };
export const __setVideoConfig = (c: any) => void (videoConfig = c);
