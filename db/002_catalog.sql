create table if not exists restaurants (
  id          text primary key,
  name        text not null,
  city        text not null,
  cuisine     text not null,
  description text,
  lat         double precision not null,
  lng         double precision not null,
  rating      numeric,
  open_hours  text,
  is_open     boolean not null,
  price_band  integer
);

create table if not exists dishes (
  id            text primary key,
  restaurant_id text not null references restaurants(id),
  name          text not null,
  veg_type      text not null check (veg_type in ('veg','egg','nonveg')),
  jain_friendly boolean not null,
  spice_level   integer not null check (spice_level between 0 and 5),
  allergens     text[] not null,
  price         integer not null check (price > 0),
  prep_minutes  integer not null,
  rating        numeric
);

create index if not exists dishes_restaurant on dishes (restaurant_id);
create index if not exists restaurants_city on restaurants (city);
