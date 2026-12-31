import cors from "cors";
import { defineRoom, defineServer, monitor, playground, WebSocketTransport } from "colyseus";
import { MAX_PAYLOAD_BYTES } from "./constants.js";
import { GameRoom } from "./rooms/GameRoom.js";

const server = defineServer({
  transport: new WebSocketTransport({ maxPayload: MAX_PAYLOAD_BYTES }),
  rooms: {
    // Friends who get a private room of their own never mix with strangers.
    game: defineRoom(GameRoom).filterBy(["private"]),
  },
  express: (app) => {
    app.get("/health", (_req, res) => {
      res.sendStatus(200);
    });
    app.use(cors({ origin: process.env.CLIENT_ORIGIN || "*" }));
    if (process.env.NODE_ENV !== "production") {
      app.use("/monitor", monitor());
      app.use("/", playground());
    }
  },
});
export default server;
