import "server-only";
import { createHash } from "crypto";
import { createClient } from "./supabase/server";

export const isUuid = (s: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s);

/** Salted hash of caller IP (+ UA): used only for rate limiting, never stored raw. */
export function clientHash(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || req.headers.get("x-real-ip") || "unknown";
  return createHash("sha256").update(`${process.env.CONTACT_HASH_SALT ?? "dev-salt"}|${ip}`).digest("hex");
}
export async function currentUserId() {
  const { data: { user } } = await (await createClient()).auth.getUser();
  return user?.id ?? null;
}
export function errorResponse(message: string) {
  const map: Record<string, [number, string]> = {
    rate_limited: [429, "Too many requests. Please try again in a while."],
    listing_unavailable: [404, "This listing is no longer available."],
    invalid_message: [400, "Please write a short message (5–1000 characters)."],
    phone_required: [400, "Please add your phone number so the dealer can reply."],
    consent_required: [400, "Please tick the box to let the dealer contact you."],
  };
  const hit = Object.entries(map).find(([k]) => message.includes(k));
  return Response.json({ error: hit ? hit[1][1] : "Something went wrong." }, { status: hit ? hit[1][0] : 500 });
}
