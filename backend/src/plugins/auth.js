import process from "node:process";
import jwt from "@fastify/jwt";
import fastifyPlugin from "fastify-plugin";
import { httpError } from "../utils/errors.js";

const authPlugin = async (fastify) => {
  const jwtSecret = process.env.JWT_SECRET;

  if (!jwtSecret) {
    throw new Error("JWT_SECRET is required");
  }

  await fastify.register(jwt, { secret: jwtSecret });

  fastify.decorate("authenticate", async (request) => {
    let payload;
    try {
      payload = await request.jwtVerify();
    } catch {
      throw httpError(401, "UNAUTHORIZED", "Authentication required");
    }

    if (!payload.id || !Number.isInteger(payload.auth_epoch)) {
      throw httpError(401, "UNAUTHORIZED", "Authentication required");
    }

    const result = await fastify.pg.query(
      `
        SELECT u.id, u.username, u.role, u.is_active, s.auth_epoch
        FROM users u
        CROSS JOIN system_settings s
        WHERE u.id = $1 AND s.id = 1
      `,
      [payload.id],
    );
    const session = result.rows[0];

    if (
      !session?.is_active ||
      session.auth_epoch !== payload.auth_epoch
    ) {
      throw httpError(401, "SESSION_INVALIDATED", "Your session is no longer valid");
    }

    request.user = {
      id: session.id,
      username: session.username,
      role: session.role,
    };
  });

  fastify.decorate("authorize", (roles) => async (request) => {
    if (!request.user || !roles.includes(request.user.role)) {
      throw httpError(
        403,
        "FORBIDDEN",
        "You do not have permission to perform this action",
      );
    }
  });
};

export default fastifyPlugin(authPlugin, {
  name: "authentication",
});
