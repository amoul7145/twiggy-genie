import { z } from "zod";
import { userIdFromHeader } from "@/lib/auth";
import { chat } from "@/lib/genie";

export const maxDuration = 60;

const Body = z.object({
  message: z.string().min(1).max(1000),
  history: z.array(z.any()).max(80),
  pending: z.object({ id: z.string(), total: z.number(), largeOk: z.boolean().optional() }).nullable(),
});

export async function POST(req: Request) {
  const userId = await userIdFromHeader(req.headers.get("authorization"));
  if (!userId) return Response.json({ error: "unauthorized" }, { status: 401 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return Response.json({ error: "bad request" }, { status: 400 });
  const { message, history, pending } = body.data;

  const stream = new ReadableStream({
    async start(controller) {
      const emit = (e: object) => controller.enqueue(new TextEncoder().encode(JSON.stringify(e) + "\n"));
      try {
        await chat(userId, history, message, pending, emit);
      } catch (e) {
        console.error(e);
        emit({ type: "text", text: `Error: ${(e as Error).message}` });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson" } });
}
