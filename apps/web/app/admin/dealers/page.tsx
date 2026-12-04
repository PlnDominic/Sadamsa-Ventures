import { requireStaff } from "@/lib/admin";

export const metadata = { title: "Dealers" };
const TABS = [["pending", "Awaiting review"], ["needs_info", "Needs info"], ["verified", "Verified"], ["rejected", "Rejected"], ["suspended", "Suspended"], ["all", "All"]] as const;

export default async function Dealers({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const { sb } = await requireStaff(["admin"]);
  const sp = await searchParams, tab = TABS.find((t) => t[0] === sp.tab)?.[0] ?? "pending";
  let q = sb.from("dealers").select("id,business_name,dealer_type,verification_status,status,created_at,dealer_subscriptions(status,end_at),dealer_locations(city,locality,is_primary)").order("created_at", { ascending: false }).limit(100);
  if (tab === "suspended") q = q.eq("status", "suspended"); else if (tab !== "all") q = q.eq("verification_status", tab);
  if (sp.q) q = q.ilike("business_name", `%${sp.q.replace(/[%,]/g, "")}%`);
  const { data: rows } = await q;
  return (
    <div>
      <h1 className="page-title">Dealers</h1>
      <div className="tabs">{TABS.map(([k, l]) => <a key={k} className={`tab ${k === tab ? "on" : ""}`} href={`/admin/dealers?tab=${k}`}>{l}</a>)}</div>
      <form className="admin-form" style={{ marginTop: 12 }}><input type="hidden" name="tab" value={tab} /><input className="control" name="q" defaultValue={sp.q} placeholder="Search shop name" /><button className="btn flat secondary sm" style={{ marginTop: 0 }}>Search</button></form>
      {!rows?.length ? <p className="lede" style={{ marginTop: 24 }}>No dealers here.</p> : (
        <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Shop</th><th>Verification</th><th>Status</th><th>Location</th><th>Plan</th><th>Joined</th></tr></thead><tbody>
          {rows.map((d) => {
            const loc = (d.dealer_locations as unknown as { city: string; locality: string; is_primary: boolean }[] | null)?.find((l) => l.is_primary);
            const subs = (d.dealer_subscriptions as unknown as { status: string; end_at: string | null }[] | null) ?? [];
            return <tr key={d.id}><td><a className="inq-title" href={`/admin/dealers/${d.id}`}>{d.business_name}</a><div className="meta">{d.dealer_type}</div></td>
              <td><span className={`pill ${d.verification_status === "verified" ? "ok" : d.verification_status === "pending" ? "pop" : ""}`}>{d.verification_status.replace("_", " ")}</span></td>
              <td>{d.status}</td><td>{[loc?.locality, loc?.city].filter(Boolean).join(", ") || "—"}</td><td>{subs.length ? subs[subs.length - 1].status : "none"}</td><td>{new Date(d.created_at).toLocaleDateString("en-GH")}</td></tr>;
          })}
        </tbody></table></div>
      )}
    </div>
  );
}
