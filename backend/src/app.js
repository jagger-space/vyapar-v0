import { randomUUID } from "node:crypto";
import process from "node:process";
import Fastify from "fastify";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import multipart from "@fastify/multipart";
import postgres from "@fastify/postgres";
import rateLimit from "@fastify/rate-limit";
import authPlugin from "./plugins/auth.js";
import requestIdPlugin from "./plugins/requestId.js";
import { pool } from "./db/pool.js";
import adminRoutes from "./routes/admin.js";
import authRoutes from "./routes/auth.js";
import billsRoutes from "./routes/bills.js";
import categoriesRoutes from "./routes/categories.js";
import insightsRoutes from "./routes/insights.js";
import productsRoutes from "./routes/products.js";
import settingsRoutes from "./routes/settings.js";
import usersRoutes from "./routes/users.js";
import { errorHandler } from "./utils/errors.js";

const developmentLogger = {
  transport: {
    target: "pino-pretty",
    options: { colorize: true, translateTime: "SYS:standard" },
  },
};

export const buildApp = async ({
  databaseUrl = process.env.DATABASE_URL,
  logger = process.env.NODE_ENV === "production" ? true : developmentLogger,
  closeDatabasePool = true,
} = {}) => {
  if (!databaseUrl) throw new Error("DATABASE_URL is required");

  const app = Fastify({
    logger,
    genReqId: () => randomUUID(),
  });

  app.setErrorHandler(errorHandler);
  app.setNotFoundHandler((_request, reply) =>
    reply.status(404).send({ error: { code: "NOT_FOUND" } }),
  );

  await app.register(cors, {
    origin: true,
    credentials: true,
  });
  await app.register(helmet);
  await app.register(requestIdPlugin);
  await app.register(rateLimit, {
    max: 100,
    timeWindow: "1 minute",
  });
  await app.register(multipart, {
    limits: { files: 1, fileSize: 5 * 1024 * 1024 },
  });
  await app.register(postgres, { connectionString: databaseUrl });
  await app.register(authPlugin);
  await app.register(adminRoutes);
  await app.register(authRoutes);
  await app.register(billsRoutes);
  await app.register(categoriesRoutes);
  await app.register(insightsRoutes);
  await app.register(productsRoutes);
  await app.register(settingsRoutes);
  await app.register(usersRoutes);

  if (closeDatabasePool) {
    app.addHook("onClose", async () => {
      await pool.end();
    });
  }

  app.get("/health", async () => ({ ok: true }));

  return app;
};
