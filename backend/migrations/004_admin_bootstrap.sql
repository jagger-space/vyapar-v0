CREATE TABLE system_settings (
  id SMALLINT PRIMARY KEY CHECK (id = 1),
  admin_bootstrapped BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO system_settings (id, admin_bootstrapped)
VALUES (1, FALSE);
