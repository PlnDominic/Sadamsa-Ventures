import { notFound, redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export type StaffRole = "admin" | "moderator" | "catalogue_editor";

/** Staff gate. Signed-out → login; signed-in non-staff → 404 (the console's existence isn't advertised).
 *  Real authorization is enforced by the database functions and RLS; this only decides what to render. */
export async function requireStaff(roles: StaffRole[] = ["admin", "moderator"]) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/admin");
  const { data: p } = await sb.from("profiles").select("role").eq("id", user.id).maybeSingle();
  const role = p?.role as string | undefined;
  if (!role || !(roles as string[]).includes(role)) notFound();
  return { sb, user, role: role as StaffRole };
}
export const back = (path: string, params: Record<string, string>) => `${path}${path.includes("?") ? "&" : "?"}${new URLSearchParams(params)}`;
const MSG: Record<string, string> = {
  admin_only: "Only admins can do that.", staff_only: "Staff only.", reason_required: "A reason is required for this action.", not_found: "Not found.",
  cannot_change_self: "You can't change your own role.", invalid_days: "Choose 1–366 days.", not_a_listing: "This report isn't about a listing.", no_dealer: "No dealer to suspend.",
};
export const friendly = (m: string) => Object.entries(MSG).find(([k]) => m.includes(k))?.[1] ?? "Something went wrong. Try again.";
export const ago = (iso: string) => { const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString("en-GH", { day: "numeric", month: "short", year: "numeric" }); };
