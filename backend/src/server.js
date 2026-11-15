import process from "node:process";
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import postgres from "@fastify/postgres";
import rateLimit from "@fastify/rate-limit";
import dotenv from "dotenv";
import authPlugin from "./plugins/auth.js";
import authRoutes from "./routes/auth.js";
import usersRoutes from "./routes/users.js";
import { errorHandler } from "./utils/errors.js";

dotenv.config();

const databaseUrl = process.env.DATABASE_URL;
const port = Number.parseInt(process.env.PORT ?? "4000", 10);

if (!databaseUrl) {
  throw new Error("DATABASE_URL is required");
}

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("PORT must be a valid TCP port");
}

const app = Fastify({
  logger:
    process.env.NODE_ENV === "production"
      ? true
      : {
          transport: {
            target: "pino-pretty",
            options: { colorize: true, translateTime: "SYS:standard" },
          },
        },
});

app.setErrorHandler(errorHandler);
app.setNotFoundHandler((request, reply) =>
  reply.status(404).send({
    error: {
      code: "NOT_FOUND",
      message: "Route not found",
    },
  }),
);

await app.register(cors, {
  origin: true,
  credentials: true,
});
await app.register(helmet);
await app.register(rateLimit, {
  max: 100,
  timeWindow: "1 minute",
});
await app.register(postgres, { connectionString: databaseUrl });
await app.register(authPlugin);
await app.register(authRoutes);
await app.register(usersRoutes);

app.get("/health", async () => ({ ok: true }));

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
