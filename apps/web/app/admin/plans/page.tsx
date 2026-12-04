import { redirect } from "next/navigation";
import { requireStaff, back } from "@/lib/admin";
import { formatGHS } from "@parts/shared";

export const metadata = { title: "Plans" };

async function save(fd: FormData) {
  "use server";
  const { sb } = await requireStaff(["admin"]);
  const id = String(fd.get("id") ?? "");
  const num = (k: string) => { const v = String(fd.get(k) ?? "").trim(); return v === "" ? null : Number(v); };
  const row = { name: String(fd.get("name") ?? "").trim(), price_ghs: num("price_ghs"), billing_period_days: num("billing_period_days") ?? 30, listing_limit: num("listing_limit"), grace_days: num("grace_days") ?? 7, is_active: fd.get("is_active") === "on" };
  if (!row.name || row.price_ghs == null || !(row.price_ghs >= 0) || row.billing_period_days < 1 || row.grace_days < 0 || (row.listing_limit != null && row.listing_limit < 1)) redirect(back("/admin/plans", { error: "Check the plan values." }));
  const { error } = id ? await sb.from("subscription_plans").update(row).eq("id", id) : await sb.from("subscription_plans").insert(row);
  redirect(back("/admin/plans", error ? { error: "Could not save the plan." } : { done: "Plan saved." }));
}

export default async function Plans({ searchParams }: { searchParams: Promise<{ error?: string; done?: string }> }) {
  const { sb } = await requireStaff(["admin"]);
  const sp = await searchParams;
  const { data: plans } = await sb.from("subscription_plans").select("*").order("price_ghs");
  const Form = ({ p }: { p?: NonNullable<typeof plans>[number] }) => (
    <form action={save} className="form-card">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="row3">
        <label className="field"><span>Name</span><input className="control" name="name" required defaultValue={p?.name} /></label>
        <label className="field"><span>Price (GH₵)</span><input className="control" name="price_ghs" type="number" step="0.01" min="0" required defaultValue={p?.price_ghs} /></label>
        <label className="field"><span>Period (days)</span><input className="control" name="billing_period_days" type="number" min="1" defaultValue={p?.billing_period_days ?? 30} /></label>
      </div>
      <div className="row3">
        <label className="field"><span>Listing limit (blank = unlimited)</span><input className="control" name="listing_limit" type="number" min="1" defaultValue={p?.listing_limit ?? ""} /></label>
        <label className="field"><span>Grace days</span><input className="control" name="grace_days" type="number" min="0" defaultValue={p?.grace_days ?? 7} /></label>
        <label className="check" style={{ alignSelf: "end", minHeight: 44 }}><input type="checkbox" name="is_active" defaultChecked={p?.is_active ?? true} /> <span>Available to dealers</span></label>
      </div>
      <button className="btn sm" style={{ alignSelf: "flex-start" }}>{p ? "Save plan" : "Create plan"}</button>
    </form>
  );
  return (
    <div>
      <h1 className="page-title">Plans</h1>
      <p className="lede">Changing a plan affects new purchases only. Existing subscriptions keep the price and limits they were bought with.</p>
      {sp.error && <p className="err" role="alert">{sp.error}</p>}{sp.done && <p className="notice" role="status">{sp.done}</p>}
      {(plans ?? []).map((p) => <div key={p.id} style={{ marginBottom: 18 }}><p className="sub-h" style={{ margin: "0 0 8px" }}>{p.name} <span className="meta">{formatGHS(Number(p.price_ghs))} · {p.is_active ? "active" : "hidden"}</span></p><Form p={p} /></div>)}
      <h2 className="sub-h">New plan</h2><Form />
    </div>
  );
}
