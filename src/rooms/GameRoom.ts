import { Room, CloseCode, type Client } from "colyseus";
import { MESSAGES_PER_SECOND, OUTFIT_MAX, ROOM_MAX_CLIENTS, SAVE_EVERY_MS } from "../constants.js";
import { loadPlayer, savePlayer } from "../db.js";
import { verifyReward, verifyToken, type Verified } from "../platform/boxity.js";
import { knobValues, liveEvents, onKnobsChange, rewardMul } from "../platform/events.js";
import { addVideo, queueKo, queueStats, ribbonsCheck, ribbonsJoined, ribbonsLeft, videoItemsConfig } from "../platform/reports.js";
import { ROOM, RULES_VERSION } from "../shared/balance.js";
import { hasProgress, newProfile, readProfile } from "../shared/economy.js";
import { Venue } from "../shared/venue.js";

interface Seat {
  uid: string; // verified account id, "" = guest
  session: string;
  dirty: boolean;
  savedAt: number;
}

// Everything a client may ask of the place it is in (hub or fight), and the garage doors: bay (stand
// at one), start, now, quit, go (into a running fight), home.
// Anything else is ignored.
const PLAY = ["bay", "start", "now", "quit", "go", "home", "reset", "ping", "pose", "block", "swing", "hit", "grab", "own", "drop", "throw", "rest", "smash", "bash", "operate", "grabE", "power", "use", "food", "back", "hold", "shove", "emote", "act", "bat", "run", "fin", "owed"] as const;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.slice(0, max) : "");
// The outfit is drawn by the other clients: a plain key and plain ids only, never URLs.
export function cleanLook(raw: any): { key: string; equipped: Record<string, string> | null; proportions: Record<string, number> | null } {
  const key = /^[A-Za-z0-9_.~-]*$/.test(str(raw?.key, OUTFIT_MAX)) ? str(raw?.key, OUTFIT_MAX) : "";
  const obj = (v: any, ok: (x: any) => any) => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return null;
    const out: any = {};
    for (const [k, x] of Object.entries(v).slice(0, 40)) if (/^[A-Za-z]{1,24}$/.test(k)) {
      const y = ok(x);
      if (y !== undefined) out[k] = y;
    }
    return out;
  };
  return {
    key,
    equipped: obj(raw?.equipped, (x) => (typeof x === "number" || (typeof x === "string" && /^[A-Za-z0-9_-]{0,40}$/.test(x)) ? String(x) : undefined)),
    proportions: obj(raw?.proportions, (x) => (typeof x === "number" && Number.isFinite(x) ? Math.max(-1, Math.min(5, x)) : undefined)),
  };
}

/**
 * Up to 16 players: one hub and the fights behind its garage doors, all in this room, because players
 * must never be moved to another room (invites, parties and chat hang on it). Who is where, enemies,
 * health, objects, counts, Cash and unlocks live in the shared Venue; this class adds sockets,
 * verified identity, saving and the platform.
 * Clients only ever send intentions and hit reports, which the stage checks.
 */
export class GameRoom extends Room {
  maxClients = ROOM_MAX_CLIENTS;
  maxMessagesPerSecond = MESSAGES_PER_SECOND;
  venue!: any;
  seats = new Map<string, Seat>();
  draining = false;
  private gone = new Set<string>();
  private offKnobs?: () => void;

  messages = {
    ...Object.fromEntries(PLAY.map((t) => [t, (client: Client, m: unknown) => {
      try {
        this.venue.message(client.sessionId, t, m);
      } catch (err) {
        console.error("[venue]", t, err);
      }
    }])),
    look: (client: Client, m: any) => this.venue.setLook(client.sessionId, cleanLook(m)),
    // Signed in or out in the middle of a session.
    identify: (client: Client, m: any) => void this.identify(client, m?.token),
    revive: (client: Client, m: any) => void this.revive(client, m?.token),
    double: (client: Client, m: any) => void this.double(client, m?.token),
    spinAd: (client: Client, m: any) => void this.spinAd(client, m?.token),
    video: (client: Client, m: any) => void this.video(client, str(m?.id, 32), m?.token),
    "*": () => {}, // unknown messages are ignored
  };

  onCreate(options: any) {
    this.autoDispose = true;
    if (options?.private === true) void this.setPrivate(true);
    this.venue = new Venue({
      send: (id: string, type: string, data: unknown) => this.clients.getById(id)?.send(type, data as any),
      save: (id: string) => {
        const s = this.seats.get(id);
        if (s) s.dirty = true;
      },
      onKo: (p: any) => {
        if (p.uid) queueKo(p.uid, p.prof), void ribbonsCheck(p.uid, p.prof);
      },
      onClear: (p: any) => {
        if (p.uid) queueStats(p.uid, p.prof), void ribbonsCheck(p.uid, p.prof);
      },
    }, { reward: rewardMul, launch: () => Number(knobValues().launchPower) || 1, onError: (err: unknown) => console.error("[venue] tick", err) });
    let last = performance.now();
    this.setSimulationInterval(() => {
      const now = performance.now();
      this.venue.tick(Math.min(0.25, (now - last) / 1000));
      last = now;
    }, 1000 / 30);
    this.clock.setInterval(() => void this.saveDirty(), SAVE_EVERY_MS);
    this.offKnobs = onKnobsChange(() => this.broadcast("knobs", this.knobs()));
  }

  knobs = () => ({ values: knobValues(), events: liveEvents() });

  async onAuth(_client: Client, options: any): Promise<{ who: Verified | null }> {
    if (options?.rules !== RULES_VERSION) throw new Error("outdated");
    const who = await verifyToken(options?.token);
    if (who === "error") throw new Error("identity unavailable");
    return { who };
  }

  async onJoin(client: Client, options: any, auth?: { who: Verified | null }) {
    await this.enter(client, auth?.who ?? null, cleanLook(options?.look), options);
  }

  private async enter(client: Client, who: Verified | null, look: any, options: any, carry?: any, at?: any) {
    const uid = who?.id ?? "";
    // A reloaded page goes on in the fight it was in.
    const was = uid ? await this.evict(uid, client.sessionId) : undefined;
    at ??= was;
    const { profile, session } = uid ? await loadPlayer(uid, who!.carriedFrom) : { profile: newProfile(Date.now()), session: "" };
    // Progress of this very connection as a guest follows into an account that has none yet.
    let mine = profile;
    if (carry && !hasProgress(profile) && hasProgress(carry)) mine = readProfile(structuredClone(carry));
    if (this.gone.delete(client.sessionId)) return; // left while the save was loading
    if (who?.outfitKey && !look.key) look.key = who.outfitKey;
    this.seats.set(client.sessionId, { uid, session, dirty: !!carry, savedAt: Date.now() });
    const friends = Array.isArray(options?.friends) ? options.friends.filter((f: unknown) => typeof f === "string").slice(0, 100) : [];
    client.send("hello", { id: client.sessionId, uid, saved: !!uid, ...this.knobs(), video: videoItemsConfig() });
    this.venue.join(client.sessionId, { uid, name: who?.name ?? `Guest ${client.sessionId.slice(0, 3).toUpperCase()}`, look, profile: mine, friends }, at);
    if (uid) void ribbonsJoined(uid, mine);
  }

  // One account, one seat: an older connection of the same account is closed first, saved.
  // Returns the fight it was in, if that still goes on.
  private async evict(uid: string, except: string) {
    let at: any;
    for (const [sid, s] of this.seats) {
      if (s.uid !== uid || sid === except) continue;
      const place = this.venue.seats.get(sid)?.place;
      if (this.venue.inFight(sid) && !place.team.done) at = place;
      await this.remove(sid, 15);
      this.clients.getById(sid)?.leave(CloseCode.CONSENTED);
    }
    return at;
  }

  async onLeave(client: Client, code?: number) {
    const sid = client.sessionId;
    if (!this.seats.has(sid)) return void this.gone.add(sid);
    if (code !== CloseCode.CONSENTED && !this.draining) {
      this.venue.setAway(sid, true);
      try {
        await this.allowReconnection(client, this.venue.inFight(sid) ? ROOM.reconnect : ROOM.reconnectHub);
        this.venue.setAway(sid, false);
        return;
      } catch {
        // Did not come back in time.
      }
    }
    await this.remove(sid);
  }

  // hold: s an emptied fight waits for its player
  private async remove(sid: string, hold = 0) {
    const p = this.venue.leave(sid, hold);
    const s = this.seats.get(sid);
    this.seats.delete(sid);
    if (p && s?.uid) {
      ribbonsLeft(s.uid);
      queueStats(s.uid, p.prof);
      await this.write(s, p);
    }
  }

  private async write(s: Seat, p: any): Promise<boolean> {
    s.dirty = false;
    try {
      return await savePlayer(s.uid, s.session, p.name, p.prof);
    } catch (err) {
      console.warn("[room] save failed", (err as Error).message);
      s.dirty = true;
      return true;
    }
  }

  private async saveDirty(all = false) {
    await Promise.all([...this.seats].map(async ([sid, s]) => {
      // Play time and the gift timer move all the time: write them once a minute.
      if (!s.uid || !(s.dirty || all || Date.now() - s.savedAt > 60_000)) return;
      const p = this.venue.seats.get(sid);
      if (!p) return;
      s.savedAt = Date.now();
      p.prof.seen = Date.now();
      if (!(await this.write(s, p))) {
        // The account plays somewhere else now.
        const c = this.clients.getById(sid);
        this.seats.delete(sid);
        this.venue.leave(sid);
        c?.send("notice", { text: "You are playing in another window." });
        c?.leave(CloseCode.CONSENTED);
      }
    }));
  }

  private async identify(client: Client, token: unknown) {
    const sid = client.sessionId;
    const s = this.seats.get(sid);
    if (!s) return;
    const who = await verifyToken(token);
    if (who === "error" || this.seats.get(sid) !== s) return;
    if ((who?.id ?? "") === s.uid) return;
    // Same place as before: signing in never ends a fight.
    const { prof, look, friends, place } = this.venue.seats.get(sid)!;
    await this.remove(sid, 15);
    await this.enter(client, who, look, { friends: [...friends] }, s.uid ? null : prof, place);
  }

  // A profile was changed here: save it and show it.
  private changed(sid: string) {
    const p = this.venue.player(sid);
    if (!p) return;
    const s = this.seats.get(sid);
    if (s) s.dirty = true;
    this.venue.seats.get(sid).place.sendProfile(p);
  }

  // The token must be fresh, for this placement, and (when known) for this account.
  private async rewardFor(client: Client, token: unknown, placement: string) {
    const s = this.seats.get(client.sessionId);
    const r = s && (await verifyReward(token));
    if (!r || r.placement !== placement) return false;
    return !(s.uid && r.userId && r.userId.replace(/^legion_/, "") !== s.uid);
  }

  private async revive(client: Client, token: unknown) {
    if (!(await this.rewardFor(client, token, "revive"))) return client.send("reviveNo", {});
    // Too late (already back on their feet): the stage keeps it for the next knockout.
    if (!this.venue.revive(client.sessionId)) client.send("reviveNo", { owed: true });
  }

  // Rewarded videos: double the Cash of the finished run (once per run), or one extra spin a day.
  private async double(client: Client, token: unknown) {
    const got = (await this.rewardFor(client, token, "double-run")) ? this.venue.doubleRun(client.sessionId) : 0;
    client.send("doubled", { cash: got });
  }
  private async spinAd(client: Client, token: unknown) {
    const p = this.venue.seats.get(client.sessionId);
    const day = Math.floor(Date.now() / 86_400_000);
    // The daily limit is read after the check, or two videos sent together would both count.
    const ok = !!p && (await this.rewardFor(client, token, "extra-spin")) && p.prof.video["spin-day"] !== day;
    if (ok) (p.prof.video["spin-day"] = day), p.prof.spin.extra++, this.changed(client.sessionId);
    client.send("spinAdded", { ok });
  }

  private async video(client: Client, id: string, token: unknown) {
    if (!(await this.rewardFor(client, token, `item-${id}`))) return client.send("videoNo", { id });
    const p = this.venue.seats.get(client.sessionId);
    const r = p && addVideo(p.prof, id);
    if (!r) return client.send("videoNo", { id });
    this.changed(client.sessionId);
    client.send("videoOk", { id, ...r });
  }

  // SIGTERM: Cash and unlocks are saved, so everybody can move on at once. Running fights end here.
  async onBeforeShutdown() {
    this.draining = true;
    void this.lock();
    await this.saveDirty(true);
    this.broadcast("moving", {});
    this.clock.setTimeout(() => void this.disconnect(), 400);
  }

  async onDispose() {
    this.offKnobs?.();
    await this.saveDirty(true);
  }
}
