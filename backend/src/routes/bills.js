import { z } from "zod";
import { pool, withTransaction } from "../db/pool.js";
import { createBillVerificationCode, verifyBillVerificationCode } from "../utils/billSignature.js";
import { httpError } from "../utils/errors.js";

const billIdSchema = z.object({ id: z.uuid() });
const paymentStatusSchema = z.enum(["PAID", "UNPAID", "PARTIALLY_PAID"]);

const createBillSchema = z
  .object({
    customer_name: z.string().trim().min(1).max(100).optional(),
    customer_phone: z.string().trim().min(1).max(30).optional(),
    discount_percent: z.number().finite().min(0).max(100).default(0),
    tax_percent: z.number().finite().min(0).max(100).default(0),
    payment_status: paymentStatusSchema.default("PAID"),
    amount_paid: z.number().finite().nonnegative().optional(),
    items: z
      .array(
        z
          .object({
            product_id: z.uuid(),
            quantity: z.number().int().positive(),
          })
          .strict(),
      )
      .min(1)
      .max(100),
  })
  .strict();

const listBillsQuerySchema = z
  .object({
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    associate_id: z.uuid().optional(),
    payment_status: paymentStatusSchema.optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "The from date must be on or before the to date",
  });

const updatePaymentSchema = z
  .object({
    payment_status: paymentStatusSchema,
    amount_paid: z.number().finite().nonnegative().optional(),
  })
  .strict();

const verifyBillSchema = z
  .object({
    code: z.string().trim().min(20).max(256),
  })
  .strict();

const verificationHistoryQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict()
  .refine((query) => !query.from || !query.to || query.from <= query.to, {
    message: "The from date must be on or before the to date",
  });

const billColumns = `
  b.id,
  b.bill_number,
  b.customer_name,
  b.customer_phone,
  b.subtotal,
  b.discount_amount,
  b.discount_percent,
  b.tax_amount,
  b.total_amount,
  b.total_cost,
  b.payment_method,
  b.payment_status,
  b.amount_paid,
  b.status,
  b.associate_id,
  b.verification_token,
  u.full_name AS associate_full_name,
  u.username AS associate_username,
  b.created_at,
  b.updated_at
`;

const billItemColumns = `
  id,
  bill_id,
  product_id,
  product_name_snapshot,
  quantity,
  unit_price,
  cost_price_snapshot,
  line_total,
  created_at
`;

const toCents = (value) => Math.round(Number(value) * 100);
const fromCents = (value) => (value / 100).toFixed(2);

const presentBill = (bill) => {
  const { verification_token: verificationToken, ...data } = bill;
  return {
    ...data,
    verification_code: createBillVerificationCode(verificationToken),
  };
};

const paymentAmountCents = (status, amountPaid, totalCents) => {
  if (status === "PAID") return totalCents;
  if (status === "UNPAID") return 0;

  const amountCents = toCents(amountPaid ?? 0);
  if (amountCents <= 0 || amountCents >= totalCents) {
    throw httpError(
      400,
      "INVALID_PARTIAL_PAYMENT",
      "A partial payment must be greater than zero and less than the bill total",
    );
  }
  return amountCents;
};

const aggregateItems = (items) => {
  const quantities = new Map();

  for (const item of items) {
    quantities.set(
      item.product_id,
      (quantities.get(item.product_id) ?? 0) + item.quantity,
    );
  }

  return [...quantities.entries()]
    .map(([product_id, quantity]) => ({ product_id, quantity }))
    .sort((left, right) => left.product_id.localeCompare(right.product_id));
};

const loadBill = async (queryable, id) => {
  const billResult = await queryable.query(
    `
      SELECT ${billColumns}
      FROM bills b
      LEFT JOIN users u ON u.id = b.associate_id
      WHERE b.id = $1
    `,
    [id],
  );

  if (billResult.rowCount === 0) {
    return null;
  }

  const itemsResult = await queryable.query(
    `
      SELECT ${billItemColumns}
      FROM bill_items
      WHERE bill_id = $1
      ORDER BY created_at ASC, id ASC
    `,
    [id],
  );

  return presentBill({ ...billResult.rows[0], items: itemsResult.rows });
};

const insufficientStockError = (productId, available) =>
  httpError(409, "INSUFFICIENT_STOCK", "Insufficient product stock", {
    product_id: productId,
    available,
  });

const billsRoutes = async (fastify) => {
  fastify.post(
    "/api/bills",
    { preHandler: fastify.authenticate },
    async (request, reply) => {
      const body = createBillSchema.parse(request.body);
      const requestedItems = aggregateItems(body.items);

      const bill = await withTransaction(async (client) => {
        const lines = [];

        for (const item of requestedItems) {
          const productResult = await client.query(
            `
              SELECT id, name, unit_price, cost_price, stock_qty, is_active
              FROM products
              WHERE id = $1
              FOR UPDATE
            `,
            [item.product_id],
          );
          const product = productResult.rows[0];

          if (!product || !product.is_active) {
            throw insufficientStockError(item.product_id, 0);
          }

          if (product.stock_qty < item.quantity) {
            throw insufficientStockError(item.product_id, product.stock_qty);
          }

          const unitPriceCents = toCents(product.unit_price);
          const costPriceCents = toCents(product.cost_price);

          lines.push({
            ...item,
            product_name_snapshot: product.name,
            unit_price: fromCents(unitPriceCents),
            cost_price_snapshot: fromCents(costPriceCents),
            line_total: fromCents(unitPriceCents * item.quantity),
            lineTotalCents: unitPriceCents * item.quantity,
            lineCostCents: costPriceCents * item.quantity,
          });
        }

        const subtotalCents = lines.reduce(
          (total, line) => total + line.lineTotalCents,
          0,
        );
        const discountBasisPoints = Math.round(body.discount_percent * 100);
        const discountCents = Math.round(
          (subtotalCents * discountBasisPoints) / 10_000,
        );

        const taxableCents = subtotalCents - discountCents;
        const taxCents = Math.round((taxableCents * body.tax_percent) / 100);
        const totalCents = taxableCents + taxCents;
        const totalCostCents = lines.reduce(
          (total, line) => total + line.lineCostCents,
          0,
        );
        const amountPaidCents = paymentAmountCents(
          body.payment_status,
          body.amount_paid,
          totalCents,
        );

        await client.query(
          "SELECT pg_advisory_xact_lock(hashtext('bills:' || CURRENT_DATE::text))",
        );
        const counterResult = await client.query(`
          SELECT
            TO_CHAR(CURRENT_DATE, 'YYYYMMDD') AS date_part,
            (COUNT(*) + 1)::integer AS next_counter
          FROM bills
          WHERE created_at >= CURRENT_DATE
            AND created_at < CURRENT_DATE + INTERVAL '1 day'
        `);
        const { date_part: datePart, next_counter: nextCounter } =
          counterResult.rows[0];
        const billNumber = `INV-${datePart}-${String(nextCounter).padStart(4, "0")}`;

        const billResult = await client.query(
          `
            INSERT INTO bills (
              bill_number,
              customer_name,
              customer_phone,
              subtotal,
              tax_amount,
              discount_amount,
              discount_percent,
              total_amount,
              total_cost,
              payment_method,
              payment_status,
              amount_paid,
              status,
              associate_id
            )
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'CASH', $10, $11, 'COMPLETED', $12)
            RETURNING id
          `,
          [
            billNumber,
            body.customer_name ?? null,
            body.customer_phone ?? null,
            fromCents(subtotalCents),
            fromCents(taxCents),
            fromCents(discountCents),
            (discountBasisPoints / 100).toFixed(2),
            fromCents(totalCents),
            fromCents(totalCostCents),
            body.payment_status,
            fromCents(amountPaidCents),
            request.user.id,
          ],
        );
        const billId = billResult.rows[0].id;

        for (const line of lines) {
          await client.query(
            `
              INSERT INTO bill_items (
                bill_id,
                product_id,
                product_name_snapshot,
                quantity,
                unit_price,
                cost_price_snapshot,
                line_total
              )
              VALUES ($1, $2, $3, $4, $5, $6, $7)
            `,
            [
              billId,
              line.product_id,
              line.product_name_snapshot,
              line.quantity,
              line.unit_price,
              line.cost_price_snapshot,
              line.line_total,
            ],
          );

          const stockResult = await client.query(
            `
              UPDATE products
              SET stock_qty = stock_qty - $1, updated_at = NOW()
              WHERE id = $2
              RETURNING stock_qty
            `,
            [line.quantity, line.product_id],
          );

          await client.query(
            `
              INSERT INTO inventory_txns (
                product_id,
                bill_id,
                txn_type,
                quantity_delta,
                stock_after,
                note,
                created_by
              )
              VALUES ($1, $2, 'SALE', $3, $4, $5, $6)
            `,
            [
              line.product_id,
              billId,
              -line.quantity,
              stockResult.rows[0].stock_qty,
              `Sale ${billNumber}`,
              request.user.id,
            ],
          );
        }

        return loadBill(client, billId);
      });

      return reply.status(201).send({ data: bill });
    },
  );

  fastify.get(
    "/api/bills",
    { preHandler: fastify.authenticate },
    async (request) => {
      const query = listBillsQuerySchema.parse(request.query);
      const conditions = [];
      const values = [];

      const addCondition = (sql, value) => {
        values.push(value);
        conditions.push(sql.replace("?", `$${values.length}`));
      };

      if (request.user.role === "ASSOCIATE") {
        addCondition("b.associate_id = ?", request.user.id);
      } else if (query.associate_id) {
        addCondition("b.associate_id = ?", query.associate_id);
      }
      if (query.from) {
        addCondition("b.created_at >= ?::date", query.from);
      }
      if (query.to) {
        addCondition("b.created_at < (?::date + INTERVAL '1 day')", query.to);
      }
      if (query.payment_status) {
        addCondition("b.payment_status = ?", query.payment_status);
      }

      const whereClause =
        conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const offset = (query.page - 1) * query.limit;
      const dataValues = [...values, query.limit, offset];

      const [billsResult, countResult] = await Promise.all([
        pool.query(
          `
            SELECT ${billColumns}
            FROM bills b
            LEFT JOIN users u ON u.id = b.associate_id
            ${whereClause}
            ORDER BY b.created_at DESC, b.id DESC
            LIMIT $${values.length + 1}
            OFFSET $${values.length + 2}
          `,
          dataValues,
        ),
        pool.query(
          `SELECT COUNT(*)::integer AS total FROM bills b ${whereClause}`,
          values,
        ),
      ]);

      const billIds = billsResult.rows.map((bill) => bill.id);
      const itemsByBillId = new Map();

      if (billIds.length > 0) {
        const itemsResult = await pool.query(
          `
            SELECT ${billItemColumns}
            FROM bill_items
            WHERE bill_id = ANY($1::uuid[])
            ORDER BY created_at ASC, id ASC
          `,
          [billIds],
        );

        for (const item of itemsResult.rows) {
          const items = itemsByBillId.get(item.bill_id) ?? [];
          items.push(item);
          itemsByBillId.set(item.bill_id, items);
        }
      }

      return {
        data: billsResult.rows.map((bill) => ({
          ...presentBill(bill),
          items: itemsByBillId.get(bill.id) ?? [],
        })),
        meta: {
          total: countResult.rows[0].total,
          page: query.page,
          limit: query.limit,
        },
      };
    },
  );

  fastify.post(
    "/api/bills/verify",
    { preHandler: fastify.authenticate },
    async (request) => {
      const { code } = verifyBillSchema.parse(request.body);
      const verificationToken = verifyBillVerificationCode(code);

      if (!verificationToken) {
        throw httpError(
          400,
          "INVALID_BILL_SIGNATURE",
          "This QR code is not a valid SpareOX bill signature",
        );
      }

      const result = await withTransaction(async (client) => {
        const billResult = await client.query(
          `
            SELECT
              b.id,
              b.bill_number,
              b.customer_name,
              b.subtotal,
              b.discount_amount,
              b.discount_percent,
              b.tax_amount,
              b.total_amount,
              b.payment_status,
              b.amount_paid,
              b.status,
              b.created_at,
              u.full_name AS associate_full_name,
              u.username AS associate_username
            FROM bills b
            LEFT JOIN users u ON u.id = b.associate_id
            WHERE b.verification_token = $1
            FOR UPDATE OF b
          `,
          [verificationToken],
        );
        const bill = billResult.rows[0];

        if (!bill) {
          throw httpError(
            404,
            "SIGNED_BILL_NOT_FOUND",
            "The signed bill no longer exists in this system",
          );
        }

        const previousResult = await client.query(
          `
            SELECT
              COUNT(*)::integer AS verification_count,
              MIN(bv.verified_at) AS first_verified_at,
              MAX(bv.verified_at) AS last_verified_at,
              (ARRAY_AGG(COALESCE(u.full_name, 'Deleted user') ORDER BY bv.verified_at DESC))[1] AS last_verified_by
            FROM bill_verifications bv
            LEFT JOIN users u ON u.id = bv.verified_by
            WHERE bv.bill_id = $1
          `,
          [bill.id],
        );
        const previous = previousResult.rows[0];

        const verificationResult = await client.query(
          `
            INSERT INTO bill_verifications (
              bill_id,
              verified_by,
              verifier_role,
              request_id
            )
            VALUES ($1, $2, $3, $4)
            RETURNING verified_at
          `,
          [bill.id, request.user.id, request.user.role, request.id],
        );

        const itemsResult = await client.query(
          `
            SELECT product_name_snapshot, quantity, unit_price, line_total
            FROM bill_items
            WHERE bill_id = $1
            ORDER BY created_at ASC, id ASC
          `,
          [bill.id],
        );

        const priorCount = previous.verification_count;
        return {
          authentic: true,
          possible_duplicate: priorCount > 0,
          verification_count: priorCount + 1,
          verified_at: verificationResult.rows[0].verified_at,
          verified_by: {
            id: request.user.id,
            username: request.user.username,
            role: request.user.role,
          },
          previous_verification:
            priorCount > 0
              ? {
                  first_verified_at: previous.first_verified_at,
                  last_verified_at: previous.last_verified_at,
                  last_verified_by: previous.last_verified_by,
                }
              : null,
          bill: {
            ...bill,
            items: itemsResult.rows,
          },
        };
      });

      request.log.info(
        {
          actorId: request.user.id,
          billId: result.bill.id,
          verificationCount: result.verification_count,
          possibleDuplicate: result.possible_duplicate,
        },
        "Signed bill QR verified",
      );

      return { data: result };
    },
  );

  fastify.get(
    "/api/bills/verifications",
    {
      preHandler: [fastify.authenticate, fastify.authorize(["ADMIN"])],
    },
    async (request) => {
      const query = verificationHistoryQuerySchema.parse(request.query);
      const conditions = [];
      const values = [];

      const addCondition = (sql, value) => {
        values.push(value);
        conditions.push(sql.replaceAll("?", `$${values.length}`));
      };

      if (query.search) {
        addCondition(
          "(b.bill_number ILIKE '%' || ? || '%' OR COALESCE(u.full_name, '') ILIKE '%' || ? || '%' OR COALESCE(u.username, '') ILIKE '%' || ? || '%')",
          query.search,
        );
      }
      if (query.from) {
        addCondition("v.verified_at >= ?::date", query.from);
      }
      if (query.to) {
        addCondition("v.verified_at < (?::date + INTERVAL '1 day')", query.to);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      const offset = (query.page - 1) * query.limit;
      const dataValues = [...values, query.limit, offset];

      const [historyResult, countResult] = await Promise.all([
        pool.query(
          `
            WITH ranked_verifications AS (
              SELECT
                bv.*,
                ROW_NUMBER() OVER (
                  PARTITION BY bv.bill_id
                  ORDER BY bv.verified_at ASC, bv.id ASC
                )::integer AS scan_number,
                COUNT(*) OVER (PARTITION BY bv.bill_id)::integer AS bill_verification_count
              FROM bill_verifications bv
            )
            SELECT
              v.id,
              v.bill_id,
              b.bill_number,
              b.total_amount,
              b.status AS bill_status,
              b.payment_status,
              v.scan_number,
              v.bill_verification_count,
              v.verified_at,
              v.verified_by AS verified_by_id,
              COALESCE(u.full_name, 'Deleted user') AS verifier_full_name,
              u.username AS verifier_username,
              v.verifier_role
            FROM ranked_verifications v
            JOIN bills b ON b.id = v.bill_id
            LEFT JOIN users u ON u.id = v.verified_by
            ${whereClause}
            ORDER BY v.verified_at DESC, v.id DESC
            LIMIT $${values.length + 1}
            OFFSET $${values.length + 2}
          `,
          dataValues,
        ),
        pool.query(
          `
            SELECT COUNT(*)::integer AS total
            FROM bill_verifications v
            JOIN bills b ON b.id = v.bill_id
            LEFT JOIN users u ON u.id = v.verified_by
            ${whereClause}
          `,
          values,
        ),
      ]);

      return {
        data: historyResult.rows,
        meta: {
          total: countResult.rows[0].total,
          page: query.page,
          limit: query.limit,
        },
      };
    },
  );

  fastify.get(
    "/api/bills/:id",
    { preHandler: fastify.authenticate },
    async (request) => {
      const { id } = billIdSchema.parse(request.params);
      const bill = await loadBill(pool, id);

      if (!bill) {
        throw httpError(404, "BILL_NOT_FOUND", "Bill not found");
      }

      if (
        request.user.role === "ASSOCIATE" &&
        bill.associate_id !== request.user.id
      ) {
        throw httpError(403, "FORBIDDEN", "You cannot access this bill");
      }

      return { data: bill };
    },
  );

  fastify.patch(
    "/api/bills/:id/payment",
    { preHandler: fastify.authenticate },
    async (request) => {
      const { id } = billIdSchema.parse(request.params);
      const body = updatePaymentSchema.parse(request.body);

      const bill = await withTransaction(async (client) => {
        const result = await client.query(
          `
            SELECT id, associate_id, status, total_amount
            FROM bills
            WHERE id = $1
            FOR UPDATE
          `,
          [id],
        );
        const currentBill = result.rows[0];

        if (!currentBill) {
          throw httpError(404, "BILL_NOT_FOUND", "Bill not found");
        }
        if (
          request.user.role === "ASSOCIATE" &&
          currentBill.associate_id !== request.user.id
        ) {
          throw httpError(403, "FORBIDDEN", "You cannot update this bill");
        }
        if (currentBill.status === "VOID") {
          throw httpError(409, "BILL_VOID", "A void bill cannot receive payment");
        }

        const amountPaidCents = paymentAmountCents(
          body.payment_status,
          body.amount_paid,
          toCents(currentBill.total_amount),
        );
        await client.query(
          `
            UPDATE bills
            SET payment_status = $1, amount_paid = $2, updated_at = NOW()
            WHERE id = $3
          `,
          [body.payment_status, fromCents(amountPaidCents), id],
        );

        return loadBill(client, id);
      });

      return { data: bill };
    },
  );

  fastify.post(
    "/api/bills/:id/void",
    {
      preHandler: [fastify.authenticate, fastify.authorize(["ADMIN"])],
    },
    async (request) => {
      const { id } = billIdSchema.parse(request.params);

      const bill = await withTransaction(async (client) => {
        const billResult = await client.query(
          "SELECT id, bill_number, status FROM bills WHERE id = $1 FOR UPDATE",
          [id],
        );
        const currentBill = billResult.rows[0];

        if (!currentBill) {
          throw httpError(404, "BILL_NOT_FOUND", "Bill not found");
        }

        if (currentBill.status === "VOID") {
          throw httpError(409, "BILL_ALREADY_VOID", "Bill is already void");
        }

        const itemsResult = await client.query(
          `
            SELECT product_id, quantity
            FROM bill_items
            WHERE bill_id = $1 AND product_id IS NOT NULL
            ORDER BY product_id ASC
          `,
          [id],
        );

        await client.query(
          "UPDATE bills SET status = 'VOID', payment_status = 'UNPAID', amount_paid = 0, updated_at = NOW() WHERE id = $1",
          [id],
        );

        for (const item of itemsResult.rows) {
          const stockResult = await client.query(
            `
              UPDATE products
              SET stock_qty = stock_qty + $1, updated_at = NOW()
              WHERE id = $2
              RETURNING stock_qty
            `,
            [item.quantity, item.product_id],
          );

          if (stockResult.rowCount === 0) continue;

          await client.query(
            `
              INSERT INTO inventory_txns (
                product_id,
                bill_id,
                txn_type,
                quantity_delta,
                stock_after,
                note,
                created_by
              )
              VALUES ($1, $2, 'RETURN', $3, $4, $5, $6)
            `,
            [
              item.product_id,
              id,
              item.quantity,
              stockResult.rows[0].stock_qty,
              `Void ${currentBill.bill_number}`,
              request.user.id,
            ],
          );
        }

        return loadBill(client, id);
      });

      return { data: bill };
    },
  );
};

export default billsRoutes;
