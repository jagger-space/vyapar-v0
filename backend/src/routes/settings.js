import path from "node:path";
import { httpError } from "../utils/errors.js";

const MAX_TEMPLATE_BYTES = 5 * 1024 * 1024;

const settingsRoutes = async (fastify) => {
  const adminOnly = [fastify.authenticate, fastify.authorize(["ADMIN"])];

  fastify.get(
    "/api/settings/bill-template/meta",
    { preHandler: fastify.authenticate },
    async () => {
      const result = await fastify.pg.query(`
        SELECT
          bill_template_filename AS filename,
          bill_template_mime AS mime_type,
          bill_template_uploaded_at AS uploaded_at,
          octet_length(bill_template_pdf)::integer AS size
        FROM system_settings
        WHERE id = 1
      `);
      const template = result.rows[0];

      return {
        data: template?.filename ? template : null,
      };
    },
  );

  fastify.get(
    "/api/settings/bill-template",
    { preHandler: fastify.authenticate },
    async (_request, reply) => {
      const result = await fastify.pg.query(`
        SELECT bill_template_pdf, bill_template_filename, bill_template_mime
        FROM system_settings
        WHERE id = 1
      `);
      const template = result.rows[0];

      if (!template?.bill_template_pdf) {
        throw httpError(404, "BILL_TEMPLATE_NOT_FOUND", "No bill template is configured");
      }

      const encodedFilename = encodeURIComponent(template.bill_template_filename);
      return reply
        .header("content-type", template.bill_template_mime || "application/pdf")
        .header("content-disposition", `inline; filename*=UTF-8''${encodedFilename}`)
        .send(template.bill_template_pdf);
    },
  );

  fastify.post(
    "/api/settings/bill-template",
    { preHandler: adminOnly },
    async (request, reply) => {
      const upload = await request.file({
        limits: { files: 1, fileSize: MAX_TEMPLATE_BYTES },
      });

      if (!upload) {
        throw httpError(400, "PDF_REQUIRED", "Select a PDF template to upload");
      }

      if (upload.mimetype !== "application/pdf") {
        throw httpError(400, "INVALID_FILE_TYPE", "The bill template must be a PDF file");
      }

      const pdf = await upload.toBuffer();
      if (pdf.length === 0 || pdf.length > MAX_TEMPLATE_BYTES) {
        throw httpError(400, "INVALID_FILE_SIZE", "The PDF must be no larger than 5 MB");
      }
      if (pdf.subarray(0, 5).toString("ascii") !== "%PDF-") {
        throw httpError(400, "INVALID_PDF", "The uploaded file is not a valid PDF");
      }

      const filename = path.basename(upload.filename || "bill-template.pdf").slice(0, 255);
      const result = await fastify.pg.query(
        `
          UPDATE system_settings
          SET
            bill_template_pdf = $1,
            bill_template_filename = $2,
            bill_template_mime = 'application/pdf',
            bill_template_uploaded_at = NOW(),
            bill_template_uploaded_by = $3,
            updated_by = $3,
            updated_at = NOW()
          WHERE id = 1
          RETURNING
            bill_template_filename AS filename,
            bill_template_mime AS mime_type,
            bill_template_uploaded_at AS uploaded_at,
            octet_length(bill_template_pdf)::integer AS size
        `,
        [pdf, filename, request.user.id],
      );

      return reply.status(201).send({ data: result.rows[0] });
    },
  );

  fastify.delete(
    "/api/settings/bill-template",
    { preHandler: adminOnly },
    async () => {
      await fastify.pg.query(`
        UPDATE system_settings
        SET
          bill_template_pdf = NULL,
          bill_template_filename = NULL,
          bill_template_mime = NULL,
          bill_template_uploaded_at = NULL,
          bill_template_uploaded_by = NULL,
          updated_at = NOW()
        WHERE id = 1
      `);

      return { message: "Bill template removed" };
    },
  );
};

export default settingsRoutes;
