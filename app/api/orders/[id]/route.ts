import { z } from "zod";
import { authed } from "@/lib/http";
import { cancelOrder, trackOrder } from "@/lib/orders";

type Ctx = { params: Promise<{ id: string }> };
const id = async (ctx: Ctx) => z.string().uuid().parse((await ctx.params).id);

export const GET = (req: Request, ctx: Ctx) => authed(req, async (u) => trackOrder(u, await id(ctx)));
export const DELETE = (req: Request, ctx: Ctx) => authed(req, async (u) => cancelOrder(u, await id(ctx)));
