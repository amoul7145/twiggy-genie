import { z } from "zod";
import { db } from "@/lib/db";
import { createToken } from "@/lib/auth";

const Profile = z.object({
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string().trim().toLowerCase().min(1)).max(30),
  city: z.string().trim().min(1),
  budget: z.number().int().positive().default(500),
});

export async function POST(req: Request) {
  const parsed = Profile.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues }, { status: 400 });
  }
  const p = parsed.data;
  const [user] = await db()`
    insert into users (diet, allergens, city, default_budget)
    values (${p.diet}, ${p.allergens}, ${p.city}, ${p.budget})
    returning id`;
  return Response.json({ token: await createToken(user.id) });
}
