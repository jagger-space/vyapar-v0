import bcrypt from "bcrypt";
import { z } from "zod";
import { httpError } from "../utils/errors.js";

const loginSchema = z
  .object({
    username: z.string().trim().min(1).max(50),
    password: z.string().min(1).max(200),
  })
  .strict();

const publicUserColumns = `
  id,
  username,
  full_name,
  role,
  is_active,
  created_at,
  updated_at
`;

const authRoutes = async (fastify) => {
  fastify.post("/api/auth/login", async (request) => {
    const { username, password } = loginSchema.parse(request.body);
    const result = await fastify.pg.query(
      `
        SELECT id, username, password_hash, full_name, role, is_active
        FROM users
        WHERE username = $1
      `,
      [username],
    );
    const user = result.rows[0];

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw httpError(401, "INVALID_CREDENTIALS", "Invalid username or password");
    }

    if (!user.is_active) {
      throw httpError(403, "ACCOUNT_INACTIVE", "This account is inactive");
    }

    const token = fastify.jwt.sign(
      {
        id: user.id,
        username: user.username,
        role: user.role,
      },
      { expiresIn: "8h" },
    );

    return {
      token,
      user: {
        id: user.id,
        username: user.username,
        full_name: user.full_name,
        role: user.role,
      },
    };
  });

  fastify.get(
    "/api/auth/me",
    { preHandler: fastify.authenticate },
    async (request) => {
      const result = await fastify.pg.query(
        `SELECT ${publicUserColumns} FROM users WHERE id = $1`,
        [request.user.id],
      );
      const user = result.rows[0];

      if (!user) {
        throw httpError(404, "USER_NOT_FOUND", "User not found");
      }

      if (!user.is_active) {
        throw httpError(403, "ACCOUNT_INACTIVE", "This account is inactive");
      }

      return { user };
    },
  );
};

export default authRoutes;
