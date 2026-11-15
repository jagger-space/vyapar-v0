import { z } from "zod";
import { pool, withTransaction } from "../db/pool.js";
import { httpError } from "../utils/errors.js";

const productIdSchema = z.object({ id: z.uuid() });
const moneySchema = z.coerce.number().finite().nonnegative();
const skuSchema = z.string().trim().min(1).max(50);
const productNameSchema = z.string().trim().min(1).max(150);
const stockSchema = z.coerce.number().int().nonnegative();

const productQuerySchema = z
  .object({
    search: z.string().trim().max(150).default(""),
    category_id: z.uuid().optional(),
    low_stock: z
      .enum(["true", "false"])
      .default("false")
      .transform((value) => value === "true"),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();

const createProductSchema = z
  .object({
    sku: skuSchema,
    name: productNameSchema,
    category_id: z.uuid(),
    unit_price: moneySchema,
    cost_price: moneySchema,
    stock_qty: stockSchema,
    reorder_level: stockSchema,
  })
  .strict();

const updateProductSchema = z
  .object({
    sku: skuSchema.optional(),
    name: productNameSchema.optional(),
    category_id: z.uuid().optional(),
    unit_price: moneySchema.optional(),
    cost_price: moneySchema.optional(),
    reorder_level: stockSchema.optional(),
  })
  .strict()
  .refine((body) => Object.keys(body).length > 0, {
    message: "At least one field is required",
  });

const stockAdjustmentSchema = z
  .object({
    delta: z.coerce.number().int().refine((value) => value !== 0, {
      message: "Delta must not be zero",
    }),
    note: z.string().trim().min(1).max(500).optional(),
  })
  .strict();

const productColumns = `
  id,
  category_id,
  sku,
  name,
  description,
  unit_price,
  cost_price,
  stock_qty,
  reorder_level,
  is_active,
  created_at,
  updated_at
`;

const productSelect = `
  p.id,
  p.category_id,
  c.name AS category_name,
  p.sku,
  p.name,
  p.description,
  p.unit_price,
  p.cost_price,
  p.stock_qty,
  p.reorder_level,
  p.is_active,
  p.created_at,
  p.updated_at
`;

const mapProductDatabaseError = (error) => {
  if (error.code === "23505") {
    throw httpError(409, "SKU_EXISTS", "Product SKU already exists");
  }
  if (error.code === "23503") {
    throw httpError(404, "CATEGORY_NOT_FOUND", "Category not found");
  }
  throw error;
};

const productsRoutes = async (fastify) => {
  const adminOnly = [fastify.authenticate, fastify.authorize(["ADMIN"])];

  fastify.get(
    "/api/products",
    { preHandler: fastify.authenticate },
    async (request) => {
      const query = productQuerySchema.parse(request.query);
      const conditions = ["p.is_active = TRUE"];
      const values = [];

      const addCondition = (sql, value) => {
        values.push(value);
        conditions.push(sql.replace("?", `$${values.length}`));
      };

      if (query.search) {
        addCondition("(p.name ILIKE ? OR p.sku ILIKE ?)", `%${query.search}%`);
        values.push(`%${query.search}%`);
        conditions[conditions.length - 1] = conditions[
          conditions.length - 1
        ].replace("?", `$${values.length}`);
      }
      if (query.category_id) {
        addCondition("p.category_id = ?", query.category_id);
      }
      if (query.low_stock) {
        conditions.push("p.stock_qty <= p.reorder_level");
      }

      const whereClause = `WHERE ${conditions.join(" AND ")}`;
      const offset = (query.page - 1) * query.limit;
      const dataValues = [...values, query.limit, offset];
      const limitPlaceholder = `$${values.length + 1}`;
      const offsetPlaceholder = `$${values.length + 2}`;

      const [dataResult, countResult] = await Promise.all([
        pool.query(
          `
            SELECT ${productSelect}
            FROM products p
            JOIN categories c ON c.id = p.category_id
            ${whereClause}
            ORDER BY p.name ASC, p.id ASC
            LIMIT ${limitPlaceholder}
            OFFSET ${offsetPlaceholder}
          `,
          dataValues,
        ),
        pool.query(
          `SELECT COUNT(*)::integer AS total FROM products p ${whereClause}`,
          values,
        ),
      ]);

      return {
        data: dataResult.rows,
        meta: {
          total: countResult.rows[0].total,
          page: query.page,
          limit: query.limit,
        },
      };
    },
  );

  fastify.get(
    "/api/products/:id",
    { preHandler: fastify.authenticate },
    async (request) => {
      const { id } = productIdSchema.parse(request.params);
      const result = await pool.query(
        `
          SELECT ${productSelect}
          FROM products p
          JOIN categories c ON c.id = p.category_id
          WHERE p.id = $1 AND p.is_active = TRUE
        `,
        [id],
      );

      if (result.rowCount === 0) {
        throw httpError(404, "PRODUCT_NOT_FOUND", "Product not found");
      }

      return { data: result.rows[0] };
    },
  );

  fastify.post(
    "/api/products",
    { preHandler: adminOnly },
    async (request, reply) => {
      const body = createProductSchema.parse(request.body);

      try {
        const product = await withTransaction(async (client) => {
          const productResult = await client.query(
            `
              INSERT INTO products (
                sku,
                name,
                category_id,
                unit_price,
                cost_price,
                stock_qty,
                reorder_level
              )
              VALUES ($1, $2, $3, $4, $5, $6, $7)
              RETURNING ${productColumns}
            `,
            [
              body.sku,
              body.name,
              body.category_id,
              body.unit_price,
              body.cost_price,
              body.stock_qty,
              body.reorder_level,
            ],
          );
          const createdProduct = productResult.rows[0];

          if (body.stock_qty !== 0) {
            await client.query(
              `
                INSERT INTO inventory_txns (
                  product_id,
                  txn_type,
                  quantity_delta,
                  stock_after,
                  note,
                  created_by
                )
                VALUES ($1, 'ADJUSTMENT', $2, $2, $3, $4)
              `,
              [createdProduct.id, body.stock_qty, "Initial stock", request.user.id],
            );
          }

          return createdProduct;
        });

        return reply.status(201).send({ data: product });
      } catch (error) {
        mapProductDatabaseError(error);
      }
    },
  );

  fastify.put(
    "/api/products/:id",
    { preHandler: adminOnly },
    async (request) => {
      const { id } = productIdSchema.parse(request.params);
      const body = updateProductSchema.parse(request.body);
      const assignments = [];
      const values = [];

      const addAssignment = (column, value) => {
        values.push(value);
        assignments.push(`${column} = $${values.length}`);
      };

      for (const [column, value] of Object.entries(body)) {
        addAssignment(column, value);
      }

      values.push(id);

      try {
        const result = await pool.query(
          `
            UPDATE products
            SET ${assignments.join(", ")}, updated_at = NOW()
            WHERE id = $${values.length} AND is_active = TRUE
            RETURNING ${productColumns}
          `,
          values,
        );

        if (result.rowCount === 0) {
          throw httpError(404, "PRODUCT_NOT_FOUND", "Product not found");
        }

        return { data: result.rows[0] };
      } catch (error) {
        if (error.isHttpError) {
          throw error;
        }
        mapProductDatabaseError(error);
      }
    },
  );

  fastify.patch(
    "/api/products/:id/stock",
    { preHandler: adminOnly },
    async (request) => {
      const { id } = productIdSchema.parse(request.params);
      const body = stockAdjustmentSchema.parse(request.body);

      return withTransaction(async (client) => {
        const currentResult = await client.query(
          `
            SELECT ${productColumns}
            FROM products
            WHERE id = $1 AND is_active = TRUE
            FOR UPDATE
          `,
          [id],
        );

        if (currentResult.rowCount === 0) {
          throw httpError(404, "PRODUCT_NOT_FOUND", "Product not found");
        }

        const resultingStock = currentResult.rows[0].stock_qty + body.delta;

        if (resultingStock < 0) {
          throw httpError(
            409,
            "INSUFFICIENT_STOCK",
            "Stock adjustment would result in negative inventory",
          );
        }

        const productResult = await client.query(
          `
            UPDATE products
            SET stock_qty = $1, updated_at = NOW()
            WHERE id = $2
            RETURNING ${productColumns}
          `,
          [resultingStock, id],
        );

        await client.query(
          `
            INSERT INTO inventory_txns (
              product_id,
              txn_type,
              quantity_delta,
              stock_after,
              note,
              created_by
            )
            VALUES ($1, 'ADJUSTMENT', $2, $3, $4, $5)
          `,
          [id, body.delta, resultingStock, body.note ?? null, request.user.id],
        );

        return { data: productResult.rows[0] };
      });
    },
  );

  fastify.delete(
    "/api/products/:id",
    { preHandler: adminOnly },
    async (request) => {
      const { id } = productIdSchema.parse(request.params);
      const result = await pool.query(
        `
          UPDATE products
          SET is_active = FALSE, updated_at = NOW()
          WHERE id = $1 AND is_active = TRUE
          RETURNING ${productColumns}
        `,
        [id],
      );

      if (result.rowCount === 0) {
        throw httpError(404, "PRODUCT_NOT_FOUND", "Product not found");
      }

      return { data: result.rows[0] };
    },
  );
};

export default productsRoutes;
