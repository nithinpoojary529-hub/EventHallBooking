-- ═══════════════════════════════════════════════════════════
--  EventHall — schema.sql  (PostgreSQL / Neon version)
--  Run this in: Neon Console → SQL Editor → Run
-- ═══════════════════════════════════════════════════════════

-- ─── USERS ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(120)  NOT NULL,
  email      VARCHAR(180)  NOT NULL UNIQUE,
  password   VARCHAR(255)  NOT NULL,
  phone      VARCHAR(20),
  role       VARCHAR(10)   DEFAULT 'user' CHECK (role IN ('user','admin')),
  created_at TIMESTAMPTZ   DEFAULT NOW()
);

-- Seed admin user (password stored plain-text to match original app)
INSERT INTO users (name, email, password, phone, role)
VALUES ('Admin', 'admin@eventhall.in', 'Admin@1234', '+91 98765 43210', 'admin')
ON CONFLICT (email) DO NOTHING;

-- ─── BOOKINGS ─────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS bookings (
  id               SERIAL PRIMARY KEY,
  booking_id       VARCHAR(40)    NOT NULL UNIQUE,
  user_id          INT            NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  hall_id          INT            NOT NULL,
  event_type       VARCHAR(80),
  event_date       DATE           NOT NULL,
  time_slot        VARCHAR(20),
  participants     INT            DEFAULT 0,
  hall_cost        NUMERIC(12,2)  DEFAULT 0,
  food_items       TEXT,
  food_cost        NUMERIC(12,2)  DEFAULT 0,
  design_cost      NUMERIC(12,2)  DEFAULT 0,
  stage_design     VARCHAR(100),
  total_amount     NUMERIC(12,2)  DEFAULT 0,
  advance_paid     NUMERIC(12,2)  DEFAULT 0,
  remaining_amount NUMERIC(12,2)  DEFAULT 0,
  payment_method   VARCHAR(40),
  status           VARCHAR(20)    DEFAULT 'confirmed',
  cancelled_at     TIMESTAMPTZ,
  cancel_reason    VARCHAR(100),
  cancel_notes     TEXT,
  refund_amount    NUMERIC(12,2)  DEFAULT 0,
  cancellation_id  VARCHAR(40),
  created_at       TIMESTAMPTZ    DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_hall_date_slot ON bookings(hall_id, event_date, time_slot);
CREATE INDEX IF NOT EXISTS idx_bookings_user  ON bookings(user_id);

-- ─── MESSAGES (admin → user) ──────────────────────────────
CREATE TABLE IF NOT EXISTS messages (
  id         SERIAL PRIMARY KEY,
  booking_id VARCHAR(40)   NOT NULL,
  user_id    INT           NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  subject    VARCHAR(200)  NOT NULL,
  body       TEXT          NOT NULL,
  is_read    BOOLEAN       DEFAULT false,
  sent_by    VARCHAR(10)   DEFAULT 'admin' CHECK (sent_by IN ('admin','user')),
  created_at TIMESTAMPTZ   DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_messages_user    ON messages(user_id);
CREATE INDEX IF NOT EXISTS idx_messages_booking ON messages(booking_id);

-- ─── CONTACT MESSAGES ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS contact_messages (
  id         SERIAL PRIMARY KEY,
  name       VARCHAR(120)  NOT NULL,
  email      VARCHAR(180)  NOT NULL,
  message    TEXT          NOT NULL,
  created_at TIMESTAMPTZ   DEFAULT NOW()
);

-- ─── VIEW ─────────────────────────────────────────────────
CREATE OR REPLACE VIEW v_booking_summary AS
SELECT b.*, u.name AS user_name, u.email AS user_email, u.phone AS user_phone
FROM bookings b JOIN users u ON b.user_id = u.id;
