import { redirect } from "next/navigation";
import { requireStaff, back, friendly, ago } from "@/lib/admin";
import { ActionButton } from "@/components/dealer/ActionButton";

export const metadata = { title: "Reports" };
const TABS = [["open", "Open", ["open", "reviewing"]], ["closed", "Closed", ["actioned", "dismissed"]]] as const;

async function resolve(fd: FormData) {
  "use server";
  const { sb } = await requireStaff();
  const { error } = await sb.rpc("admin_resolve_report", { p_report: String(fd.get("id")), p_action: String(fd.get("action")), p_resolution: String(fd.get("resolution") ?? "").trim() || null });
  redirect(back("/admin/reports", error ? { error: friendly(error.message) } : { done: "Report updated." }));
}

export default async function Reports({ searchParams }: { searchParams: Promise<{ tab?: string; error?: string; done?: string }> }) {
  const { sb, role } = await requireStaff();
  const sp = await searchParams, tab = TABS.find((t) => t[0] === sp.tab) ?? TABS[0];
  const { data: rows } = await sb.from("reports").select("id,target_type,target_id,reason,notes,status,resolution,created_at").in("status", [...tab[2]]).order("created_at", { ascending: false }).limit(50);
  const ids = (rows ?? []).filter((r) => r.target_type === "listing").map((r) => r.target_id);
  const { data: ls } = ids.length ? await sb.from("listings").select("id,title,status,dealer_id").in("id", ids) : { data: [] };
  const L = new Map((ls ?? []).map((l) => [l.id, l]));
  return (
    <div>
      <h1 className="page-title">Reports</h1>
      <div className="tabs">{TABS.map((t) => <a key={t[0]} className={`tab ${t[0] === tab[0] ? "on" : ""}`} href={`/admin/reports?tab=${t[0]}`}>{t[1]}</a>)}</div>
      {sp.error && <p className="err" role="alert">{sp.error}</p>}{sp.done && <p className="notice" role="status">{sp.done}</p>}
      {!rows?.length ? <p className="lede" style={{ marginTop: 24 }}>Nothing here.</p> : (
        <div className="inq-list">{rows.map((r) => {
          const l = L.get(r.target_id);
          return (
            <article className="inq" key={r.id}>
              <header>
                <b className="inq-title">{r.reason}</b><span className="meta">{r.target_type} · {ago(r.created_at)}</span><span className={`pill ${r.status === "open" ? "pop" : ""}`}>{r.status}</span>
              </header>
              {r.target_type === "listing" && <p className="meta"><a href={`/listing/${r.target_id}`} target="_blank" rel="noopener noreferrer">{l ? l.title : "Listing"}</a>{l ? ` · ${l.status}` : " · not visible"}{l && role === "admin" && <> · <a href={`/admin/dealers/${l.dealer_id}`}>Dealer</a></>}</p>}
              {r.target_type === "dealer" && role === "admin" && <p className="meta"><a href={`/admin/dealers/${r.target_id}`}>Open dealer</a></p>}
              {r.notes && <p className="inq-msg">{r.notes}</p>}
              {r.resolution && <p className="meta">Resolution: {r.resolution}</p>}
              {r.status === "open" || r.status === "reviewing" ? (
                <>
                  <form action={resolve} className="admin-form"><input type="hidden" name="id" value={r.id} />
                    <select className="control" name="action" defaultValue={r.target_type === "listing" ? "remove_listing" : "note"}>
                      {r.target_type === "listing" && <option value="remove_listing">Remove listing</option>}
                      {role === "admin" && r.target_type !== "inquiry" && <option value="suspend_dealer">Suspend dealer</option>}
                      <option value="note">Close with note</option></select>
                    <input className="control" name="resolution" required minLength={3} maxLength={300} placeholder="Reason / resolution (logged)" style={{ minWidth: 240 }} />
                    <button className="btn flat sm" style={{ marginTop: 0 }}>Apply</button></form>
                  <div className="inline"><ActionButton action={resolve} fields={{ id: r.id, action: "dismiss" }} label="Dismiss (no action)" /></div>
                </>
              ) : null}
            </article>
          );
        })}</div>
      )}
    </div>
  );
}
