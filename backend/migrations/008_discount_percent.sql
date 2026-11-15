ALTER TABLE bills
  ADD COLUMN discount_percent NUMERIC(5,2);

UPDATE bills
SET discount_percent = CASE
  WHEN subtotal > 0 THEN ROUND((discount_amount / subtotal) * 100, 2)
  ELSE 0
END;

ALTER TABLE bills
  ALTER COLUMN discount_percent SET DEFAULT 0,
  ALTER COLUMN discount_percent SET NOT NULL,
  ADD CONSTRAINT bills_discount_percent_check
    CHECK (discount_percent >= 0 AND discount_percent <= 100);
