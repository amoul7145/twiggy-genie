import { userIdFromHeader } from "@/lib/auth";
import { menu } from "@/lib/catalog";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const userId = await userIdFromHeader(req.headers.get("authorization"));
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  return Response.json(await menu(userId, (await params).id));
}
