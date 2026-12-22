import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { userIdFromHeader } from "@/lib/auth";
import { createServer } from "@/lib/mcp";

export async function POST(req: Request) {
  const userId = await userIdFromHeader(req.headers.get("authorization"));
  if (!userId) {
    return Response.json({ error: "unauthorized" }, { status: 401, headers: { "WWW-Authenticate": "Bearer" } });
  }
  // Stateless: a new server per request, tied to this user only.
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await createServer(userId).connect(transport);
  return transport.handleRequest(req);
}

const notAllowed = () => new Response(null, { status: 405, headers: { Allow: "POST" } });
export const GET = notAllowed;
export const DELETE = notAllowed;
