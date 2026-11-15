import { z } from "zod";
import { pool, withTransaction } from "../db/pool.js";
import { httpError } from "../utils/errors.js";

const categoryIdSchema = z.object({ id: z.uuid() });
const categoryNameSchema = z.string().trim().min(1).max(100);
const categoryDescriptionSchema = z.string().trim().max(1000);

const createCategorySchema = z
  .object({
    name: categoryNameSchema,
    description: categoryDescriptionSchema.optional(),
  })
  .strict();

const updateCategorySchema = z
  .object({
    name: categoryNameSchema.optional(),
    description: categoryDescriptionSchema.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: "At least one field is required",
  });

const categoryColumns = `
  id,
  name,
  description,
  created_at,
  updated_at
`;

const categoryConflict = (error) => {
  if (error.code === "23505") {
    throw httpError(409, "CATEGORY_EXISTS", "Category name already exists");
  }
  throw error;
};

const categoriesRoutes = async (fastify) => {
  const adminOnly = [fastify.authenticate, fastify.authorize(["ADMIN"])];

  fastify.get(
    "/api/categories",
    { preHandler: fastify.authenticate },
    async () => {
      const result = await pool.query(`
        SELECT
          c.id,
          c.name,
          c.description,
          c.created_at,
          c.updated_at,
          COUNT(p.id)::integer AS product_count
        FROM categories c
        LEFT JOIN products p
          ON p.category_id = c.id
          AND p.is_active = TRUE
        GROUP BY c.id
        ORDER BY c.name ASC
      `);

      return { data: result.rows };
    },
  );

  fastify.post(
    "/api/categories",
    { preHandler: adminOnly },
    async (request, reply) => {
      const body = createCategorySchema.parse(request.body);

      try {
        const result = await pool.query(
          `
            INSERT INTO categories (name, description)
            VALUES ($1, $2)
            RETURNING ${categoryColumns}
          `,
          [body.name, body.description ?? null],
        );

        return reply.status(201).send({
          data: { ...result.rows[0], product_count: 0 },
        });
      } catch (error) {
        categoryConflict(error);
      }
    },
  );

  fastify.put(
    "/api/categories/:id",
    { preHandler: adminOnly },
    async (request) => {
      const { id } = categoryIdSchema.parse(request.params);
      const body = updateCategorySchema.parse(request.body);
      const assignments = [];
      const values = [];

      const addAssignment = (column, value) => {
        values.push(value);
        assignments.push(`${column} = $${values.length}`);
      };

      if (body.name !== undefined) {
        addAssignment("name", body.name);
      }
      if (body.description !== undefined) {
        addAssignment("description", body.description);
      }

      values.push(id);

      try {
        const result = await pool.query(
          `
            UPDATE categories
            SET ${assignments.join(", ")}, updated_at = NOW()
            WHERE id = $${values.length}
            RETURNING ${categoryColumns}
          `,
          values,
        );

        if (result.rowCount === 0) {
          throw httpError(404, "CATEGORY_NOT_FOUND", "Category not found");
        }

        return { data: result.rows[0] };
      } catch (error) {
        if (error.isHttpError) {
          throw error;
        }
        categoryConflict(error);
      }
    },
  );

  fastify.delete(
    "/api/categories/:id",
    { preHandler: adminOnly },
    async (request) => {
      const { id } = categoryIdSchema.parse(request.params);

      const deletedCategory = await withTransaction(async (client) => {
        const categoryResult = await client.query(
          `SELECT ${categoryColumns} FROM categories WHERE id = $1 FOR UPDATE`,
          [id],
        );

        if (categoryResult.rowCount === 0) {
          throw httpError(404, "CATEGORY_NOT_FOUND", "Category not found");
        }

        const productsResult = await client.query(
          "SELECT 1 FROM products WHERE category_id = $1 LIMIT 1",
          [id],
        );

        if (productsResult.rowCount > 0) {
          throw httpError(
            409,
            "CATEGORY_NOT_EMPTY",
            "Category cannot be deleted while it contains products",
          );
        }

        await client.query("DELETE FROM categories WHERE id = $1", [id]);
        return categoryResult.rows[0];
      });

      return { data: deletedCategory };
    },
  );
};

export default categoriesRoutes;
