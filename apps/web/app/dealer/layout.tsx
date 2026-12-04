import { createClient } from "@/lib/supabase/server";

export default async function DealerLayout({ children }: { children: React.ReactNode }) {
  let unread = 0;
  try {
    const sb = await createClient();
    const { data: { user } } = await sb.auth.getUser();
    if (user) unread = (await sb.from("inquiries").select("id", { count: "exact", head: true }).in("status", ["new", "sent_to_dealer"])).count ?? 0;   // RLS limits this to the signed-in dealer
  } catch { /* badge is optional */ }
  return (
    <div className="container">
      <nav className="subnav" aria-label="Dealer"><a href="/dealer">Dashboard</a><a href="/dealer/listings">My listings</a><a href="/dealer/inquiries">Enquiries{unread > 0 && <span className="count">{unread}</span>}</a><a href="/dealer/profile">Shop profile</a><a href="/dealer/billing">Billing</a></nav>
      {children}
    </div>
  );
}
