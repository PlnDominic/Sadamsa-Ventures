import { requireDealer } from "@/lib/dealer";
import { formatGHS } from "@parts/shared";

export const metadata = { title: "Billing" };
export default async function Billing() {
  const { sb, sub } = await requireDealer();
  const { data: plans } = await sb.from("subscription_plans").select("*").eq("is_active", true).order("price_ghs");
  return (
    <div>
      <h1 className="page-title">Subscription &amp; billing</h1>
      {sub ? <p className="lede">Current status: <b>{sub.status}</b>{sub.end_at ? ` · until ${new Date(sub.end_at).toLocaleDateString("en-GH")}` : ""}</p> : <p className="lede">No active plan yet. Start your trial from the dashboard.</p>}
      <div className="tiles">
        {plans?.map((p) => (
          <div className="stat" key={p.id}><b>{formatGHS(p.price_ghs)}</b><span>{p.name} · per {p.billing_period_days} days · {p.listing_limit ? `${p.listing_limit} active listings` : "unlimited listings"}</span></div>
        ))}
      </div>
      <p className="notice">Online payment with Mobile Money (Hubtel) is coming next. Until then, trials are managed by the platform administrator.</p>
    </div>
  );
}
