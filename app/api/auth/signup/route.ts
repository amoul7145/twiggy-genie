import { z } from "zod";
import { db } from "@/lib/db";
import { createToken } from "@/lib/auth";
import { hashPassword } from "@/lib/password";

const Body = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(100),
  address: z.string().trim().min(5).max(300),
  city: z.enum(["Bengaluru", "Mumbai", "Delhi", "Hyderabad", "Chennai", "Pune"]),
  diet: z.enum(["veg", "jain", "eggetarian", "nonveg"]),
  allergens: z.array(z.string().trim().toLowerCase().min(1)).max(30),
  budget: z.number().int().positive(),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: "Use a valid email, a password of 8+ characters and a full address." }, { status: 400 });
  }
  const p = parsed.data;
  const [user] = await db()`
    insert into users (email, password_hash, address, city, diet, allergens, default_budget)
    values (${p.email}, ${hashPassword(p.password)}, ${p.address}, ${p.city}, ${p.diet}, ${p.allergens}, ${p.budget})
    on conflict (email) do nothing returning id`;
  if (!user) return Response.json({ error: "This email is already registered. Log in." }, { status: 409 });
  return Response.json({ token: await createToken(user.id) });
}
