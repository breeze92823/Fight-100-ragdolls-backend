import assert from "assert";
import { __setPlayersForTest } from "../src/db.js";
import { __mockPlatform } from "../src/platform/boxity.js";
import { __setKnobs } from "../src/platform/events.js";
import { ROOM_MAX_CLIENTS } from "../src/constants.js";
import { ROOM, RULES_VERSION, TICK, teamCash } from "../src/shared/balance.js";
import { newProfile } from "../src/shared/economy.js";
import { HUB_BAYS } from "../src/shared/hubLayout.js";
import { readSnapshot } from "../src/shared/stage.js";
import { fakePlayers, sleep } from "./fakePlayers.js";
import { testServer } from "./server.js";

// Tokens look like "token-<id>"; anything else is refused, like the platform does.
const carried: Record<string, string[]> = {};
__mockPlatform({
  token: async (t) => (t.startsWith("token-") ? { id: t.slice(6), name: `Name ${t.slice(6)}`, outfitKey: "", carriedFrom: carried[t.slice(6)] ?? [] } : null),
  reward: async (t) => (t.startsWith("reward:") ? { valid: true, placement: t.split(":")[1], userId: null } : null),
});

describe("game room", function () {
  let server: any;
  before(async () => (server = await testServer()));
  afterEach(() => {
    __setPlayersForTest(null);
    __setKnobs({});
  });
  const room = () => server.createRoom("game", {});
  // Connects and enters the room's first fight (everybody the same one), or stays in the hub.
  async function enter(r: any, token = "", extra: any = {}, hub = false) {
    const c: any = await server.connectTo(r, { rules: RULES_VERSION, token, ...extra });
    c.inbox = [] as [string, any][];
    c.onMessage("*", (t: string, d: any) => c.inbox.push([t, d]));
    c.got = (t: string) => c.inbox.filter((m: any) => m[0] === t).map((m: any) => m[1]);
    if (hub) return c;
    await until(() => r.venue.seats.get(c.sessionId));
    const seat = r.venue.seats.get(c.sessionId);
    fight(r) ? r.venue.enter(seat, fight(r)) : r.venue.begin([seat], "restaurant", 0, 6);
    await until(() => c.got("world").length === 2);
    return c;
  }
  const until = async (fn: () => any, ms = 4000) => {
    for (const end = Date.now() + ms; Date.now() < end; await sleep(20)) if (fn()) return;
    assert.fail("timed out: " + fn.toString());
  };
  const fight = (r: any) => [...r.venue.fights][0] as any;
  const me = (r: any, c: any) => r.venue.player(c.sessionId);
  // Puts the player beside a calm ragdoll and knocks it out with fair hits.
  async function knockOut(r: any, c: any, e = [...fight(r).enemies.values()].find((q: any) => !q.immune && !q.boss && q.st !== "ko") as any) {
    const p = me(r, c);
    for (let i = 0; i < 200 && e.st !== "ko"; i++) {
      Object.assign(p, { x: e.x + 1, z: e.z, next: 0, hp: 200, safe: 1e9 });
      fight(r).tickN++;
      fight(r).message(c.sessionId, "hit", { k: "f", mv: "hard", e: e.id, part: "body", dx: -1, dz: 0 });
      p.budget = 20;
    }
    assert.equal(e.st, "ko");
    return e;
  }

  it("the room size matches the shared rules", () => assert.equal(ROOM_MAX_CLIENTS, ROOM.maxClients));

  it("sixteen clients share one hub, the seventeenth does not fit, and four fights run side by side", async () => {
    const r = await room();
    const cs: any[] = [];
    for (let i = 0; i < 16; i++) cs.push(await enter(r, "", {}, true));
    await until(() => cs.every((c) => c.got("world").length));
    assert.equal(cs[15].got("world")[0].place, "hub");
    assert.equal(cs[15].got("world")[0].players.length, 15);
    await assert.rejects(enter(r, "", {}, true));
    // Four leaders open the doors, the others walk to them, and each fight starts when it is full.
    cs.slice(0, 4).forEach((c) => c.send("start", { map: "restaurant", level: 0, size: 4 }));
    await until(() => r.venue.bays.every((b: any) => b.st === "open"));
    cs.slice(4).forEach((c, i) => {
      Object.assign(me(r, c), { x: HUB_BAYS[i % 4].x, z: HUB_BAYS[i % 4].z });
      c.send("bay", { bay: i % 4 });
    });
    await until(() => cs.every((c) => c.got("s").length > 3 && c.got("world").length === 2));
    assert.deepEqual([...r.venue.fights].map((s: any) => s.players.size), [4, 4, 4, 4]);
    assert.ok(r.venue.bays.every((b: any) => b.st === "free"));
    assert.equal(readSnapshot(new Uint8Array(cs[3].got("s").at(-1))).p.length, 3);
    assert.ok(cs[0].got("world")[1].enemies.length >= 40);
    cs[0].send("home");
    await until(() => cs[0].got("world").length === 3);
    assert.equal(cs[0].got("world")[2].place, "hub");
    assert.equal([...r.venue.fights].reduce((n: number, s: any) => n + s.players.size, 0), 15);
  });

  it("a guest keeps Cash through hub, fight and hub, and cannot buy without Cash", async () => {
    const r = await room();
    const c = await enter(r);
    await knockOut(r, c);
    const cash = me(r, c).prof.cash;
    assert.ok(cash > 0);
    c.send("home");
    await until(() => !r.venue.inFight(c.sessionId));
    c.send("act", { do: "weapon", id: "flamethrower" });
    await until(() => c.got("no").length);
    c.send("start", { map: "restaurant", level: 0, size: 1 });
    await until(() => r.venue.inFight(c.sessionId));
    assert.deepEqual([me(r, c).prof.cash, me(r, c).prof.run.normals], [cash, 90]);
  });

  it("a knockout lowers the shared count once and pays everybody who did a fair share, nobody else", async () => {
    const r = await room();
    const a = await enter(r);
    const b = await enter(r);
    const c = await enter(r);
    await until(() => me(r, c));
    const e: any = [...fight(r).enemies.values()].find((q: any) => !q.immune && !q.boss);
    fight(r).toughen(e, me(r, a));
    e.by.set(b.sessionId, e.hpMax * 0.4);
    await knockOut(r, a, e);
    assert.deepEqual([a, b, c].map((x) => me(r, x).prof.run.normals), [89, 89, 89]);
    assert.deepEqual([a, b, c].map((x) => me(r, x).prof.stats.kos), [1, 1, 0]);
    await until(() => [a, b, c].every((x) => x.got("count").length));
    assert.deepEqual(c.got("count").map((m: any) => [m.left, m.cash]), [[99, 0]]);
  });

  it("teammates see every trap, with who did it, and somebody who joins later sees how things stand", async () => {
    const r = await room();
    const a = await enter(r);
    const b = await enter(r);
    await until(() => me(r, b));
    const S = fight(r);
    for (const e of [...S.enemies.values()] as any[]) if (!e.boss && Math.hypot(e.x - 8, e.z + 7) < 4) S.enemies.delete(e.id);
    Object.assign(me(r, a), { x: 8, z: -5, room: "dining", safe: 1e9 });
    a.send("operate", { id: "d3", do: "use" });
    await until(() => b.got("door").length);
    assert.deepEqual([b.got("door")[0].i, b.got("door")[0].s, b.got("door")[0].by], [3, 1, a.sessionId]);
    const e: any = S.makeEnemy({ role: "guest", x: 7, z: -4 });
    e.st = "dazed";
    e.until = 1e9;
    S.traps.pin(me(r, a), e, S.spawnObj("table", 7, 0, -4));
    await until(() => b.got("trap").length);
    assert.deepEqual([b.got("trap")[0].k, b.got("trap")[0].by], ["table", a.sessionId]);
    const c = await enter(r);
    const w = c.got("world").at(-1).traps;
    assert.equal(w.d[3][0], 1);
    assert.ok(w.t.some((t: any) => t.e === e.id && t.o));
    // Nobody operates a door from the other end of the building.
    Object.assign(me(r, b), { x: -20, z: 10 });
    b.send("operate", { id: "d3", do: "use" });
    b.send("operate", { id: "d3", do: "bash", x: {} });
    b.send("operate", { id: "constructor", do: "use" });
    await sleep(200);
    assert.equal(S.traps.doors[3].s, 1);
  });

  it("identity comes from the platform only: forged ids and tokens are guests", async () => {
    const db = fakePlayers([{ _id: "victim", profile: { ...newProfile(1), cash: 777, earned: 777 } }]);
    __setPlayersForTest(db);
    const r = await room();
    const bad = await enter(r, "eyJhbGciOiJub25lIn0.eyJzdWIiOiJ2aWN0aW0ifQ.", { userId: "victim", uid: "victim", name: "victim" });
    await until(() => me(r, bad) && bad.got("hello").length);
    assert.equal(bad.got("hello")[0].uid, "");
    assert.equal(me(r, bad).prof.cash, 0);
    assert.match(me(r, bad).name, /^Guest/);
    const good = await enter(r, "token-victim");
    await until(() => me(r, good));
    assert.equal(me(r, good).prof.cash, 777);
  });

  it("a client with other rules is refused", async () => {
    const r = await room();
    await assert.rejects(enter(r, "", { rules: 0 }));
  });

  it("forged and impossible messages change nothing", async () => {
    const r = await room();
    const c = await enter(r);
    await until(() => me(r, c));
    const p = me(r, c);
    const before = structuredClone(p.prof);
    const far: any = [...fight(r).enemies.values()].find((e: any) => Math.hypot(e.x - p.x, e.z - p.z) > 15 && !e.immune);
    for (const [t, m] of [
      ["profile", { cash: 1e9 }], ["count", { left: 0 }], ["act", { do: "weapon", id: "flamethrower" }], ["act", { do: "power", id: "nuke", price: 0 }], ["act", null], ["act", "x"],
      ["hit", { k: "f", mv: "hard", e: far.id, part: "head", dmg: 9999 }], ["hit", { k: "w", e: far.id }], ["hit", { k: "t", o: 5, e: far.id, spd: 1e9 }], ["hit", { k: "x", e: far.id, dmg: 1e9 }],
      ["grab", { o: 3 }], ["use", { id: "nuke" }], ["power", {}], ["revive", { token: "nonsense" }], ["revive", { token: "reward:shop:1" }], ["double", { token: "reward:revive:9" }], ["video", { id: "nuke", token: "reward:revive:3" }],
      ["pose", { x: NaN, z: "a", y: 1e9 }], ["rest", { l: [[far.id, 0, 0, 0]] }], ["smash", { o: 1 }], ["back", {}], ["run", { night: true }],
    ] as any[]) c.send(t, m);
    await sleep(300);
    assert.equal(far.hits, 0);
    for (const k of ["cash", "earned", "own", "powers", "run"] as const) {
      const now = structuredClone((p.prof as any)[k]);
      const was = structuredClone((before as any)[k]);
      if (k === "run") now.time = was.time = 0;
      assert.deepEqual(now, was, k);
    }
    // Running faster than allowed puts the player back.
    const x = p.x;
    for (let i = 0; i < 6; i++) c.send("pose", { x: p.x + 20, z: p.z, y: 0 });
    await until(() => c.got("fix").length);
    assert.ok(Math.abs(p.x - x) < 14);
  });

  it("saves after a knockout, restores it into a new 100, and the newest connection owns it", async () => {
    const db = fakePlayers();
    __setPlayersForTest(db);
    const r = await room();
    const a = await enter(r, "token-u1");
    await until(() => me(r, a));
    await knockOut(r, a);
    await until(() => db.docs.get("u1")?.profile?.stats?.kos === 1, 5000);
    await a.leave();
    const r2 = await room();
    const b = await enter(r2, "token-u1");
    await until(() => me(r2, b));
    assert.deepEqual([me(r2, b).prof.stats.kos, me(r2, b).prof.run.normals], [1, 90]);
    const r3 = await room();
    const c = await enter(r3, "token-u1");
    await until(() => me(r3, c));
    me(r2, b).prof.cash = 1e6;
    fight(r2).dirty(me(r2, b));
    await until(() => b.got("notice").length, 5000);
    assert.notEqual(db.docs.get("u1").profile.cash, 1e6);
  });

  it("never lets a player in when the save cannot be read", async () => {
    const db = fakePlayers([{ _id: "u2", profile: { cash: 5 } }]);
    db.fail = true;
    __setPlayersForTest(db);
    await assert.rejects(enter(await room(), "token-u2"));
    assert.equal(db.docs.get("u2").profile.cash, 5);
  });

  it("a guest save moves into a fresh account exactly once, and signing in mid-session keeps the count", async () => {
    const g = newProfile(1);
    g.earned = g.cash = 300;
    __setPlayersForTest(fakePlayers([{ _id: "g1", profile: g }]));
    carried.new1 = carried.new2 = ["g1"];
    const r = await room();
    const a = await enter(r, "token-new1");
    const b = await enter(r, "token-new2");
    await until(() => me(r, a) && me(r, b));
    assert.deepEqual([me(r, a).prof.cash, me(r, b).prof.cash], [300, 0]);
    const c = await enter(r);
    await until(() => me(r, c));
    await knockOut(r, c);
    const same = fight(r);
    c.send("identify", { token: "token-u7" });
    await until(() => c.got("hello").length === 2 && me(r, c));
    assert.equal(c.got("hello")[1].uid, "u7");
    assert.equal(fight(r), same); // still in the same fight
    assert.ok(r.venue.inFight(c.sessionId));
    assert.equal(me(r, c).prof.run.normals, 89);
  });

  it("a dropped connection comes back to the same place", async () => {
    const r = await room();
    const c = await enter(r);
    await until(() => me(r, c));
    const p = me(r, c);
    p.x = 4;
    p.z = 12;
    const token = c.reconnectionToken;
    const sid = c.sessionId;
    c.reconnection && (c.reconnection.enabled = false);
    c.connection.close(4010);
    await until(() => r.venue.player(sid)?.away);
    const back = await server.sdk.reconnect(token);
    const seen: any[] = [];
    back.onMessage("*", (t: string, d: any) => seen.push([t, d]));
    await until(() => seen.some((s) => s[0] === "world"));
    const w = seen.find((s) => s[0] === "world")[1];
    assert.deepEqual([w.x, w.z], [4, 12]);
    assert.equal(fight(r).players.get(sid).away, false);
    back.leave();
  });

  it("a reloaded page of an account goes on in the same fight, with the same count", async () => {
    __setPlayersForTest(fakePlayers());
    const r = await room();
    const a = await enter(r, "token-u8");
    await knockOut(r, a);
    const same = fight(r);
    a.reconnection && (a.reconnection.enabled = false);
    a.connection.close(4010); // the old page is gone, the new one is a new connection
    await until(() => r.venue.player(a.sessionId)?.away);
    const b = await enter(r, "token-u8", {}, true);
    await until(() => b.got("world").length);
    assert.equal(b.got("world")[0].place, "restaurant");
    assert.equal(r.venue.seats.get(b.sessionId).place, same);
    assert.deepEqual([me(r, b).prof.run.normals, me(r, b).prof.run.kos, r.venue.seats.size], [89, 1, 1]);
  });

  it("the Tower: a team rides up, also somebody whose line dropped and somebody who comes late", async () => {
    __setPlayersForTest(fakePlayers());
    const r = await room();
    const a = await enter(r, "", {}, true);
    const b = await enter(r, "token-u9", {}, true);
    await until(() => r.venue.seats.size === 2);
    r.venue.begin([...r.venue.seats.values()], "tower", 0, 6);
    await until(() => b.got("world").some((w: any) => w.place === "tower1"));
    const s = fight(r);
    b.reconnection && (b.reconnection.enabled = false);
    b.connection.close(4010);
    await until(() => r.venue.player(b.sessionId)?.away);
    s.setCount(75, 2);
    await until(() => a.got("lift").some((l: any) => l.open));
    Object.assign(me(r, a), { x: -16.8, z: 0, safe: 1e9 });
    await until(() => a.got("ride").length === 1);
    await until(() => a.got("world").some((w: any) => w.place === "tower2"));
    assert.equal(s.floor, 1);
    const back = await enter(r, "token-u9", {}, true);
    await until(() => back.got("world").length);
    assert.equal(back.got("world")[0].place, "tower2");
    const late = await enter(r);
    assert.equal(late.got("world")[1].place, "tower2");
    assert.equal(me(r, late).room, "lift");
    assert.deepEqual([me(r, a), me(r, back), me(r, late)].map((p: any) => p.prof.run.normals + 10 - p.prof.run.boss), [83, 83, 83]);
  });

  it("a crate, a key and a pack are paid once and saved, also with double taps and a lost line", async () => {
    const db = fakePlayers([{ _id: "u5", profile: { ...newProfile(1), cash: 11500, earned: 11500, keys: 1, welcome: 1 } }]);
    __setPlayersForTest(db);
    const r = await room();
    const c = await enter(r, "token-u5", {}, true);
    await until(() => r.venue.seats.get(c.sessionId));
    for (let i = 0; i < 3; i++) c.send("act", { do: "crate" });
    for (let i = 0; i < 3; i++) c.send("act", { do: "pack", id: "pro" });
    c.send("act", { do: "class", id: "landlord" });
    c.connection.close(4010); // gone before any answer
    await until(() => db.docs.get("u5").profile?.classes?.length === 2, 5000);
    const p = db.docs.get("u5").profile;
    assert.deepEqual([p.keys, p.cash, p.packs, p.cls], [3, 4000, ["pro"], "brawler"]);
    assert.deepEqual([p.powers.nuke, p.powers.blackhole], [1, 1]);
  });

  it("a leader whose line drops frees the door and comes back to the hub", async () => {
    const r = await room();
    const c = await enter(r, "", {}, true);
    await until(() => r.venue.seats.get(c.sessionId));
    c.send("start", { map: "restaurant", level: 0, size: 3 });
    await until(() => r.venue.bays[0].st === "open");
    const token = c.reconnectionToken;
    c.reconnection && (c.reconnection.enabled = false);
    c.connection.close(4010);
    await until(() => r.venue.bays[0].st === "free");
    const back = await server.sdk.reconnect(token);
    const seen: any[] = [];
    back.onMessage("*", (t: string, d: any) => seen.push([t, d]));
    await until(() => seen.some((s) => s[0] === "world" && s[1].place === "hub"));
    back.leave();
  });

  it("knockout, return and revive: a video counts once and only for this placement", async () => {
    const r = await room();
    const c = await enter(r);
    await until(() => me(r, c));
    const p = me(r, c);
    const out = () => ((p.safe = -1), fight(r).hurt(p, 999, null, "hit", 0, 0));
    p.x = 5;
    out();
    await until(() => c.got("out").length);
    c.send("revive", { token: "reward:other:1" });
    await until(() => c.got("reviveNo").length === 1);
    c.send("revive", { token: "reward:revive:1" });
    await until(() => c.got("backin").length === 1);
    assert.ok(Math.abs(p.x - 5) < 0.1 && p.hp > 100);
    out();
    c.send("revive", { token: "reward:revive:1" });
    await until(() => c.got("reviveNo").length === 2);
    assert.equal(p.st, "out");
  });

  it("the Cash of a finished run is doubled once, and one extra spin a day is given", async () => {
    const r = await room();
    const c = await enter(r);
    await until(() => me(r, c));
    const p = me(r, c);
    p.lastRun = { cash: 500, doubled: false };
    c.send("home"); // the offer is still good in the hub
    await until(() => !r.venue.inFight(c.sessionId));
    c.send("double", { token: "reward:double-run:1" });
    await until(() => c.got("doubled").length === 1);
    c.send("double", { token: "reward:double-run:2" });
    await until(() => c.got("doubled").length === 2);
    assert.equal(p.prof.cash, 500);
    for (const i of [1, 2]) c.send("spinAd", { token: `reward:extra-spin:${i}` });
    await until(() => c.got("spinAdded").length === 2);
    assert.equal(p.prof.spin.extra, 1);
  });

  it("event knobs multiply rewards, reach every client, and wild values are dropped", async () => {
    const r = await room();
    const c = await enter(r);
    await until(() => me(r, c));
    for (const k of [{ cashMultiplier: 1, launchPower: 0.5, gravity: 0.4 }, { cashMultiplier: 3, launchPower: 2.5, gravity: 1.5, gooColor: "#00ff00" }]) {
      __setKnobs(k);
      const before = me(r, c).prof.cash;
      fight(r).cash(me(r, c), 50);
      assert.equal(me(r, c).prof.cash - before, 50 * k.cashMultiplier * teamCash(1));
    }
    __setKnobs({ cashMultiplier: 99, gooColor: "javascript:" });
    await until(() => c.got("knobs").length === 3);
    assert.deepEqual([c.got("knobs")[2].values.cashMultiplier, c.got("knobs")[2].values.gooColor], [1, "#a24bf0"]);
  });

  it("a shutdown saves everybody and sends them on", async () => {
    const db = fakePlayers();
    __setPlayersForTest(db);
    const r = await room();
    const c = await enter(r, "token-u9");
    await until(() => me(r, c));
    await knockOut(r, c);
    void r.onBeforeShutdown();
    await until(() => c.got("moving").length);
    assert.equal(db.docs.get("u9").profile.stats.kos, 1);
    assert.ok(TICK > 0);
  });
});
