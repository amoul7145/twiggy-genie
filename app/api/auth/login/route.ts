import { z } from "zod";
import { db } from "@/lib/db";
import { createToken } from "@/lib/auth";
import { checkPassword } from "@/lib/password";

const Body = z.object({ email: z.string().trim().toLowerCase(), password: z.string().max(100) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter email and password." }, { status: 400 });
  const [user] = await db()`select id, password_hash from users where email = ${parsed.data.email}`;
  if (!user || !checkPassword(parsed.data.password, user.password_hash)) {
    return Response.json({ error: "Wrong email or password." }, { status: 401 });
  }
  return Response.json({ token: await createToken(user.id) });
}
