create table if not exists cart_items (
  user_id  uuid not null references users(id) on delete cascade,
  dish_id  text not null references dishes(id),
  quantity integer not null check (quantity between 1 and 50),
  primary key (user_id, dish_id)
);
create table if not exists previews (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references users(id) on delete cascade,
  cart_hash  text not null,
  items      jsonb not null,
  total      integer not null,
  expires_at timestamptz not null,
  used_at    timestamptz
);
create table if not exists orders (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references users(id) on delete cascade,
  items        jsonb not null,
  total        integer not null,
  created_at   timestamptz not null default now(),
  cancelled_at timestamptz
);
