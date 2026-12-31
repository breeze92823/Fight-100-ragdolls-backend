// Bloxity events: we declare which knobs may change (each with a range the game handles) and follow
// the values. Every reward from play goes through economy.reward(), which gets rewardMul().
import { env, hosted, report, untilDone } from "./boxity.js";

export const KNOBS = [
  { key: "cashMultiplier", kind: "multiplier", group: "reward", role: "coins", label: "Cash", describe: "Multiplies all Cash earned from knockouts, bosses, challenges and tricks.", min: 1, max: 3, step: 0.5, tags: ["generous", "any", "weekend"], visible: true },
  { key: "launchPower", kind: "number", group: "chaos", label: "Launch power", describe: "How far ragdolls fly when they are hit. 2 = twice as far.", min: 0.5, max: 2.5, step: 0.25, default: 1, tags: ["chaotic", "any"], visible: true },
  { key: "gravity", kind: "number", group: "chaos", role: "gravity", label: "Gravity", describe: "How fast ragdolls and objects fall. Lower = moon party.", min: 0.4, max: 1.5, step: 0.1, default: 1, tags: ["chaotic", "space"], visible: true },
  { key: "gooColor", kind: "color", group: "look", label: "Goo colour", describe: "Colour of every goo splash and stain.", default: "#a24bf0", tags: ["any", "spooky", "festive"], visible: true },
  { key: "weather", kind: "choice", group: "look", role: "weather", label: "Party confetti", describe: "Particles falling through the restaurant.", choices: ["none", "confetti", "snow", "petals"], default: "none", tags: ["festive", "winter", "any"], visible: false },
  { key: "lightTint", kind: "color", group: "look", role: "lightTint", label: "Light colour", describe: "Tints the light in every room.", default: "#ffffff", tags: ["any", "festive"], visible: false },
] as const;

type Knobs = Record<string, number | string>;
const defaults = (): Knobs => Object.fromEntries(KNOBS.map((k) => [k.key, "default" in k ? k.default : 1]));
let values = defaults();
let version = "";
let live: { id: string; name: string; emoji: string; endsAt: unknown }[] = [];
const listeners = new Set<() => void>();

// A value outside what we declared falls back to the default.
export function cleanKnobs(raw: Record<string, unknown> | null | undefined): Knobs {
  const out = defaults();
  for (const k of KNOBS) {
    const v = raw?.[k.key];
    if (k.kind === "choice") {
      if ((k.choices as readonly unknown[]).includes(v)) out[k.key] = v as string;
    } else if (k.kind === "color") {
      if (typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v)) out[k.key] = v;
    } else if (typeof v === "number" && v >= k.min && v <= k.max) out[k.key] = v;
  }
  return out;
}
export const knobValues = () => values;
export const liveEvents = () => live;
export const rewardMul = () => Number(values.cashMultiplier) || 1;
export const onKnobsChange = (fn: () => void) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export function __setKnobs(raw: Record<string, unknown>) {
  values = cleanKnobs(raw);
  for (const fn of listeners) fn();
}

export function installEvents() {
  if (!hosted()) return;
  untilDone(async () => {
    const r = await report("/v1/game-events/hosted/{game}/declare", { gameSlug: env.slug(), knobs: KNOBS });
    if (r && r.status < 300) {
      if (r.body?.rejected?.length) console.warn("[events] knobs refused", JSON.stringify(r.body.rejected));
      return true;
    }
    return r && (r.status === 401 || r.status === 403) ? false : null;
  });
  const poll = async () => {
    const r = await report(`/v1/game-events/hosted/{game}/active?gameSlug=${encodeURIComponent(env.slug())}`);
    let wait = 60;
    if (r && r.status < 300 && r.body) {
      wait = Math.max(15, Number(r.body.pollSeconds) || 60);
      if (r.body.version !== version) {
        version = r.body.version;
        live = Array.isArray(r.body.events) ? r.body.events : [];
        __setKnobs(r.body.knobs);
      }
    }
    setTimeout(poll, wait * 1000).unref();
  };
  void poll();
}
