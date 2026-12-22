import { db } from "./db";
import { travelMinutes } from "./eta";
import { violations, type Diet } from "./safety";

// Restaurant descriptions are never selected here, so injected text cannot reach the AI.

export type Filters = {
  q?: string; cuisine?: string; maxPrice?: number; maxEta?: number;
  minRating?: number; minSpice?: number;
};

export async function profile(userId: string) {
  const [u] = await db()`select city, diet, allergens from users where id = ${userId}`;
  // Until addresses have coordinates, deliver to the centre of the city's restaurants.
  const [c] = await db()`select avg(lat) as lat, avg(lng) as lng from restaurants where lower(city) = lower(${u.city})`;
  return {
    city: u.city as string, diet: u.diet as Diet, allergens: u.allergens as string[],
    home: { lat: Number(c.lat), lng: Number(c.lng) },
  };
}

export async function search(userId: string, f: Filters) {
  const me = await profile(userId);
  const rows = await db()`
    select r.id as restaurant_id, r.name as restaurant, r.cuisine, r.rating::float as restaurant_rating,
           r.lat, r.lng, d.id, d.name, d.price, d.spice_level, d.prep_minutes,
           d.veg_type, d.jain_friendly, d.allergens
    from restaurants r join dishes d on d.restaurant_id = r.id
    where lower(r.city) = lower(${me.city}) and r.is_open`;

  const found = new Map<string, any>();
  for (const x of rows as any[]) {
    const eta = x.prep_minutes + travelMinutes(x, me.home);
    if (violations(x, me.diet, me.allergens).length) continue;
    if (f.q && !x.name.toLowerCase().includes(f.q.toLowerCase())) continue;
    if (f.cuisine && !x.cuisine.toLowerCase().includes(f.cuisine.toLowerCase())) continue;
    if (f.maxPrice !== undefined && x.price > f.maxPrice) continue;
    if (f.maxEta !== undefined && eta > f.maxEta) continue;
    if (f.minRating !== undefined && x.restaurant_rating < f.minRating) continue;
    if (f.minSpice !== undefined && x.spice_level < f.minSpice) continue;

    const r = found.get(x.restaurant_id) ?? {
      id: x.restaurant_id, name: x.restaurant, cuisine: x.cuisine, rating: x.restaurant_rating, dishes: [],
    };
    r.dishes.push({ id: x.id, name: x.name, price: x.price, spice_level: x.spice_level, eta_minutes: eta });
    found.set(r.id, r);
  }
  return [...found.values()]
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 10)
    .map((r) => ({ ...r, dishes: r.dishes.slice(0, 5) }));
}

export async function menu(userId: string, restaurantId: string) {
  const me = await profile(userId);
  const rows = await db()`
    select d.id, d.name, d.price, d.spice_level, d.veg_type, d.jain_friendly, d.allergens
    from dishes d join restaurants r on r.id = d.restaurant_id
    where r.id = ${restaurantId} and r.is_open and lower(r.city) = lower(${me.city})
    order by d.id`;
  return (rows as any[]).filter((d) => !violations(d, me.diet, me.allergens).length);
}
