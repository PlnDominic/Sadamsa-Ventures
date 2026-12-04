import { createClient } from "@/lib/supabase/server";

export default async function DealerLayout({ children }: { children: React.ReactNode }) {
  let unread = 0, openReqs = 0;
  try {
    const sb = await createClient();
    const { data: { user } } = await sb.auth.getUser();
    if (user) unread = (await sb.from("inquiries").select("id", { count: "exact", head: true }).in("status", ["new", "sent_to_dealer"])).count ?? 0;   // RLS limits this to the signed-in dealer
    if (user) openReqs = (await sb.from("part_requests").select("id", { count: "exact", head: true }).in("status", ["open", "offers_received"]).neq("buyer_user_id", user.id)).count ?? 0;   // RLS: only requests this dealer may answer
  } catch { /* badge is optional */ }
  return (
    <div className="container">
      <nav className="subnav" aria-label="Dealer"><a href="/dealer">Dashboard</a><a href="/dealer/listings">My listings</a><a href="/dealer/inquiries">Enquiries{unread > 0 && <span className="count">{unread}</span>}</a><a href="/dealer/requests">Part requests{openReqs > 0 && <span className="count">{openReqs}</span>}</a><a href="/dealer/profile">Shop profile</a><a href="/dealer/billing">Billing</a></nav>
      {children}
    </div>
  );
}
