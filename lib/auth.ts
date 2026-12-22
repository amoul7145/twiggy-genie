import { createHash, randomBytes } from "node:crypto";
import { db } from "./db";

const hash = (token: string) => createHash("sha256").update(token).digest("hex");

export async function createToken(userId: string) {
  const token = randomBytes(32).toString("base64url");
  await db()`insert into api_tokens (token_hash, user_id, expires_at)
             values (${hash(token)}, ${userId}, now() + interval '30 days')`;
  return token;
}

/** Returns the user id for a "Bearer <token>" header, or null. */
export async function userIdFromHeader(header: string | null) {
  if (!header?.startsWith("Bearer ")) return null;
  const rows = await db()`select user_id from api_tokens
    where token_hash = ${hash(header.slice(7))} and expires_at > now()`;
  return (rows[0]?.user_id as string | undefined) ?? null;
}
