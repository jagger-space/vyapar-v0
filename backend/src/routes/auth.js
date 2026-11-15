import { createHash, timingSafeEqual } from "node:crypto";
import process from "node:process";
import bcrypt from "bcrypt";
import { z } from "zod";
import { withTransaction } from "../db/pool.js";
import { httpError } from "../utils/errors.js";

const usernameSchema = z
  .string()
  .trim()
  .min(3)
  .max(50)
  .regex(
    /^[A-Za-z0-9][A-Za-z0-9._@+-]*$/,
    "Use only letters, numbers, and . _ @ + - in the username",
  );

const passwordSchema = z
  .string()
  .min(8)
  .max(72)
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
    message: "Password must be at most 72 bytes",
  });

const loginSchema = z
  .object({
    username: z.string().trim().min(1).max(50),
    password: z.string().min(1).max(200),
  })
  .strict();

const signupSchema = z
  .object({
    username: usernameSchema,
    password: passwordSchema,
    full_name: z.string().trim().min(1).max(100),
  })
  .strict();

const bootstrapAdminSchema = signupSchema
  .extend({
    bootstrap_password: z.string().min(12).max(200),
  })
  .strict();

const changePasswordSchema = z
  .object({
    current_password: z.string().min(1).max(200),
    new_password: passwordSchema,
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

const secretsMatch = (provided, expected) => {
  const providedDigest = createHash("sha256").update(provided).digest();
  const expectedDigest = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedDigest, expectedDigest);
};

const createToken = (fastify, user, authEpoch) =>
  fastify.jwt.sign(
    {
      id: user.id,
      username: user.username,
      role: user.role,
      auth_epoch: authEpoch,
    },
    { expiresIn: "8h" },
  );

const getAuthEpoch = async (fastify) => {
  const result = await fastify.pg.query(
    "SELECT auth_epoch FROM system_settings WHERE id = 1",
  );
  return result.rows[0].auth_epoch;
};

const authRoutes = async (fastify) => {
  fastify.post(
    "/api/auth/login",
    {
      config: { rateLimit: { max: 10, timeWindow: "1 minute" } },
    },
    async (request) => {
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
        throw httpError(
          403,
          "ACCOUNT_PENDING_APPROVAL",
          "This account is waiting for administrator approval",
        );
      }

      const bootstrapSecret = process.env.FIRST_ADMIN_BOOTSTRAP_PASSWORD;
      if (
        user.id === "00000000-0000-4000-8000-000000000001" &&
        user.role === "ADMIN" &&
        bootstrapSecret?.length >= 12
      ) {
        const settingsResult = await fastify.pg.query(
          "SELECT admin_bootstrapped FROM system_settings WHERE id = 1",
        );

        if (!settingsResult.rows[0]?.admin_bootstrapped) {
          throw httpError(
            403,
            "ADMIN_SETUP_REQUIRED",
            "Complete first administrator setup before signing in",
          );
        }
      }

      return {
        token: createToken(fastify, user, await getAuthEpoch(fastify)),
        user: {
          id: user.id,
          username: user.username,
          full_name: user.full_name,
          role: user.role,
        },
      };
    },
  );

  fastify.post(
    "/api/auth/signup",
    {
      config: { rateLimit: { max: 5, timeWindow: "1 hour" } },
    },
    async (request, reply) => {
      const body = signupSchema.parse(request.body);
      const passwordHash = await bcrypt.hash(body.password, 12);

      try {
        const result = await fastify.pg.query(
          `
            INSERT INTO users (
              username,
              password_hash,
              full_name,
              role,
              is_active
            )
            VALUES ($1, $2, $3, 'ASSOCIATE', FALSE)
            RETURNING id, username, full_name, role, is_active, created_at
          `,
          [body.username, passwordHash, body.full_name],
        );

        return reply.status(201).send({
          message: "Account created and awaiting administrator approval",
          user: result.rows[0],
        });
      } catch (error) {
        if (error.code === "23505") {
          throw httpError(409, "USERNAME_EXISTS", "Username already exists");
        }
        throw error;
      }
    },
  );

  fastify.post(
    "/api/auth/bootstrap-admin",
    {
      config: { rateLimit: { max: 5, timeWindow: "1 hour" } },
    },
    async (request, reply) => {
      const body = bootstrapAdminSchema.parse(request.body);
      const configuredSecret = process.env.FIRST_ADMIN_BOOTSTRAP_PASSWORD;

      if (!configuredSecret || configuredSecret.length < 12) {
        throw httpError(
          503,
          "BOOTSTRAP_NOT_CONFIGURED",
          "First administrator setup is not configured",
        );
      }

      if (!secretsMatch(body.bootstrap_password, configuredSecret)) {
        throw httpError(
          403,
          "INVALID_BOOTSTRAP_PASSWORD",
          "The first administrator setup password is invalid",
        );
      }

      const passwordHash = await bcrypt.hash(body.password, 12);

      try {
        const user = await withTransaction(async (client) => {
          const settingsResult = await client.query(
            "SELECT admin_bootstrapped FROM system_settings WHERE id = 1 FOR UPDATE",
          );

          if (settingsResult.rows[0]?.admin_bootstrapped) {
            throw httpError(
              409,
              "ADMIN_ALREADY_BOOTSTRAPPED",
              "The first administrator has already been configured",
            );
          }

          const seededAdminResult = await client.query(
            `
              SELECT id
              FROM users
              WHERE id = '00000000-0000-4000-8000-000000000001'
                AND username = 'admin'
                AND role = 'ADMIN'
              FOR UPDATE
            `,
          );
          let adminResult;

          if (seededAdminResult.rowCount > 0) {
            adminResult = await client.query(
              `
                UPDATE users
                SET
                  username = $1,
                  password_hash = $2,
                  full_name = $3,
                  role = 'ADMIN',
                  is_active = TRUE,
                  updated_at = NOW()
                WHERE id = $4
                RETURNING ${publicUserColumns}
              `,
              [
                body.username,
                passwordHash,
                body.full_name,
                seededAdminResult.rows[0].id,
              ],
            );
          } else {
            const existingAdminResult = await client.query(
              "SELECT 1 FROM users WHERE role = 'ADMIN' AND is_active = TRUE LIMIT 1",
            );

            if (existingAdminResult.rowCount > 0) {
              throw httpError(
                409,
                "ADMIN_ALREADY_CONFIGURED",
                "An administrator account already exists",
              );
            }

            adminResult = await client.query(
              `
                INSERT INTO users (
                  username,
                  password_hash,
                  full_name,
                  role,
                  is_active
                )
                VALUES ($1, $2, $3, 'ADMIN', TRUE)
                RETURNING ${publicUserColumns}
              `,
              [body.username, passwordHash, body.full_name],
            );
          }

          const admin = adminResult.rows[0];
          await client.query(
            `
              UPDATE system_settings
              SET admin_bootstrapped = TRUE, updated_by = $1, updated_at = NOW()
              WHERE id = 1
            `,
            [admin.id],
          );

          return admin;
        });

        return reply.status(201).send({
          token: createToken(fastify, user, await getAuthEpoch(fastify)),
          user: {
            id: user.id,
            username: user.username,
            full_name: user.full_name,
            role: user.role,
          },
        });
      } catch (error) {
        if (error.code === "23505") {
          throw httpError(409, "USERNAME_EXISTS", "Username already exists");
        }
        throw error;
      }
    },
  );

  fastify.put(
    "/api/auth/password",
    { preHandler: fastify.authenticate },
    async (request) => {
      const body = changePasswordSchema.parse(request.body);
      const result = await fastify.pg.query(
        "SELECT password_hash FROM users WHERE id = $1 AND is_active = TRUE",
        [request.user.id],
      );

      if (result.rowCount === 0) {
        throw httpError(404, "USER_NOT_FOUND", "User not found");
      }

      if (!(await bcrypt.compare(body.current_password, result.rows[0].password_hash))) {
        throw httpError(
          401,
          "INVALID_CURRENT_PASSWORD",
          "Current password is incorrect",
        );
      }

      const passwordHash = await bcrypt.hash(body.new_password, 12);
      await fastify.pg.query(
        "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2",
        [passwordHash, request.user.id],
      );

      return { message: "Password changed successfully" };
    },
  );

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
        throw httpError(
          403,
          "ACCOUNT_PENDING_APPROVAL",
          "This account is waiting for administrator approval",
        );
      }

      return { user };
    },
  );
};

export default authRoutes;
