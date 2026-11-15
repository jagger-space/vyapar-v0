import { z } from "zod";

const reportQuerySchema = z.object({
  granularity: z.enum(["daily", "monthly", "yearly"]).default("daily"),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const inventoryQuerySchema = z.object({
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

const bucketConfig = {
  daily: { unit: "day", format: "YYYY-MM-DD" },
  monthly: { unit: "month", format: "YYYY-MM" },
  yearly: { unit: "year", format: "YYYY" },
};

const rangeValues = (query) => [query.from ?? null, query.to ?? null];

const insightsRoutes = async (fastify) => {
  const adminOnly = [fastify.authenticate, fastify.authorize(["ADMIN"])];

  fastify.get(
    "/api/insights/dashboard",
    { preHandler: adminOnly },
    async () => {
      const [kpiResult, topProductsResult] = await Promise.all([
        fastify.pg.query(`
          SELECT
            COALESCE(SUM(total_amount) FILTER (
              WHERE status = 'COMPLETED' AND created_at >= CURRENT_DATE
            ), 0) AS today_revenue,
            COUNT(*) FILTER (
              WHERE status = 'COMPLETED' AND created_at >= CURRENT_DATE
            )::integer AS today_bills,
            COALESCE(SUM(total_amount) FILTER (
              WHERE status = 'COMPLETED'
                AND created_at >= date_trunc('month', CURRENT_DATE)
            ), 0) AS month_revenue,
            COALESCE(SUM(total_amount - total_cost) FILTER (
              WHERE status = 'COMPLETED'
                AND created_at >= date_trunc('month', CURRENT_DATE)
            ), 0) AS month_profit,
            (
              SELECT COUNT(*)::integer
              FROM products
              WHERE is_active = TRUE AND stock_qty <= reorder_level
            ) AS low_stock_count
          FROM bills
        `),
        fastify.pg.query(`
          SELECT
            bi.product_id,
            bi.product_name_snapshot AS name,
            SUM(bi.quantity)::integer AS quantity_sold,
            SUM(bi.line_total) AS revenue
          FROM bill_items bi
          JOIN bills b ON b.id = bi.bill_id
          WHERE b.status = 'COMPLETED'
            AND b.created_at >= CURRENT_DATE - INTERVAL '29 days'
          GROUP BY bi.product_id, bi.product_name_snapshot
          ORDER BY quantity_sold DESC, revenue DESC
          LIMIT 5
        `),
      ]);

      return {
        data: {
          kpis: kpiResult.rows[0],
          top_products: topProductsResult.rows,
        },
      };
    },
  );

  fastify.get(
    "/api/insights/sales",
    { preHandler: adminOnly },
    async (request) => {
      const query = reportQuerySchema.parse(request.query);
      const bucket = bucketConfig[query.granularity];
      const result = await fastify.pg.query(
        `
          SELECT
            to_char(date_trunc('${bucket.unit}', created_at), '${bucket.format}') AS label,
            COUNT(*)::integer AS bills,
            COALESCE(SUM(total_amount), 0) AS revenue,
            COALESCE(AVG(total_amount), 0) AS average_bill
          FROM bills
          WHERE status = 'COMPLETED'
            AND created_at >= COALESCE($1::date, CURRENT_DATE - INTERVAL '29 days')
            AND created_at < COALESCE($2::date, CURRENT_DATE) + INTERVAL '1 day'
          GROUP BY date_trunc('${bucket.unit}', created_at)
          ORDER BY date_trunc('${bucket.unit}', created_at)
        `,
        rangeValues(query),
      );

      return { data: { series: result.rows } };
    },
  );

  fastify.get(
    "/api/insights/profit-loss",
    { preHandler: adminOnly },
    async (request) => {
      const query = reportQuerySchema.parse(request.query);
      const bucket = bucketConfig[query.granularity];
      const result = await fastify.pg.query(
        `
          SELECT
            to_char(date_trunc('${bucket.unit}', created_at), '${bucket.format}') AS label,
            COALESCE(SUM(total_amount), 0) AS revenue,
            COALESCE(SUM(total_cost), 0) AS cost,
            COALESCE(SUM(total_amount - total_cost), 0) AS profit,
            CASE
              WHEN SUM(total_amount) = 0 THEN 0
              ELSE ROUND((SUM(total_amount - total_cost) / SUM(total_amount)) * 100, 2)
            END AS margin
          FROM bills
          WHERE status = 'COMPLETED'
            AND created_at >= COALESCE($1::date, CURRENT_DATE - INTERVAL '29 days')
            AND created_at < COALESCE($2::date, CURRENT_DATE) + INTERVAL '1 day'
          GROUP BY date_trunc('${bucket.unit}', created_at)
          ORDER BY date_trunc('${bucket.unit}', created_at)
        `,
        rangeValues(query),
      );

      return { data: { series: result.rows } };
    },
  );

  fastify.get(
    "/api/insights/inventory",
    { preHandler: adminOnly },
    async (request) => {
      inventoryQuerySchema.parse(request.query);
      const [categoryValueResult, lowStockResult] = await Promise.all([
        fastify.pg.query(`
          SELECT
            c.id AS category_id,
            c.name AS category_name,
            COALESCE(SUM(p.stock_qty * p.cost_price), 0) AS stock_value
          FROM categories c
          LEFT JOIN products p ON p.category_id = c.id AND p.is_active = TRUE
          GROUP BY c.id, c.name
          ORDER BY stock_value DESC, c.name
        `),
        fastify.pg.query(`
          SELECT
            p.id,
            p.sku,
            p.name,
            c.name AS category_name,
            p.stock_qty,
            p.reorder_level
          FROM products p
          JOIN categories c ON c.id = p.category_id
          WHERE p.is_active = TRUE AND p.stock_qty <= p.reorder_level
          ORDER BY (p.stock_qty = 0) DESC, p.stock_qty ASC, p.name ASC
        `),
      ]);

      return {
        data: {
          stock_value_by_category: categoryValueResult.rows,
          low_stock: lowStockResult.rows,
        },
      };
    },
  );
};

export default insightsRoutes;
