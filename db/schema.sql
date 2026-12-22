create table if not exists users (
  id             uuid primary key default gen_random_uuid(),
  email          text unique,
  password_hash  text,
  address        text,
  city           text not null,
  diet           text not null check (diet in ('veg','jain','eggetarian','nonveg')),
  allergens      text[] not null default '{}',
  default_budget integer not null check (default_budget > 0),
  created_at     timestamptz not null default now()
);

-- Only the hash of a token is stored, never the token itself.
create table if not exists api_tokens (
  token_hash text primary key,
  user_id    uuid not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);
