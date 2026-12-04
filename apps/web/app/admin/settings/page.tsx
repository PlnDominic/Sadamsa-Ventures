import { redirect } from "next/navigation";
import { requireStaff, back } from "@/lib/admin";

export const metadata = { title: "Settings" };

async function save(fd: FormData) {
  "use server";
  const { sb } = await requireStaff(["admin"]);
  const n = (k: string, min: number, max: number) => { const v = Number(fd.get(k)); if (!Number.isFinite(v) || v < min || v > max) redirect(back("/admin/settings", { error: `Check ${k.replace(/_/g, " ")}.` })); return Math.round(v); };
  const rows = [
    { key: "trial", value: { enabled: fd.get("trial_enabled") === "on", days: n("trial_days", 1, 90), plan_name: String(fd.get("trial_plan") ?? "Starter").trim() || "Starter" } },
    { key: "allow_publish_while_verification_pending", value: { enabled: fd.get("publish_pending") === "on" } },
    { key: "listing_expiry_days", value: { used: n("expiry_used", 7, 365), new: n("expiry_new", 7, 730) } },
    { key: "contact_reveal_limit_per_hour", value: { anon: n("limit_anon", 1, 200), user: n("limit_user", 1, 500) } },
  ].map((r) => ({ ...r, updated_at: new Date().toISOString() }));
  const { error } = await sb.from("app_settings").upsert(rows);
  redirect(back("/admin/settings", error ? { error: "Could not save settings." } : { done: "Settings saved." }));
}

export default async function Settings({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const { sb } = await requireStaff(["admin"]);
  const sp = await searchParams;
  const { data } = await sb.from("app_settings").select("key,value");
  const S = Object.fromEntries((data ?? []).map((r) => [r.key, r.value as Record<string, unknown>]));
  const t = S.trial ?? {}, ex = S.listing_expiry_days ?? {}, lim = S.contact_reveal_limit_per_hour ?? {};
  return (
    <div className="narrow-form">
      <h1 className="page-title">Settings</h1>
      {sp.error && <p className="err" role="alert">{sp.error}</p>}{sp.done && <p className="notice" role="status">{sp.done}</p>}
      <form action={save} className="form-card">
        <h2>Free trial</h2>
        <label className="check"><input type="checkbox" name="trial_enabled" defaultChecked={t.enabled !== false} /> <span>Offer new dealers a free trial</span></label>
        <div className="row2"><label className="field"><span>Trial length (days)</span><input className="control" name="trial_days" type="number" defaultValue={Number(t.days ?? 14)} /></label>
          <label className="field"><span>Plan used for the trial</span><input className="control" name="trial_plan" defaultValue={String(t.plan_name ?? "Starter")} /></label></div>
        <h2>Publishing</h2>
        <label className="check"><input type="checkbox" name="publish_pending" defaultChecked={(S.allow_publish_while_verification_pending?.enabled as boolean) ?? true} /> <span>Let dealers publish while verification is pending</span></label>
        <div className="row2"><label className="field"><span>Used-part listing expiry (days)</span><input className="control" name="expiry_used" type="number" defaultValue={Number(ex.used ?? 60)} /></label>
          <label className="field"><span>New-part listing expiry (days)</span><input className="control" name="expiry_new" type="number" defaultValue={Number(ex.new ?? 180)} /></label></div>
        <h2>Contact reveal limits (per hour)</h2>
        <div className="row2"><label className="field"><span>Signed-out visitors</span><input className="control" name="limit_anon" type="number" defaultValue={Number(lim.anon ?? 10)} /></label>
          <label className="field"><span>Signed-in users</span><input className="control" name="limit_user" type="number" defaultValue={Number(lim.user ?? 30)} /></label></div>
        <button className="btn sm" style={{ alignSelf: "flex-start" }}>Save settings</button>
      </form>
    </div>
  );
}
