import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export async function requireUser(next = "/dealer") {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return { sb, user };
}
// Phone columns are not readable by the API roles (see migration 8); use dealer_private_contact() when you need them.
const DEALER_COLS = "id,owner_user_id,business_name,slug,dealer_type,description,logo_key,verification_status,status,created_at";
export async function requireDealer() {
  const { sb, user } = await requireUser();
  // Active dealers are publicly readable, so scope explicitly to this user's own shop (owner first, then staff membership).
  let { data: dealer } = await sb.from("dealers").select(DEALER_COLS).eq("owner_user_id", user.id).is("deleted_at", null).order("created_at").limit(1).maybeSingle();
  if (!dealer) {
    const { data: staff } = await sb.from("dealer_staff").select("dealer_id").eq("user_id", user.id).limit(1).maybeSingle();
    if (staff) ({ data: dealer } = await sb.from("dealers").select(DEALER_COLS).eq("id", staff.dealer_id).is("deleted_at", null).maybeSingle());
  }
  if (!dealer) redirect("/dealer/register");
  const { data: sub } = await sb.from("dealer_subscriptions").select("*").eq("dealer_id", dealer.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return { sb, user, dealer, sub };
}
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
