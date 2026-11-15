ALTER TABLE system_settings
  ADD COLUMN auth_epoch INTEGER NOT NULL DEFAULT 1,
  ADD CONSTRAINT system_settings_auth_epoch_positive CHECK (auth_epoch > 0);
