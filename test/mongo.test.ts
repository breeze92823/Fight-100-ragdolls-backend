import assert from "assert";
import { MongoClient } from "mongodb";
import { closeDb, connectDb, loadPlayer, savePlayer, __setPlayersForTest } from "../src/db.js";
import { newProfile } from "../src/shared/economy.js";

// Runs against a real MongoDB when MONGODB_TEST_URI is set: the deploy workflow starts one. Uses a
// database of its own and drops it afterwards.
const uri = process.env.MONGODB_TEST_URI;
(uri ? describe : describe.skip)("a real MongoDB", () => {
  const db = `fight100_test_${Date.now()}`;
  const target = uri ? Object.assign(new URL(uri), { pathname: `/${db}` }).toString() : "";
  before(async () => {
    process.env.MONGODB_URI = target;
    await connectDb();
  });
  after(async () => {
    delete process.env.MONGODB_URI;
    __setPlayersForTest(null);
    await closeDb();
    const c = await new MongoClient(target).connect();
    await c.db().dropDatabase();
    await c.close();
  });

  it("creates, saves, restores and hands a save over", async () => {
    const a = await loadPlayer("u1", []);
    a.profile.cash = 321;
    assert.equal(await savePlayer("u1", a.session, "Ann", a.profile), true);
    const b = await loadPlayer("u1", []);
    assert.equal(b.profile.cash, 321);
    assert.equal(await savePlayer("u1", a.session, "Ann", { cash: 1 }), false, "the older connection may not write");
    assert.equal((await loadPlayer("u1", [])).profile.cash, 321);
  });
  it("moves a guest save once, also when two accounts ask at the same time", async () => {
    const g = await loadPlayer("g1", []);
    await savePlayer("g1", g.session, "Guest", { ...newProfile(1), cash: 300, earned: 300 });
    const two = await Promise.all([loadPlayer("n1", ["g1"]), loadPlayer("n2", ["g1"])]);
    assert.deepEqual(two.map((x) => x.profile.cash).sort((x, y) => x - y), [0, 300]);
  });
});
