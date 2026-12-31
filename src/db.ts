import { randomUUID } from "node:crypto";
import { MongoClient, type Collection } from "mongodb";
import { hasProgress, readProfile } from "./shared/economy.js";

// One document per verified Bloxity account. Only this server writes it; the client never sends
// a save. Without MONGODB_URI (local dev) progress lasts as long as the connection.
export interface PlayerDoc {
  _id: string; // verified Bloxity user id
  name?: string;
  profile?: any;
  session?: string; // the connection that owns the save: an older one can no longer write
  carried?: boolean; // this (guest) save was already moved into an account
  updatedAt?: Date;
}

let players: Collection<PlayerDoc> | null = null;
let client: MongoClient | null = null;

export async function connectDb(): Promise<void> {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn("[db] MONGODB_URI not set -- progress will not persist");
    return;
  }
  // The driver connects by itself later when the database is not up yet. Until then loading a save
  // fails and the player is refused (they practise locally), so nobody plays a round that is lost.
  client = new MongoClient(uri, { serverSelectionTimeoutMS: 8000 });
  players = client.db().collection<PlayerDoc>("players");
  try {
    await client.connect();
    console.log("[db] connected to MongoDB");
  } catch (err) {
    console.warn("[db] not reachable yet, saves are refused until it is:", (err as Error)?.message);
  }
}
export const closeDb = () => client?.close().catch(() => {});
export const hasDb = () => !!players;
export function __setPlayersForTest(fake: unknown): void {
  players = fake as Collection<PlayerDoc> | null;
}

// Loads and takes over a player's save. Throws when the database cannot answer: the caller must
// then refuse the player rather than let a fresh profile overwrite the real one.
export async function loadPlayer(id: string, carriedFrom: string[], now = Date.now()): Promise<{ profile: any; session: string }> {
  const session = randomUUID();
  if (!players) return { profile: readProfile(null, now), session };
  const doc = await players.findOneAndUpdate({ _id: id }, { $set: { session } }, { upsert: true, returnDocument: "after" });
  let profile = readProfile(doc?.profile, now);
  if (!hasProgress(profile)) {
    // A guest who signed in: move the first guest save that has progress, once.
    for (const guest of carriedFrom) {
      if (guest === id) continue;
      const g = await players.findOneAndUpdate({ _id: guest, carried: { $ne: true } }, { $set: { carried: true } }, { returnDocument: "before" });
      const gp = g?.profile ? readProfile(g.profile, now) : null;
      if (gp && hasProgress(gp)) {
        profile = gp;
        await players.updateOne({ _id: id, session }, { $set: { profile, updatedAt: new Date() } });
        break;
      }
    }
  }
  return { profile, session };
}

// False when another connection has taken the save over (this one must stop).
export async function savePlayer(id: string, session: string, name: string, profile: any): Promise<boolean> {
  if (!players) return true;
  const r = await players.updateOne({ _id: id, session }, { $set: { name, profile: structuredClone(profile), updatedAt: new Date() } });
  return r.matchedCount > 0;
}
