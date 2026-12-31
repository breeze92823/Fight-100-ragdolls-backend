// Everything the server says to Bloxity goes through here. The platform tells us where it lives
// (BLOXITY_* variables, injected by the hosting); prod is only the fallback. Nothing here throws.
import { GAME_SLUG } from "../constants.js";

export const env = {
  api: () => process.env.BLOXITY_API_URL || "https://api.bloxity.io",
  gameId: () => process.env.BLOXITY_GAME_ID || "",
  slug: () => process.env.BLOXITY_GAME_SLUG || GAME_SLUG,
  token: () => process.env.BLOXITY_REPORT_TOKEN || "",
  channel: () => process.env.BLOXITY_CHANNEL || "",
};
// True only on Bloxity hosting: local servers never report anything.
export const hosted = () => !!(env.token() && env.gameId());

export interface Verified {
  id: string;
  name: string;
  outfitKey: string;
  carriedFrom: string[];
}
export interface RewardCheck {
  valid: boolean;
  placement: string;
  userId: string | null;
}

async function json(url: string, init: RequestInit, ms = 8000): Promise<{ status: number; body: any }> {
  const res = await fetch(url, { ...init, signal: AbortSignal.timeout(ms) });
  let body: any = null;
  try {
    body = await res.json();
  } catch {
    // Empty or not JSON.
  }
  return { status: res.status, body };
}

const cleanName = (v: unknown) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, 24) : "");
const ID = /^[A-Za-z0-9_-]{1,64}$/;

let checkToken = async (token: string): Promise<Verified | null> => {
  const { status, body } = await json(`${env.api()}/v1/auth/game-token/verify`, {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify({ gameSlug: env.slug() }),
  });
  if (status !== 200 || !body?.valid || !ID.test(String(body.user?._id ?? ""))) return null;
  return {
    id: String(body.user._id),
    name: cleanName(body.user.displayName) || cleanName(body.user.username) || "Player",
    outfitKey: typeof body.user.outfitKey === "string" ? body.user.outfitKey.slice(0, 2000) : "",
    carriedFrom: Array.isArray(body.carriedFrom) ? body.carriedFrom.filter((x: unknown) => typeof x === "string" && ID.test(x)).slice(0, 5) : [],
  };
};
let checkReward = async (rewardToken: string): Promise<RewardCheck | null> => {
  const { status, body } = await json(`${env.api()}/v1/ads/reward/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ gameSlug: env.slug(), rewardToken }),
  });
  if (status !== 200 || body?.valid !== true) return null;
  return { valid: true, placement: String(body.placement ?? ""), userId: body.userId ? String(body.userId) : null };
};

// Who is this? Only the platform's answer counts; anything else makes the player a guest.
// "error" = the platform could not be asked: the player must retry rather than risk a wrong save.
export async function verifyToken(token: unknown): Promise<Verified | null | "error"> {
  if (typeof token !== "string" || token.length < 8 || token.length > 4096) return null;
  try {
    return await checkToken(token);
  } catch (err) {
    console.warn("[boxity] token check failed", (err as Error).message);
    return "error";
  }
}

const usedRewards = new Set<string>();
export async function verifyReward(rewardToken: unknown): Promise<RewardCheck | null> {
  if (typeof rewardToken !== "string" || rewardToken.length < 8 || rewardToken.length > 4096 || usedRewards.has(rewardToken)) return null;
  usedRewards.add(rewardToken);
  if (usedRewards.size > 5000) usedRewards.delete(usedRewards.values().next().value!);
  try {
    return await checkReward(rewardToken);
  } catch (err) {
    console.warn("[boxity] reward check failed", (err as Error).message);
    usedRewards.delete(rewardToken); // never reached the platform: may be tried again
    return null;
  }
}

// Authorised call to a hosted endpoint: `path` may contain {game}. Null when not hosted or failed.
export async function report(path: string, body?: unknown): Promise<{ status: number; body: any } | null> {
  if (!hosted()) return null;
  try {
    return await json(env.api() + path.replace("{game}", encodeURIComponent(env.gameId())), {
      method: body === undefined ? "GET" : "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${env.token()}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (err) {
    console.warn("[boxity] report failed", path, (err as Error).message);
    return null;
  }
}

// Calls fn until it returns true, every 30 s. Stops on false ("refused, do not ask again").
export function untilDone(fn: () => Promise<boolean | null>) {
  const go = async () => {
    if ((await fn()) === null) setTimeout(go, 30_000).unref();
  };
  void go();
}

export function __mockPlatform(m: { token?: typeof checkToken; reward?: typeof checkReward }) {
  if (m.token) checkToken = m.token;
  if (m.reward) checkReward = m.reward;
}
