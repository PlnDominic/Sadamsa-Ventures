import { redirect } from "next/navigation";
import { requireStaff, back, friendly } from "@/lib/admin";
import { normalizeGhanaPhone } from "@parts/shared";

export const metadata = { title: "Team" };
const ROLES = [["buyer", "Buyer (no staff access)"], ["moderator", "Moderator: reports and listings"], ["catalogue_editor", "Catalogue editor: vehicles and parts data"], ["admin", "Admin: everything"]] as const;

async function setRole(fd: FormData) {
  "use server";
  const { sb } = await requireStaff(["admin"]);
  const phone = normalizeGhanaPhone(String(fd.get("phone") ?? ""));
  if (!phone) redirect(back("/admin/users", { error: "Enter a valid Ghana phone number." }));
  const { error } = await sb.rpc("admin_set_role", { p_phone: phone, p_role: String(fd.get("role")), p_reason: String(fd.get("reason") ?? "").trim() });
  redirect(back("/admin/users", error ? { error: error.message.includes("not_found") ? "No account with that number. They need to sign in once first." : friendly(error.message) } : { done: "Role updated." }));
}

export default async function Team({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const { sb } = await requireStaff(["admin"]);
  const sp = await searchParams;
  const { data: staff } = await sb.from("profiles").select("id,phone,display_name,role").in("role", ["admin", "moderator", "catalogue_editor"]).order("role");
  return (
    <div className="narrow-form">
      <h1 className="page-title">Team</h1>
      <p className="lede">Staff sign in with their phone like everyone else. The person must have signed in once before you can give them a role.</p>
      {sp.error && <p className="err" role="alert">{sp.error}</p>}{sp.done && <p className="notice" role="status">{sp.done}</p>}
      <div className="acct-list">{(staff ?? []).map((s) => <div className="row" key={s.id}><span>{s.display_name || s.phone}<span className="meta"> {s.display_name ? s.phone : ""}</span></span><span className="pill">{s.role.replace("_", " ")}</span></div>)}</div>
      <form action={setRole} className="form-card">
        <div className="row2"><label className="field"><span>Phone number</span><input className="control" name="phone" inputMode="tel" required placeholder="024 123 4567" /></label>
          <label className="field"><span>Role</span><select className="control" name="role" defaultValue="moderator">{ROLES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label></div>
        <label className="field"><span>Reason (logged)</span><input className="control" name="reason" required minLength={3} placeholder="e.g. New support hire" /></label>
        <button className="btn sm" style={{ alignSelf: "flex-start" }}>Change role</button>
      </form>
    </div>
  );
}
