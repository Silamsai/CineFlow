-- CineFlow Postgres schema (Neon / Supabase / any Postgres 13+).
-- Applied by `npm run db:migrate` / `npm run db:seed`; every statement is idempotent.

CREATE TABLE IF NOT EXISTS users (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email            text NOT NULL UNIQUE,
  password         text,
  google_id        text UNIQUE,
  first_name       text DEFAULT '',
  last_name        text DEFAULT '',
  phone            text DEFAULT '',
  profile_image    text DEFAULT '',
  is_admin         boolean NOT NULL DEFAULT false,
  is_blocked       boolean NOT NULL DEFAULT false,
  saved_theaters   uuid[] NOT NULL DEFAULT '{}',
  watchlist        uuid[] NOT NULL DEFAULT '{}',
  favorite_movies  jsonb NOT NULL DEFAULT '[]',
  favorite_actors  jsonb NOT NULL DEFAULT '[]',
  preferences      jsonb NOT NULL DEFAULT '{"notifications": true, "emailAlerts": true, "preferredLanguage": "English", "preferredFormat": "2D"}',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS movies (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title                       text NOT NULL,
  description                 text DEFAULT '',
  genre                       text[] NOT NULL DEFAULT '{}',
  director                    text DEFAULT '',
  "cast"                      text[] NOT NULL DEFAULT '{}',
  duration                    integer,
  release_date                timestamptz DEFAULT now(),
  rating                      double precision NOT NULL DEFAULT 0,
  language                    text[] NOT NULL DEFAULT '{}',
  format                      text[] NOT NULL DEFAULT '{}',
  poster_url                  text DEFAULT '',
  banner_url                  text DEFAULT '',
  trailer_url                 text DEFAULT '',
  cloudinary_poster_public_id text DEFAULT '',
  cloudinary_banner_public_id text DEFAULT '',
  is_active                   boolean NOT NULL DEFAULT true,
  is_featured                 boolean NOT NULL DEFAULT false,
  is_trending                 boolean NOT NULL DEFAULT false,
  is_hot                      boolean NOT NULL DEFAULT false,
  is_new                      boolean NOT NULL DEFAULT false,
  is_house_full               boolean NOT NULL DEFAULT false,
  is_coming_soon              boolean NOT NULL DEFAULT false,
  total_reviews               integer NOT NULL DEFAULT 0,
  average_rating              double precision NOT NULL DEFAULT 0,
  certificate                 text DEFAULT 'UA',
  country                     text DEFAULT 'India',
  tags                        text[] NOT NULL DEFAULT '{}',
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now()
);

-- TMDB-synced movie details (see src/services/tmdbSync.ts)
ALTER TABLE movies ADD COLUMN IF NOT EXISTS tmdb_id integer;
ALTER TABLE movies ADD COLUMN IF NOT EXISTS backdrop_url text DEFAULT '';
ALTER TABLE movies ADD COLUMN IF NOT EXISTS tagline text DEFAULT '';
ALTER TABLE movies ADD COLUMN IF NOT EXISTS cast_details jsonb NOT NULL DEFAULT '[]';    -- [{ name, character, profileUrl }]
ALTER TABLE movies ADD COLUMN IF NOT EXISTS watch_providers jsonb NOT NULL DEFAULT '[]'; -- [{ name, logoUrl, type }]
ALTER TABLE movies ADD COLUMN IF NOT EXISTS popularity double precision NOT NULL DEFAULT 0;
ALTER TABLE movies ADD COLUMN IF NOT EXISTS synced_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS movies_tmdb_id_key ON movies (tmdb_id);

CREATE TABLE IF NOT EXISTS theaters (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  location        text DEFAULT '',
  city            text NOT NULL,
  state           text DEFAULT '',
  pincode         text DEFAULT '',
  latitude        double precision DEFAULT 0,
  longitude       double precision DEFAULT 0,
  screens         jsonb NOT NULL DEFAULT '[]',   -- [{ _id, name, totalSeats, rows, columns, seatLayout, pricing }]
  amenities       text[] NOT NULL DEFAULT '{}',
  operating_hours jsonb NOT NULL DEFAULT '{"open": "09:00", "close": "23:59"}',
  contact_number  text DEFAULT '',
  email           text DEFAULT '',
  is_active       boolean NOT NULL DEFAULT true,
  rating          double precision DEFAULT 0,
  image_url       text DEFAULT '',
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS shows (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id        uuid NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  theater_id      uuid NOT NULL REFERENCES theaters(id) ON DELETE CASCADE,
  screen_id       text,                          -- _id of a screen inside theaters.screens
  screen_name     text DEFAULT '',
  show_time       timestamptz NOT NULL,
  end_time        timestamptz NOT NULL,
  format          text NOT NULL,
  language        text NOT NULL,
  total_seats     integer NOT NULL,
  available_seats integer NOT NULL,
  pricing         jsonb NOT NULL,                -- { standard, premium, vip }
  seat_status     jsonb NOT NULL DEFAULT '[]',   -- 2D array of 'available' | 'booked' | 'held' | 'blocked'
  held_seats      jsonb NOT NULL DEFAULT '[]',   -- [{ seatNumber, userId, expiresAt }]
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS shows_movie_theater_time_idx ON shows (movie_id, theater_id, show_time);

CREATE TABLE IF NOT EXISTS bookings (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id             uuid REFERENCES users(id) ON DELETE SET NULL,
  show_id             uuid REFERENCES shows(id) ON DELETE SET NULL,
  movie_id            uuid REFERENCES movies(id) ON DELETE SET NULL,
  theater_id          uuid REFERENCES theaters(id) ON DELETE SET NULL,
  seats_booked        jsonb NOT NULL DEFAULT '[]', -- [{ seatNumber, row, col, price, category }]
  subtotal            double precision NOT NULL,
  convenience_fee     double precision NOT NULL DEFAULT 0,
  taxes               double precision NOT NULL DEFAULT 0,
  total_price         double precision NOT NULL,
  booking_status      text NOT NULL DEFAULT 'pending',
  payment_status      text NOT NULL DEFAULT 'pending',
  payment_id          uuid,
  qr_code             text DEFAULT '',
  ticket_url          text DEFAULT '',
  show_date           timestamptz,
  expires_at          timestamptz,
  cancellation_date   timestamptz,
  cancellation_reason text,
  notes               text DEFAULT '',
  booking_ref         text UNIQUE,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS bookings_user_status_idx ON bookings (user_id, booking_status);
CREATE INDEX IF NOT EXISTS bookings_show_idx ON bookings (show_id);

CREATE TABLE IF NOT EXISTS payments (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_id         uuid REFERENCES bookings(id) ON DELETE SET NULL,
  user_id            uuid REFERENCES users(id) ON DELETE SET NULL,
  amount             double precision NOT NULL,
  currency           text DEFAULT 'INR',
  payment_method     text DEFAULT 'unknown',
  gateway            text DEFAULT 'razorpay',
  transaction_id     text UNIQUE,
  gateway_order_id   text,
  gateway_payment_id text,
  gateway_signature  text,
  payment_status     text NOT NULL DEFAULT 'pending',
  payment_details    jsonb NOT NULL DEFAULT '{}',
  refund_id          text,
  refund_status      text DEFAULT 'none',
  refund_amount      double precision DEFAULT 0,
  refund_reason      text DEFAULT '',
  attempt_count      integer DEFAULT 1,
  payment_date       timestamptz,
  refund_date        timestamptz,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS payments_user_idx ON payments (user_id);

CREATE TABLE IF NOT EXISTS reviews (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  movie_id            uuid NOT NULL REFERENCES movies(id) ON DELETE CASCADE,
  user_id             uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  rating              double precision NOT NULL CHECK (rating BETWEEN 1 AND 5),
  review_text         text DEFAULT '',
  helpful             integer DEFAULT 0,
  reported            boolean DEFAULT false,
  is_verified_booking boolean DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (movie_id, user_id)
);
