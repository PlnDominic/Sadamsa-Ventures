import { redirect } from "next/navigation";
import { requireDealer } from "@/lib/dealer";
import { formatGHS } from "@parts/shared";

export const metadata = { title: "Dealer dashboard" };
const BILLING: Record<string, string> = { trial: "Free trial", active: "Active", payment_pending: "Payment pending", past_due: "Payment overdue", grace: "Grace period", expired: "Expired", suspended: "Suspended", cancelled: "Cancelled" };
const VERIF: Record<string, string> = { not_submitted: "Not submitted", pending: "Verification pending", verified: "Verified", rejected: "Rejected", needs_info: "More info needed" };

async function startTrial() {
  "use server";
  const { sb, dealer } = await requireDealer();
  const { error } = await sb.rpc("start_trial", { p_dealer: dealer.id });
  redirect(error ? "/dealer?error=" + encodeURIComponent(error.message) : "/dealer?trial=1");
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ welcome?: string; error?: string; trial?: string }> }) {
  const { sb, dealer, sub } = await requireDealer();
  const q = await searchParams;
  const count = async (status?: string, stock?: string) => {
    let r = sb.from("listings").select("id", { count: "exact", head: true }).eq("dealer_id", dealer.id);
    if (status) r = r.eq("status", status); if (stock) r = r.eq("stock_status", stock);
    return (await r).count ?? 0;
  };
  const [active, draft, oos] = await Promise.all([count("active"), count("draft"), count(undefined, "out_of_stock")]);
  const { count: newInq } = await sb.from("inquiries").select("id", { count: "exact", head: true }).eq("dealer_id", dealer.id).in("status", ["new", "sent_to_dealer"]);
  const days = sub?.end_at ? Math.ceil((new Date(sub.end_at).getTime() - Date.now()) / 86400000) : null;
  const canList = sub && ["trial", "active", "grace"].includes(sub.status);

  return (
    <div>
      <h1 className="page-title">{dealer.business_name}</h1>
      <p className="lede"><span className={`pill ${dealer.verification_status === "verified" ? "ok" : ""}`}>{VERIF[dealer.verification_status]}</span></p>
      {q.welcome && <p className="notice">Shop created. {sub ? "" : "Start your free trial below to begin publishing listings."}</p>}
      {q.trial && <p className="notice">Your free trial has started. You can now publish listings.</p>}
      {q.error && <p className="err" role="alert">{q.error}</p>}
      {!sub && <div className="banner-strip"><div><b>Start your free trial</b><br />You need an active plan before listings go live.</div><form action={startTrial}><button className="btn flat">Start free trial</button></form></div>}
      {sub && !canList && <div className="banner-strip warn"><div><b>Subscription {BILLING[sub.status]?.toLowerCase()}</b><br />Publishing is paused until you renew.</div><a className="btn flat" href="/dealer/billing">Renew</a></div>}
      {sub?.status === "trial" && days !== null && days <= 5 && <p className="notice">Your trial ends in {Math.max(days, 0)} day(s).</p>}
      <div className="tiles">
        <div className="stat"><b>{active}</b><span>Active listings</span></div>
        <div className="stat"><b>{draft}</b><span>Drafts</span></div>
        <div className="stat"><b>{oos}</b><span>Out of stock</span></div>
        <a className="stat" href="/dealer/inquiries"><b>{newInq ?? 0}</b><span>Enquiries needing a reply</span></a>
        <div className="stat"><b>{sub ? BILLING[sub.status] : "No plan"}</b><span>{sub?.end_at ? `Renews ${new Date(sub.end_at).toLocaleDateString("en-GH")}` : "Subscription"}</span></div>
        <div className="stat"><b>{sub ? formatGHS(sub.price_snapshot) : "—"}</b><span>Current price</span></div>
      </div>
      <div className="quick"><a className="btn flat" href="/dealer/listings/new">Add listing</a><a className="btn flat secondary" href="/dealer/listings">Update stock</a><a className="btn flat secondary" href="/dealer/inquiries">View enquiries</a></div>
      <p className="hint">Tip: add clear photos and part numbers to help buyers find your parts.</p>
    </div>
  );
}
