import { authed } from "@/lib/http";
import { preview } from "@/lib/orders";

export const POST = (req: Request) => authed(req, preview);
