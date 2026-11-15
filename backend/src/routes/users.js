import bcrypt from "bcrypt";
import { z } from "zod";
import { httpError } from "../utils/errors.js";

const roleSchema = z.enum(["ADMIN", "ASSOCIATE"]);
const userIdSchema = z.object({ id: z.uuid() });
const passwordSchema = z
  .string()
  .min(8)
  .max(72)
  .refine((password) => Buffer.byteLength(password, "utf8") <= 72, {
    message: "Password must be at most 72 bytes",
  });

const createUserSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3)
      .max(50)
      .regex(
        /^[A-Za-z0-9][A-Za-z0-9._@+-]*$/,
        "Use only letters, numbers, and . _ @ + - in the username",
      ),
    password: passwordSchema,
    full_name: z.string().trim().min(1).max(100),
    role: roleSchema,
  })
  .strict();

const updateUserSchema = z
  .object({
    full_name: z.string().trim().min(1).max(100).optional(),
    role: roleSchema.optional(),
    is_active: z.boolean().optional(),
    password: passwordSchema.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: "At least one field is required",
  });

const publicUserColumns = `
  id,
  username,
  full_name,
  role,
  is_active,
  created_at,
  updated_at
`;

const usersRoutes = async (fastify) => {
  const adminOnly = [fastify.authenticate, fastify.authorize(["ADMIN"])];

  fastify.get(
    "/api/users",
    { preHandler: adminOnly },
    async () => {
      const result = await fastify.pg.query(
        `SELECT ${publicUserColumns} FROM users ORDER BY username ASC`,
      );
      return { users: result.rows };
    },
  );

  fastify.post(
    "/api/users",
    { preHandler: adminOnly },
    async (request, reply) => {
      const body = createUserSchema.parse(request.body);
      const passwordHash = await bcrypt.hash(body.password, 12);

      try {
        const result = await fastify.pg.query(
          `
            INSERT INTO users (username, password_hash, full_name, role)
            VALUES ($1, $2, $3, $4)
            RETURNING ${publicUserColumns}
          `,
          [body.username, passwordHash, body.full_name, body.role],
        );

        return reply.status(201).send({ user: result.rows[0] });
      } catch (error) {
        if (error.code === "23505") {
          throw httpError(409, "USERNAME_EXISTS", "Username already exists");
        }
        throw error;
      }
    },
  );

  fastify.put(
    "/api/users/:id",
    { preHandler: adminOnly },
    async (request) => {
      const { id } = userIdSchema.parse(request.params);
      const body = updateUserSchema.parse(request.body);
      const assignments = [];
      const values = [];

      const addAssignment = (column, value) => {
        values.push(value);
        assignments.push(`${column} = $${values.length}`);
      };

      if (body.full_name !== undefined) {
        addAssignment("full_name", body.full_name);
      }
      if (body.role !== undefined) {
        addAssignment("role", body.role);
      }
      if (body.is_active !== undefined) {
        addAssignment("is_active", body.is_active);
      }
      if (body.password !== undefined) {
        addAssignment("password_hash", await bcrypt.hash(body.password, 12));
      }

      values.push(id);
      const result = await fastify.pg.query(
        `
          UPDATE users
          SET ${assignments.join(", ")}, updated_at = NOW()
          WHERE id = $${values.length}
          RETURNING ${publicUserColumns}
        `,
        values,
      );

      if (result.rowCount === 0) {
        throw httpError(404, "USER_NOT_FOUND", "User not found");
      }

      return { user: result.rows[0] };
    },
  );

  fastify.delete(
    "/api/users/:id",
    { preHandler: adminOnly },
    async (request) => {
      const { id } = userIdSchema.parse(request.params);

      if (id === request.user.id) {
        throw httpError(
          403,
          "SELF_DELETE_FORBIDDEN",
          "You cannot delete your own account",
        );
      }

      const result = await fastify.pg.query(
        `
          DELETE FROM users
          WHERE id = $1
          RETURNING ${publicUserColumns}
        `,
        [id],
      );

      if (result.rowCount === 0) {
        throw httpError(404, "USER_NOT_FOUND", "User not found");
      }

      request.log.warn(
        { actorId: request.user.id, deletedUserId: id },
        "Administrator permanently deleted a user",
      );

      return { user: result.rows[0] };
    },
  );
};

export default usersRoutes;
