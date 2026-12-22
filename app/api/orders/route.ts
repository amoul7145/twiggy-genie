import { z } from "zod";
import { authed } from "@/lib/http";
import { placeOrder } from "@/lib/orders";

const Body = z.object({ confirmation_id: z.string().uuid(), confirm_large_total: z.boolean().optional() });

export const POST = (req: Request) =>
  authed(req, async (userId) => {
    const b = Body.parse(await req.json());
    return placeOrder(userId, b.confirmation_id, b.confirm_large_total);
  });
