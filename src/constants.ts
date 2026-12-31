// The slug the game is registered under on bloxity.io (the client's GAME_SLUG in src/config.js).
export const GAME_SLUG = "fight-100-ragdolls";

// Players per room. The deploy workflow reads this number and sends it as roomSize.
// A test checks that it equals ROOM.maxClients in the shared rules.
export const ROOM_MAX_CLIENTS = 16;

export const MAX_PAYLOAD_BYTES = 16 * 1024;
export const MESSAGES_PER_SECOND = 90; // poses 15, hits and grabs in bursts
export const SAVE_EVERY_MS = 2000; // a changed profile is written at most this often
export const OUTFIT_MAX = 2000;
