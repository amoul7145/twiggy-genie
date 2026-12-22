import { userIdFromHeader } from "./auth";
import { OrderError } from "./orders";

export async function authed(req: Request, run: (userId: string) => Promise<unknown>) {
  const userId = await userIdFromHeader(req.headers.get("authorization"));
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  try {
    return Response.json(await run(userId));
  } catch (e) {
    if (e instanceof OrderError) return Response.json({ error: e.message }, { status: 409 });
    if ((e as Error).name === "ZodError" || e instanceof SyntaxError)
      return Response.json({ error: "bad request" }, { status: 400 });
    throw e;
  }
}
