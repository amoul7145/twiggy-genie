import { z } from "zod";
import { userIdFromHeader } from "@/lib/auth";
import { search } from "@/lib/catalog";

const Query = z.object({
  q: z.string().optional(),
  cuisine: z.string().optional(),
  maxPrice: z.coerce.number().positive().optional(),
  maxEta: z.coerce.number().positive().optional(),
  minRating: z.coerce.number().optional(),
  minSpice: z.coerce.number().optional(),
});

export async function GET(req: Request) {
  const userId = await userIdFromHeader(req.headers.get("authorization"));
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  const parsed = Query.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success) return Response.json({ error: parsed.error.issues }, { status: 400 });
  return Response.json(await search(userId, parsed.data));
}
