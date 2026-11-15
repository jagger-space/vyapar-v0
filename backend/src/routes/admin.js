import { createHash, timingSafeEqual } from "node:crypto";
import process from "node:process";
import { z } from "zod";
import { withTransaction } from "../db/pool.js";
import { httpError } from "../utils/errors.js";

const eraseInventorySchema = z
  .object({
    confirmation: z.literal("ERASE INVENTORY"),
  })
  .strict();

const hardResetSchema = z
  .object({
    confirmation: z.literal("HARD RESET SHOP POS"),
    bootstrap_password: z.string().min(12).max(200),
  })
  .strict();

const secretsMatch = (provided, expected) => {
  const providedDigest = createHash("sha256").update(provided).digest();
  const expectedDigest = createHash("sha256").update(expected).digest();
  return timingSafeEqual(providedDigest, expectedDigest);
};

const adminRoutes = async (fastify) => {
  const adminOnly = [fastify.authenticate, fastify.authorize(["ADMIN"])];

  fastify.delete(
    "/api/admin/inventory",
    { preHandler: adminOnly },
    async (request) => {
      eraseInventorySchema.parse(request.body);

      const erased = await withTransaction(async (client) => {
        const countsResult = await client.query(`
          SELECT
            (SELECT COUNT(*)::integer FROM products) AS products,
            (SELECT COUNT(*)::integer FROM categories) AS categories,
            (SELECT COUNT(*)::integer FROM inventory_txns) AS inventory_txns
        `);

        await client.query("DELETE FROM inventory_txns");
        await client.query("DELETE FROM products");
        await client.query("DELETE FROM categories");

        return countsResult.rows[0];
      });

      request.log.warn(
        { actorId: request.user.id, erased },
        "Administrator erased all inventory data",
      );

      return {
        message: "Inventory data erased",
        erased,
      };
    },
  );

  fastify.delete(
    "/api/admin/system/reset",
    { preHandler: adminOnly },
    async (request) => {
      const body = hardResetSchema.parse(request.body);
      const configuredSecret = process.env.FIRST_ADMIN_BOOTSTRAP_PASSWORD;

      if (!configuredSecret || configuredSecret.length < 12) {
        throw httpError(
          503,
          "BOOTSTRAP_NOT_CONFIGURED",
          "System reset requires a configured first-admin bootstrap password",
        );
      }
      if (!secretsMatch(body.bootstrap_password, configuredSecret)) {
        throw httpError(
          403,
          "INVALID_BOOTSTRAP_PASSWORD",
          "The bootstrap password is invalid",
        );
      }

      const erased = await withTransaction(async (client) => {
        const countsResult = await client.query(`
          SELECT
            (SELECT COUNT(*)::integer FROM users) AS users,
            (SELECT COUNT(*)::integer FROM bills) AS bills,
            (SELECT COUNT(*)::integer FROM bill_items) AS bill_items,
            (SELECT COUNT(*)::integer FROM products) AS products,
            (SELECT COUNT(*)::integer FROM categories) AS categories,
            (SELECT COUNT(*)::integer FROM inventory_txns) AS inventory_txns
        `);

        await client.query("DELETE FROM inventory_txns");
        await client.query("DELETE FROM bill_items");
        await client.query("DELETE FROM bills");
        await client.query("DELETE FROM products");
        await client.query("DELETE FROM categories");
        await client.query("DELETE FROM users");
        await client.query(`
          UPDATE system_settings
          SET
            admin_bootstrapped = FALSE,
            auth_epoch = auth_epoch + 1,
            updated_by = NULL,
            bill_template_pdf = NULL,
            bill_template_filename = NULL,
            bill_template_mime = NULL,
            bill_template_uploaded_at = NULL,
            bill_template_uploaded_by = NULL,
            updated_at = NOW()
          WHERE id = 1
        `);

        return countsResult.rows[0];
      });

      request.log.fatal(
        { actorId: request.user.id, erased },
        "Administrator hard-reset the Shop POS system",
      );

      return {
        message: "System reset complete",
        requires_bootstrap: true,
        erased,
      };
    },
  );
};

export default adminRoutes;
