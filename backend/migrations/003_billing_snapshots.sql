ALTER TABLE bills
  RENAME COLUMN created_by TO associate_id;

ALTER TABLE bills
  ADD COLUMN total_cost NUMERIC(12,2);

ALTER TABLE bill_items
  ADD COLUMN product_name_snapshot VARCHAR(150),
  ADD COLUMN cost_price_snapshot NUMERIC(12,2);

UPDATE bill_items bi
SET
  product_name_snapshot = p.name,
  cost_price_snapshot = p.cost_price
FROM products p
WHERE p.id = bi.product_id;

UPDATE bills b
SET total_cost = COALESCE(
  (
    SELECT SUM(bi.quantity * bi.cost_price_snapshot)
    FROM bill_items bi
    WHERE bi.bill_id = b.id
  ),
  0
);

ALTER TABLE bill_items
  ALTER COLUMN product_name_snapshot SET NOT NULL,
  ALTER COLUMN cost_price_snapshot SET NOT NULL;

ALTER TABLE bills
  ALTER COLUMN total_cost SET NOT NULL,
  ADD CONSTRAINT bills_total_cost_nonnegative CHECK (total_cost >= 0);

ALTER TABLE bills
  DROP CONSTRAINT bills_status_check;

UPDATE bills
SET status = 'VOID'
WHERE status = 'VOIDED';

ALTER TABLE bills
  ADD CONSTRAINT bills_status_check CHECK (status IN ('COMPLETED', 'VOID'));

CREATE INDEX idx_bills_associate_id_created_at
  ON bills (associate_id, created_at);
