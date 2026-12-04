import { notFound, redirect } from "next/navigation";
import { requireStaff, back, friendly, ago } from "@/lib/admin";
import { formatGHS } from "@parts/shared";

export const metadata = { title: "Dealer" };
const isUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

async function review(fd: FormData) {
  "use server";
  const { sb } = await requireStaff(["admin"]);
  const id = String(fd.get("id")), here = `/admin/dealers/${id}`;
  const [verification, status] = String(fd.get("state")).split(":");
  const { error } = await sb.rpc("admin_review_dealer", { p_dealer: id, p_verification: verification, p_status: status, p_reason: String(fd.get("reason") ?? "").trim() || null });
  redirect(back(here, error ? { error: friendly(error.message) } : { done: "Updated." }));
}
async function grant(fd: FormData) {
  "use server";
  const { sb } = await requireStaff(["admin"]);
  const id = String(fd.get("id")), here = `/admin/dealers/${id}`;
  const { error } = await sb.rpc("admin_grant_subscription", { p_dealer: id, p_plan: String(fd.get("plan")), p_days: Number(fd.get("days")), p_reason: String(fd.get("reason") ?? "").trim() });
  redirect(back(here, error ? { error: friendly(error.message) } : { done: "Subscription granted." }));
}

export default async function DealerDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; done?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  if (!isUuid(id)) notFound();
  const { sb } = await requireStaff(["admin"]);
  const { data: d } = await sb.from("dealers").select("id,business_name,dealer_type,description,verification_status,status,created_at,owner_user_id").eq("id", id).maybeSingle();
  if (!d) notFound();
  const [{ data: priv }, { data: loc }, { data: subs }, { data: plans }, { count: listings }, { data: owner }, { data: log }] = await Promise.all([
    sb.rpc("dealer_private_contact", { p_dealer: id }),
    sb.from("dealer_locations").select("city,locality,address,ghanapost_gps").eq("dealer_id", id).eq("is_primary", true).maybeSingle(),
    sb.from("dealer_subscriptions").select("id,status,start_at,end_at,price_snapshot,plan_snapshot,created_at").eq("dealer_id", id).order("created_at", { ascending: false }).limit(5),
    sb.from("subscription_plans").select("id,name").order("price_ghs"),
    sb.from("listings").select("id", { count: "exact", head: true }).eq("dealer_id", id).eq("status", "active"),
    sb.from("profiles").select("phone,display_name").eq("id", d.owner_user_id).maybeSingle(),
    sb.from("audit_logs").select("id,action,reason,created_at").eq("entity_id", id).order("created_at", { ascending: false }).limit(10),
  ]);
  const ph = priv?.[0] as { public_phone: string; whatsapp_phone: string | null } | undefined;
  const rows: [string, string | null | undefined][] = [["Type", d.dealer_type], ["Shop phone", ph?.public_phone], ["WhatsApp", ph?.whatsapp_phone], ["Owner", [owner?.display_name, owner?.phone].filter(Boolean).join(" · ")], ["Location", [loc?.locality, loc?.city].filter(Boolean).join(", ")], ["Address", loc?.address], ["GhanaPost GPS", loc?.ghanapost_gps], ["Active listings", String(listings ?? 0)], ["Joined", new Date(d.created_at).toLocaleDateString("en-GH")]];
  return (
    <div>
      <a className="meta" href="/admin/dealers">← Dealers</a>
      <h1 className="page-title">{d.business_name}</h1>
      <p className="lede"><span className={`pill ${d.verification_status === "verified" ? "ok" : d.verification_status === "pending" ? "pop" : ""}`}>{d.verification_status.replace("_", " ")}</span> <span className="pill">{d.status}</span></p>
      {sp.error && <p className="err" role="alert">{sp.error}</p>}{sp.done && <p className="notice" role="status">{sp.done}</p>}
      <dl className="kv">{rows.map(([k, v]) => <div key={k} style={{ display: "contents" }}><dt>{k}</dt><dd>{v || "—"}</dd></div>)}</dl>
      {d.description && <p className="inq-msg">{d.description}</p>}

      <h2 className="sub-h">Review</h2>
      <p className="meta">Verification documents are not uploaded in v1. Check the shop by phone or visit, then decide. A reason is required to reject, request info or suspend, and is logged.</p>
      <form action={review} className="form-card"><input type="hidden" name="id" value={d.id} />
        <label className="field"><span>Set state</span><select className="control" name="state" defaultValue={`${d.verification_status}:${d.status}`}>
          <option value="verified:active">Verified · active</option><option value="pending:active">Pending · active</option><option value="needs_info:active">Needs more info · active</option>
          <option value="rejected:active">Rejected · active</option><option value="rejected:suspended">Rejected · suspended</option><option value={`${d.verification_status}:suspended`}>Suspend (keep verification)</option></select></label>
        <label className="field"><span>Reason (shown in audit log)</span><input className="control" name="reason" maxLength={300} placeholder="e.g. Visited shop in Abossey Okai, confirmed stock" /></label>
        <button className="btn sm" style={{ alignSelf: "flex-start" }}>Save decision</button></form>

      <h2 className="sub-h">Subscription</h2>
      {!subs?.length ? <p className="lede">No subscription yet.</p> : <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Status</th><th>Plan</th><th>Ends</th><th>Price</th></tr></thead><tbody>{subs.map((s) => <tr key={s.id}><td>{s.status}</td><td>{(s.plan_snapshot as { name?: string })?.name ?? "—"}</td><td>{s.end_at ? new Date(s.end_at).toLocaleDateString("en-GH") : "—"}</td><td>{formatGHS(Number(s.price_snapshot))}</td></tr>)}</tbody></table></div>}
      <form action={grant} className="admin-form" style={{ marginTop: 14 }}><input type="hidden" name="id" value={d.id} />
        <label className="field"><span>Grant plan</span><select className="control" name="plan">{(plans ?? []).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
        <label className="field"><span>Days</span><input className="control" name="days" type="number" min="1" max="366" defaultValue={30} style={{ width: 90 }} /></label>
        <label className="field"><span>Reason</span><input className="control" name="reason" required minLength={3} placeholder="e.g. Pilot partner" /></label>
        <button className="btn flat sm" style={{ marginTop: 0 }}>Grant (replaces current)</button></form>

      <h2 className="sub-h">History</h2>
      {!log?.length ? <p className="lede">No admin actions yet.</p> : <ul className="plain">{log.map((l) => <li key={l.id}><b>{l.action.replace(/_/g, " ")}</b><span className="meta">{ago(l.created_at)}{l.reason ? ` — ${l.reason}` : ""}</span></li>)}</ul>}
    </div>
  );
}
