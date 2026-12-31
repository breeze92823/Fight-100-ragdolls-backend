import { listen } from "@colyseus/tools";
import app from "./app.config.js";
import { connectDb } from "./db.js";
import { installEvents } from "./platform/events.js";
import { flushReports, installReports } from "./platform/reports.js";
import { installRoomReporter } from "./platform/room-reporter.js";

await connectDb();
const server = await listen(app);

// All of these do nothing outside Bloxity hosting.
installRoomReporter();
installReports();
installEvents();
server.onShutdown(() => flushReports());
