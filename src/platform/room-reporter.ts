// Bloxity cross-pod room directory: pushes this pod's live rooms to the matchmaker every ~2 s so
// "Open Rooms", friend joins and join-by-id work across pods. No-op outside Bloxity hosting.
import { matchMaker } from "colyseus";

export function installRoomReporter(): void {
  const base = process.env.MATCHMAKER_REPORT_URL;
  const token = process.env.BLOXITY_REPORT_TOKEN;
  const gameId = process.env.BLOXITY_GAME_ID;
  const podName = process.env.POD_NAME || process.env.HOSTNAME || "";
  if (!base || !token || !gameId) return;
  const url = `${base.replace(/\/$/, "")}/${gameId}/rooms`;
  const tick = async (): Promise<void> => {
    try {
      const listings = await matchMaker.query({});
      const rooms = listings.map((l: any) => ({
        colyseusRoomId: l.roomId,
        name: l.name || undefined,
        clients: l.clients ?? 0,
        maxClients: l.maxClients ?? 0,
        locked: !!l.locked,
        private: !!l.private,
        started: !!l.metadata?.started,
        metadata: l.metadata || undefined,
      }));
      await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
        body: JSON.stringify({ podName, players: rooms.reduce((n, r) => n + r.clients, 0), rooms }),
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      // Best effort: the directory tolerates gaps.
    }
  };
  setInterval(() => void tick(), 2000).unref();
  void tick();
}
