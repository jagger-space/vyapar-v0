ALTER TABLE bills
  ADD COLUMN verification_token UUID NOT NULL DEFAULT gen_random_uuid();

CREATE UNIQUE INDEX idx_bills_verification_token
  ON bills (verification_token);

CREATE TABLE bill_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  bill_id UUID NOT NULL REFERENCES bills(id) ON DELETE CASCADE,
  verified_by UUID REFERENCES users(id) ON DELETE SET NULL,
  verifier_role VARCHAR(20) NOT NULL CHECK (verifier_role IN ('ADMIN', 'ASSOCIATE')),
  request_id VARCHAR(100),
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_bill_verifications_bill_id_verified_at
  ON bill_verifications (bill_id, verified_at DESC);
