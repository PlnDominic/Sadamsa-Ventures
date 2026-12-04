import { redirect } from "next/navigation";
import { requireDealer } from "@/lib/dealer";
import { CONDITIONS, STOCK, formatGHS, type Condition, type Stock } from "@parts/shared";

export const metadata = { title: "My listings" };

async function update(formData: FormData) {
  "use server";
  const { sb, dealer } = await requireDealer();
  const id = String(formData.get("id")), patch: Record<string, string> = {};
  if (formData.get("status")) patch.status = String(formData.get("status"));
  if (formData.get("stock_status")) { patch.stock_status = String(formData.get("stock_status")); patch.last_confirmed_at = new Date().toISOString(); }
  const { error } = await sb.from("listings").update(patch).eq("id", id).eq("dealer_id", dealer.id);
  redirect("/dealer/listings" + (error ? "?error=" + encodeURIComponent(error.message) : ""));
}

export default async function Listings({ searchParams }: { searchParams: Promise<{ error?: string; created?: string }> }) {
  const { sb, dealer } = await requireDealer();
  const q = await searchParams;
  const { data: rows } = await sb.from("listings").select("id,title,price_type,price_ghs,condition,status,stock_status,updated_at").eq("dealer_id", dealer.id).neq("status", "archived").order("updated_at", { ascending: false });
  return (
    <div>
      <div className="head-row"><h1 className="page-title">My listings</h1><a className="btn flat" href="/dealer/listings/new">Add listing</a></div>
      {q.created && <p className="notice">Listing saved.</p>}
      {q.error && <p className="err" role="alert">{q.error}</p>}
      {!rows?.length ? <p className="lede">No listings yet. Add your first part to start appearing in search.</p> : (
        <div className="lrows">
          {rows.map((r) => (
            <div className="lrow" key={r.id}>
              <div><b>{r.title}</b><div className="meta">{CONDITIONS[r.condition as Condition]} · {r.price_type === "quote_required" ? "Request quote" : formatGHS(r.price_ghs)}</div></div>
              <span className={`pill ${r.status === "active" ? "ok" : ""}`}>{r.status}</span>
              <form action={update} className="inline"><input type="hidden" name="id" value={r.id} />
                <select className="control mini-sel" name="stock_status" defaultValue={r.stock_status} aria-label="Stock">{Object.entries(STOCK).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                <button className="btn flat secondary sm">Update stock</button></form>
              <form action={update} className="inline"><input type="hidden" name="id" value={r.id} />
                {r.status === "active" ? <button name="status" value="paused" className="btn flat secondary sm">Pause</button> : <button name="status" value="active" className="btn flat sm">Publish</button>}
                <button name="status" value="sold" className="btn flat secondary sm">Sold</button><button name="status" value="archived" className="btn flat secondary sm">Archive</button></form>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
