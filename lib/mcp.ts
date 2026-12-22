import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { menu, search } from "./catalog";
import * as orders from "./orders";

const Line = z.object({ id: z.string(), name: z.string(), price: z.number(), quantity: z.number() });
const Dish = z.object({ id: z.string(), name: z.string(), price: z.number(), spice_level: z.number() });
const Cart = { items: z.array(Line), total: z.number() };
const orderId = { order_id: z.string().uuid() };

const lines = (c: { items: any[]; total: number }) => ({
  total: c.total,
  items: c.items.map(({ id, name, price, quantity }) => ({ id, name, price, quantity })),
});

async function reply(run: () => Promise<Record<string, unknown>>) {
  try {
    const data = await run();
    return { content: [{ type: "text" as const, text: JSON.stringify(data) }], structuredContent: data };
  } catch (e) {
    const text = e instanceof orders.OrderError ? e.message : "Something went wrong";
    if (!(e instanceof orders.OrderError)) console.error(e);
    return { content: [{ type: "text" as const, text }], isError: true };
  }
}

export function createServer(userId: string) {
  const server = new McpServer({ name: "twiggy", version: "1.0.0" });

  server.registerTool("search_restaurants", {
    description: "Find open restaurants in the user's city with dishes that are safe for their diet and allergies.",
    inputSchema: {
      q: z.string().optional().describe("Text in the dish name"),
      cuisine: z.string().optional(),
      maxPrice: z.number().positive().optional().describe("Max price per dish in rupees"),
      maxEta: z.number().positive().optional().describe("Max delivery minutes"),
      minRating: z.number().optional(),
      minSpice: z.number().optional().describe("0 to 5"),
    },
    outputSchema: {
      restaurants: z.array(z.object({
        id: z.string(), name: z.string(), cuisine: z.string(), rating: z.number(),
        dishes: z.array(Dish.extend({ eta_minutes: z.number() })),
      })),
    },
  }, (args) => reply(async () => ({ restaurants: await search(userId, args) })));

  server.registerTool("get_menu", {
    description: "Safe dishes of one restaurant.",
    inputSchema: { restaurant_id: z.string() },
    outputSchema: { dishes: z.array(Dish) },
  }, ({ restaurant_id }) => reply(async () => ({
    dishes: (await menu(userId, restaurant_id)).map(({ id, name, price, spice_level }) => ({ id, name, price, spice_level })),
  })));

  server.registerTool("add_to_cart", {
    description: "Set the quantity of a dish in the cart. 0 removes it.",
    inputSchema: { dish_id: z.string(), quantity: z.number().int().min(0).max(50) },
    outputSchema: Cart,
  }, ({ dish_id, quantity }) => reply(async () => lines(await orders.setItem(userId, dish_id, quantity))));

  server.registerTool("view_cart", { description: "Show the cart.", inputSchema: {}, outputSchema: Cart },
    () => reply(async () => lines(await orders.viewCart(userId))));

  server.registerTool("preview_order", {
    description: "Check the cart and get a confirmation id. Show the result to the user and wait for a clear yes before place_order.",
    inputSchema: {},
    outputSchema: {
      ...Cart, confirmation_id: z.string(), expires_at: z.string(), budget: z.number(),
      over_budget: z.boolean(), needs_extra_confirmation: z.boolean(),
    },
  }, () => reply(() => orders.preview(userId)));

  server.registerTool("place_order", {
    description: "Place the order. Only call after the user said yes to the preview. Set confirm_large_total only after a second yes for totals above 2000 rupees.",
    inputSchema: { confirmation_id: z.string().uuid(), confirm_large_total: z.boolean().optional() },
    outputSchema: { order_id: z.string(), total: z.number(), status: z.string() },
  }, (a) => reply(() => orders.placeOrder(userId, a.confirmation_id, a.confirm_large_total)));

  server.registerTool("track_order", {
    description: "Current status of an order.",
    inputSchema: orderId,
    outputSchema: { order_id: z.string(), items: z.array(Line), total: z.number(), status: z.string() },
  }, ({ order_id }) => reply(() => orders.trackOrder(userId, order_id)));

  server.registerTool("cancel_order", {
    description: "Cancel an order within 60 seconds of placing it. Ask the user first.",
    inputSchema: orderId,
    outputSchema: { order_id: z.string(), status: z.string() },
  }, ({ order_id }) => reply(() => orders.cancelOrder(userId, order_id)));

  return server;
}
