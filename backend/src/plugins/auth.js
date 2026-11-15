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
    try {
      const payload = await request.jwtVerify();

      if (!payload.id || !payload.username || !payload.role) {
        throw new Error("Token payload is incomplete");
      }

      request.user = {
        id: payload.id,
        username: payload.username,
        role: payload.role,
      };
    } catch {
      throw httpError(401, "UNAUTHORIZED", "Authentication required");
    }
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
