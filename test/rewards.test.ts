import assert from "assert";
import { __setVideoConfig, addVideo, APPROVED, ASK_AGAIN, RIBBONS, ribbonsCheck, ribbonsJoined, ribbonsLeft, videoItemsConfig, VIDEO_ITEMS } from "../src/platform/reports.js";
import { newProfile } from "../src/shared/economy.js";

// A stand-in for Bloxity's API: nothing here leaves the computer.
describe("ribbons and video items", () => {
  const real = globalThis.fetch;
  let calls: { url: string; body: any }[] = [];
  let answer: (url: string) => { status: number; body: any };
  before(() => {
    Object.assign(process.env, { BLOXITY_REPORT_TOKEN: "test", BLOXITY_GAME_ID: "test", BLOXITY_API_URL: "http://bloxity.test" });
    globalThis.fetch = (async (url: any, init: any) => {
      calls.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : null });
      const a = answer(String(url));
      return new Response(JSON.stringify(a.body), { status: a.status });
    }) as any;
  });
  beforeEach(() => ((calls = []), (answer = () => ({ status: 200, body: { owned: {} } }))));
  after(() => {
    globalThis.fetch = real;
    for (const k of ["BLOXITY_REPORT_TOKEN", "BLOXITY_GAME_ID", "BLOXITY_API_URL"]) delete process.env[k];
    __setVideoConfig(null);
  });
  const awards = () => calls.filter((c) => c.url.endsWith("/award")).map((c) => c.body.awards.map((a: any) => a.key));

  it("the owner's approved keys and ids stay exactly as they are", () => {
    assert.deepEqual(APPROVED, { ribbons: true, videoItems: true });
    assert.deepEqual(RIBBONS.map((b) => b.key), ["first-punch", "biker", "strike", "fan-club", "combo30", "dentist", "closed", "collector", "night"]);
    assert.deepEqual(VIDEO_ITEMS.map((v) => `${v.id}:${v.videos}`), ["black-hole:1", "nuke:2", "double-cash:2", "party-goo:10"]);
  });
  it("every ribbon is awarded once, old ones are never sent again, guests get none", async () => {
    const p: any = newProfile(1);
    answer = (u) => ({ status: 200, body: { owned: { u1: ["biker"] } } });
    await ribbonsJoined("", p);
    assert.equal(calls.length, 0);
    await ribbonsJoined("u1", p);
    Object.assign(p.stats, { kos: 1, bosses: 1, strike: 5, fanKos: 3, combo: 30, teeth: 500, clears: 1, nightClears: 1 });
    Object.assign(p.cleared, { "restaurant:0": 1, "restaurant:1": 1 });
    p.sets = ["dining", "party", "stage", "kitchen", "freezer", "store", "toilets", "office"];
    await Promise.all([ribbonsCheck("u1", p), ribbonsCheck("u1", p)]);
    await ribbonsCheck("u1", p);
    assert.deepEqual(awards(), [["first-punch", "strike", "fan-club", "combo30", "dentist", "closed", "collector", "night"]]);
    ribbonsLeft("u1");
  });
  it("the ribbons of the Restaurant cannot be won on another map, nor moved out of reach by one", () => {
    const p: any = newProfile(1);
    Object.assign(p.stats, { bosses: 10, clears: 3, nightClears: 1 });
    p.more = { bosses: 10, times: { school: 900 } };
    Object.assign(p.cleared, { "school:0": 2, "school:1": 1 });
    const has = (k: string) => RIBBONS.find((b) => b.key === k)!.has(p);
    for (const k of ["biker", "closed", "collector", "night"]) assert.equal(has(k), false, k);
    p.stats.bosses = 11;
    p.cleared["restaurant:1"] = 1;
    p.sets = ["dining", "party", "stage", "kitchen", "freezer", "store", "toilets", "office"];
    for (const k of ["biker", "closed", "collector", "night"]) assert.equal(has(k), true, k);
  });
  it("a failed award or a failed first question is tried again", async () => {
    const p: any = newProfile(1);
    p.stats.kos = 1;
    answer = () => ({ status: 500, body: {} });
    await ribbonsJoined("u2", p);
    await ribbonsCheck("u2", p);
    assert.equal(calls.length, 1, "not more than once a minute");
    ASK_AGAIN.ms = 0;
    answer = (u) => (u.endsWith("/award") ? { status: 500, body: {} } : { status: 200, body: { owned: {} } });
    await ribbonsCheck("u2", p);
    answer = () => ({ status: 200, body: {} });
    await ribbonsCheck("u2", p);
    await ribbonsCheck("u2", p);
    ASK_AGAIN.ms = 60_000;
    assert.deepEqual(awards(), [["first-punch"], ["first-punch"]]);
    ribbonsLeft("u2");
  });
  it("video items: progress, the reward, the admin's count, and nothing for a video that cannot count", () => {
    const p: any = newProfile(1);
    __setVideoConfig({ items: VIDEO_ITEMS.map(({ give: _g, ...v }) => ({ ...v, enabled: true })) });
    assert.equal(videoItemsConfig().items.length, 4);
    assert.ok(addVideo(p, "black-hole")!.given && p.powers.blackhole === 1);
    assert.deepEqual(addVideo(p, "nuke"), { given: false, n: 1, need: 2 });
    assert.ok(addVideo(p, "nuke")!.given && p.powers.nuke === 1 && p.video.nuke === 0);
    addVideo(p, "double-cash");
    addVideo(p, "double-cash");
    assert.equal(p.boost, 600);
    for (let i = 0; i < 9; i++) assert.equal(addVideo(p, "party-goo")!.given, false);
    assert.ok(addVideo(p, "party-goo")!.given && p.cos.goo.includes("rainbow") && p.eq.goo === "rainbow");
    assert.equal(addVideo(p, "party-goo"), null, "already owned");
    // An admin lowers the count below somebody's progress, and switches another item off.
    const q: any = newProfile(1);
    for (let i = 0; i < 5; i++) addVideo(q, "party-goo");
    __setVideoConfig({ items: [{ id: "party-goo", videos: 3, enabled: true }, { id: "nuke", videos: 2, enabled: false }] });
    assert.ok(addVideo(q, "party-goo")!.given);
    assert.equal(addVideo(q, "nuke"), null);
    assert.equal(addVideo(q, "free-money"), null);
  });
});
