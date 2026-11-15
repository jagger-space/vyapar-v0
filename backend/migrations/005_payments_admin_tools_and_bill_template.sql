ALTER TABLE bills
  ADD COLUMN payment_status VARCHAR(20),
  ADD COLUMN amount_paid NUMERIC(12,2);

UPDATE bills
SET
  payment_status = CASE WHEN status = 'VOID' THEN 'UNPAID' ELSE 'PAID' END,
  amount_paid = CASE WHEN status = 'VOID' THEN 0 ELSE total_amount END;

ALTER TABLE bills
  ALTER COLUMN payment_status SET NOT NULL,
  ALTER COLUMN payment_status SET DEFAULT 'PAID',
  ALTER COLUMN amount_paid SET NOT NULL,
  ALTER COLUMN amount_paid SET DEFAULT 0,
  ADD CONSTRAINT bills_payment_status_check
    CHECK (payment_status IN ('PAID', 'UNPAID', 'PARTIALLY_PAID')),
  ADD CONSTRAINT bills_amount_paid_check
    CHECK (amount_paid >= 0 AND amount_paid <= total_amount),
  ADD CONSTRAINT bills_payment_amount_consistency_check
    CHECK (
      (payment_status = 'PAID' AND amount_paid = total_amount)
      OR (payment_status = 'UNPAID' AND amount_paid = 0)
      OR (
        payment_status = 'PARTIALLY_PAID'
        AND amount_paid > 0
        AND amount_paid < total_amount
      )
    );

CREATE INDEX idx_bills_payment_status_created_at
  ON bills (payment_status, created_at DESC);

ALTER TABLE bill_items
  ALTER COLUMN product_id DROP NOT NULL,
  DROP CONSTRAINT bill_items_product_id_fkey,
  ADD CONSTRAINT bill_items_product_id_fkey
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL;

ALTER TABLE bills
  ALTER COLUMN associate_id DROP NOT NULL,
  DROP CONSTRAINT bills_created_by_fkey,
  ADD CONSTRAINT bills_associate_id_fkey
    FOREIGN KEY (associate_id) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE inventory_txns
  ALTER COLUMN created_by DROP NOT NULL,
  DROP CONSTRAINT inventory_txns_created_by_fkey,
  ADD CONSTRAINT inventory_txns_created_by_fkey
    FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL;

ALTER TABLE system_settings
  ADD COLUMN bill_template_pdf BYTEA,
  ADD COLUMN bill_template_filename VARCHAR(255),
  ADD COLUMN bill_template_mime VARCHAR(100),
  ADD COLUMN bill_template_uploaded_at TIMESTAMPTZ,
  ADD COLUMN bill_template_uploaded_by UUID REFERENCES users(id) ON DELETE SET NULL;
