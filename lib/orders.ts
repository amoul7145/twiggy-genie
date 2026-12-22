import { createHash } from "node:crypto";
import { db } from "./db";
import { profile } from "./catalog";
import { violations } from "./safety";
import { statusAt } from "./status";

const EXTRA_CONFIRM_ABOVE = 2000;

export class OrderError extends Error {}

export async function viewCart(userId: string) {
  const items = (await db()`
    select d.id, d.name, d.price, c.quantity, d.restaurant_id, d.veg_type, d.jain_friendly,
           d.allergens, r.is_open, r.city
    from cart_items c join dishes d on d.id = c.dish_id join restaurants r on r.id = d.restaurant_id
    where c.user_id = ${userId} order by d.id`) as any[];
  return { items, total: items.reduce((sum, i) => sum + i.price * i.quantity, 0) };
}

/** Sets the quantity of a dish. 0 removes it. */
export async function setItem(userId: string, dishId: string, quantity: number) {
  if (quantity === 0) {
    await db()`delete from cart_items where user_id = ${userId} and dish_id = ${dishId}`;
    return viewCart(userId);
  }
  const me = await profile(userId);
  const [d] = (await db()`
    select d.*, r.is_open, r.city from dishes d join restaurants r on r.id = d.restaurant_id
    where d.id = ${dishId}`) as any[];
  if (!d || d.city.toLowerCase() !== me.city.toLowerCase()) throw new OrderError("Dish not available in your city");
  if (!d.is_open) throw new OrderError("Restaurant is closed");
  const bad = violations(d, me.diet, me.allergens);
  if (bad.length) throw new OrderError(`Blocked: ${bad.join(", ")}`);
  const cart = await viewCart(userId);
  if (cart.items.some((i) => i.restaurant_id !== d.restaurant_id))
    throw new OrderError("Cart has another restaurant's dishes. Remove them first.");
  await db()`insert into cart_items values (${userId}, ${dishId}, ${quantity})
    on conflict (user_id, dish_id) do update set quantity = excluded.quantity`;
  return viewCart(userId);
}

// Re-checks every rule and fingerprints the cart, prices and profile.
async function checkedCart(userId: string) {
  const me = await profile(userId);
  const cart = await viewCart(userId);
  if (!cart.items.length) throw new OrderError("Cart is empty");
  for (const i of cart.items) {
    if (!i.is_open) throw new OrderError("Restaurant is closed");
    if (i.city.toLowerCase() !== me.city.toLowerCase()) throw new OrderError("Dish not available in your city");
    const bad = violations(i, me.diet, me.allergens);
    if (bad.length) throw new OrderError(`${i.name} is blocked: ${bad.join(", ")}`);
  }
  const items = cart.items.map((i) => ({ id: i.id, name: i.name, price: i.price, quantity: i.quantity }));
  const hash = createHash("sha256")
    .update(JSON.stringify([items, me.diet, [...me.allergens].sort()]))
    .digest("hex");
  return { items, total: cart.total, hash };
}

export async function preview(userId: string) {
  const c = await checkedCart(userId);
  const [p] = await db()`insert into previews (user_id, cart_hash, items, total, expires_at)
    values (${userId}, ${c.hash}, ${JSON.stringify(c.items)}::jsonb, ${c.total}, now() + interval '5 minutes')
    returning id, expires_at`;
  const [u] = await db()`select default_budget from users where id = ${userId}`;
  return {
    budget: u.default_budget as number, over_budget: c.total > u.default_budget,
    confirmation_id: p.id, expires_at: new Date(p.expires_at).toISOString(), items: c.items, total: c.total,
    needs_extra_confirmation: c.total > EXTRA_CONFIRM_ABOVE,
  };
}

export async function placeOrder(userId: string, confirmationId: string, confirmLargeTotal = false) {
  const c = await checkedCart(userId);
  if (c.total > EXTRA_CONFIRM_ABOVE && !confirmLargeTotal)
    throw new OrderError(`Total is ₹${c.total}. Ask the user to confirm again.`);
  // One statement: the id is used up and the order is created together, only once.
  const [order] = await db()`
    with p as (
      update previews set used_at = now()
      where id = ${confirmationId} and user_id = ${userId} and cart_hash = ${c.hash}
        and used_at is null and expires_at > now()
      returning user_id, items, total
    )
    insert into orders (user_id, items, total) select * from p returning id, total`;
  if (!order) throw new OrderError("Confirmation id is invalid, used, expired, or the cart changed. Preview again.");
  await db()`delete from cart_items where user_id = ${userId}`;
  return { order_id: order.id, total: order.total, status: "PLACED" };
}

export async function trackOrder(userId: string, orderId: string) {
  const [o] = await db()`select id, items, total, cancelled_at,
      extract(epoch from now() - created_at)::int as age
    from orders where id = ${orderId} and user_id = ${userId}`;
  if (!o) throw new OrderError("Order not found");
  return { order_id: o.id, items: o.items, total: o.total, status: statusAt(o.age, !!o.cancelled_at) };
}

export async function cancelOrder(userId: string, orderId: string) {
  const rows = await db()`update orders set cancelled_at = now()
    where id = ${orderId} and user_id = ${userId} and cancelled_at is null
      and now() - created_at < interval '60 seconds' returning id`;
  if (!rows.length) throw new OrderError("Order cannot be cancelled now");
  return { order_id: orderId, status: "CANCELLED" };
}
