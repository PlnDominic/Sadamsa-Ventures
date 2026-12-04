import { requireStaff, ago } from "@/lib/admin";

export const metadata = { title: "Audit log" };

export default async function Audit() {
  const { sb } = await requireStaff();
  const { data: rows } = await sb.from("audit_logs").select("id,actor_id,action,entity_type,entity_id,reason,created_at,profiles:actor_id(display_name,phone)").order("created_at", { ascending: false }).limit(100);
  return (
    <div>
      <h1 className="page-title">Audit log</h1>
      <p className="lede">Every admin action is recorded here and cannot be edited.</p>
      {!rows?.length ? <p className="lede">Nothing recorded yet.</p> : <div className="tbl-wrap"><table className="tbl"><thead><tr><th>When</th><th>Who</th><th>Action</th><th>On</th><th>Reason</th></tr></thead><tbody>
        {rows.map((r) => { const a = r.profiles as unknown as { display_name: string | null; phone: string | null } | null; return <tr key={r.id}><td>{ago(r.created_at)}</td><td>{a?.display_name || a?.phone || "system"}</td><td>{r.action.replace(/_/g, " ")}</td><td>{r.entity_type}</td><td>{r.reason ?? ""}</td></tr>; })}
      </tbody></table></div>}
    </div>
  );
}
