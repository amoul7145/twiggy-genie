import { z } from "zod";
import { authed } from "@/lib/http";
import { setItem, viewCart } from "@/lib/orders";

const Item = z.object({ dish_id: z.string(), quantity: z.number().int().min(0).max(50) });

export const GET = (req: Request) => authed(req, viewCart);
export const POST = (req: Request) =>
  authed(req, async (userId) => {
    const item = Item.parse(await req.json());
    return setItem(userId, item.dish_id, item.quantity);
  });
