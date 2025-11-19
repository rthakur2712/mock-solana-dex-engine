CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TABLE IF NOT EXISTS orders (
  id UUID PRIMARY KEY,
  token_in VARCHAR(64) NOT NULL,
  token_out VARCHAR(64) NOT NULL,
  amount NUMERIC(32, 8) NOT NULL CHECK (amount > 0),
  order_type VARCHAR(32) NOT NULL,
  chosen_dex VARCHAR(32),
  status VARCHAR(32) NOT NULL,
  executed_price NUMERIC(32, 8),
  tx_hash VARCHAR(128),
  error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders (status);

CREATE TRIGGER trg_orders_updated_at
BEFORE UPDATE ON orders
FOR EACH ROW
EXECUTE PROCEDURE update_updated_at_column();


