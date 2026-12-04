import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export async function requireUser() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/dealer");
  return { sb, user };
}
export async function requireDealer() {
  const { sb, user } = await requireUser();
  const { data: dealer } = await sb.from("dealers").select("*").is("deleted_at", null).order("created_at").limit(1).maybeSingle();
  if (!dealer) redirect("/dealer/register");
  const { data: sub } = await sb.from("dealer_subscriptions").select("*").eq("dealer_id", dealer.id).order("created_at", { ascending: false }).limit(1).maybeSingle();
  return { sb, user, dealer, sub };
}
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
