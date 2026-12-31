import { createApp } from "./app.js";

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "0.0.0.0";

const { server, setReady } = createApp();

server.listen(PORT, HOST, () => {
  console.log(JSON.stringify({ level: "info", msg: "server_started", host: HOST, port: PORT }));
});

function shutdown(signal) {
  console.log(JSON.stringify({ level: "info", msg: "shutdown_initiated", signal }));
  setReady(false);
  server.close(() => {
    console.log(JSON.stringify({ level: "info", msg: "server_closed" }));
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
