import { requireStaff, ago } from "@/lib/admin";

export const metadata = { title: "Overview" };

export default async function Overview() {
  const { sb, role } = await requireStaff();
  const c = async (table: string, f: (q: any) => any) => (await f(sb.from(table).select("id", { count: "exact", head: true }))).count ?? 0; // eslint-disable-line @typescript-eslint/no-explicit-any
  const soon = new Date(Date.now() + 7 * 86400000).toISOString();
  const [pending, reports, listings, dealers, expiring, requests, { data: log }] = await Promise.all([
    c("dealers", (q) => q.in("verification_status", ["pending", "needs_info"])),
    c("reports", (q) => q.eq("status", "open")),
    c("listings", (q) => q.eq("status", "active")),
    c("dealers", (q) => q.eq("status", "active")),
    c("dealer_subscriptions", (q) => q.in("status", ["trial", "active"]).lte("end_at", soon)),
    c("part_requests", (q) => q.in("status", ["open", "offers_received"])),
    sb.from("audit_logs").select("id,action,entity_type,reason,created_at").order("created_at", { ascending: false }).limit(8),
  ]);
  const tiles: [string, number, string?][] = role === "admin"
    ? [["Awaiting verification", pending, "/admin/dealers?tab=pending"], ["Open reports", reports, "/admin/reports"], ["Subscriptions ending in 7 days", expiring, "/admin/dealers"], ["Active dealers", dealers], ["Active listings", listings], ["Open part requests", requests]]
    : [["Open reports", reports, "/admin/reports"], ["Active listings", listings]];
  return (
    <div>
      <h1 className="page-title">Overview</h1>
      <div className="tiles">{tiles.map(([k, v, href]) => <a key={k} href={href ?? "#"} className="stat"><b className={v && href ? "pop-text" : ""}>{v}</b><span>{k}</span></a>)}</div>
      <h2 className="sub-h">Recent admin activity</h2>
      {!log?.length ? <p className="lede">Nothing yet.</p> : <ul className="plain">{log.map((l) => <li key={l.id}><b>{l.action.replace(/_/g, " ")}</b> · {l.entity_type} <span className="meta">{ago(l.created_at)}{l.reason ? ` — ${l.reason}` : ""}</span></li>)}</ul>}
    </div>
  );
}
