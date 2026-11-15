import process from "node:process";
import dotenv from "dotenv";
import { buildApp } from "./app.js";

dotenv.config();

const databaseUrl = process.env.DATABASE_URL;
const port = Number.parseInt(process.env.PORT ?? "4000", 10);

if (!databaseUrl) throw new Error("DATABASE_URL is required");
if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT must be a valid TCP port");
}

const app = await buildApp({ databaseUrl });

const shutdown = async (signal) => {
  app.log.info({ signal }, "Shutting down");
  await app.close();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

try {
  await app.listen({ host: "0.0.0.0", port });
} catch (error) {
  app.log.error(error);
  process.exit(1);
}
