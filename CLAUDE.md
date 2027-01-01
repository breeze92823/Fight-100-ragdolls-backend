# Fight 100 Ragdolls: SERVER

Colyseus + MongoDB (TypeScript, ESM, Node 22+). The client is `../Fight-100-ragdolls` (its own git repo). Rules: `../GAME_SPEC.md`; state of the work: `../PROGRESS.md`.

## Commands
`npm start` (tsx watch, port 2567) · `npm run build` · `npm test` (mocha, in-memory database, mocked platform) · `npx tsx test/load.mjs 120` (rules load with 16 automatic players) · `npx tsx test/clients.mjs 40 150 solo tower` (16 real socket clients; seconds, ping, solo or team, map). `/health` is for Legion; `/monitor` and the playground are dev only.

## The server owns the truth
- `src/shared/` is a **copy** of the client's rules. Never edit it here: edit the client's and run `npm run sync:shared` there (a test compares the hash).
- `rooms/GameRoom.ts`: room `game`, at most 16 players (`ROOM_MAX_CLIENTS`, also sent as `roomSize` by the deploy; never send `seatCap`). It wraps one shared `Venue`: the hub (10 steps a second) with its garage doors, and the fights (`Stage`, 15 steps a second). Never move players to another room: invites, parties and chat depend on it. `venue.seats` holds the profiles, `venue.player(id)` the body in the current place. No schema state: everything is messages.
- Client -> server: the names in `PLAY` go to `Venue.message`: `bay`, `start`, `now`, `quit` (garage doors), `go {fight}` and `home` change the place, the rest reaches the place the player is in (`m_*` methods check them); `look`, `identify {token}`, `revive`, `double`, `spinAd`, `video` (video tokens) are handled in the room. Unknown messages are ignored. Prices, damage, counts and Cash are decided here.
- Server -> client: `hello`, `world` (everything, after joining or reconnecting), `s` (binary snapshot, `readSnapshot`), then events (`hit`, `ko`, `atk`, `obj`, `throw`, `hurt`, `out`, `count`, `boss`, `event`, `profile`, ...). See `Stage`.
- Identity: only `verifyToken` (`platform/boxity.ts`) decides who somebody is. No or refused token = guest, never saved. When the platform or the database cannot answer, the join is refused rather than risking a wrong save.
- `db.ts`: one document per account, `{ profile, session }`. The newest connection takes the `session` over; an older one can no longer write. `carriedFrom` moves a guest save into an empty account once.
- A dropped player keeps their place for 120 s in a fight (`ROOM.reconnect`), 20 s in the hub (`reconnectHub`); a reloaded page of the same account goes on in its fight. Counts are not saved: replacing the server ends running fights. SIGTERM: lock, save, `moving`, disconnect.

## Platform (`src/platform/`, all no-ops outside Bloxity hosting)
`events.ts` (knobs; every reward is multiplied by `rewardMul` through `Stage.cash`), `reports.ts` (leaderboards, profile stats, ribbons, video items), `room-reporter.ts` (Open Rooms).
Ribbons and video items are switched off by `APPROVED` until the owner approves `APPROVALS.md` in the client repo. Keys and ids are permanent.

Nothing is ever sold for Gems, Robux or real money. Deploy: `.github/workflows/deploy.yml` (main = prod channel, dev = dev channel). Pushing deploys: ask first.
