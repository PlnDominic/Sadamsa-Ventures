import { redirect } from "next/navigation";
import { requireDealer } from "@/lib/dealer";
import { CONDITIONS, STOCK } from "@parts/shared";

export const metadata = { title: "Part requests" };
const URGENCY: Record<string, string> = { today: "Needed today", this_week: "This week", flexible: "Flexible" };

async function sendOffer(fd: FormData) {
  "use server";
  const { sb, dealer } = await requireDealer();
  const id = String(fd.get("request_id")), back = "/dealer/requests";
  const price = Number(fd.get("price_ghs"));
  const condition = String(fd.get("condition")), availability = String(fd.get("availability"));
  if (!(price > 0) || !(condition in CONDITIONS) || !(availability in STOCK)) redirect(`${back}?error=${encodeURIComponent("Enter a price and choose condition and availability.")}`);
  const { error } = await sb.from("offers").insert({ request_id: id, dealer_id: dealer.id, price_ghs: price, condition, availability, fitment_note: String(fd.get("fitment_note") ?? "").trim().slice(0, 300) || null });
  redirect(error ? `${back}?error=${encodeURIComponent(error.code === "23505" ? "You already replied to this request." : error.message)}` : `${back}?sent=1`);
}

export default async function Requests({ searchParams }: { searchParams: Promise<{ error?: string; sent?: string }> }) {
  const { sb, dealer, user } = await requireDealer();
  const sp = await searchParams;
  const [{ data: reqs }, { data: mine }] = await Promise.all([
    sb.from("part_requests").select("id,part_description,part_number,year,urgency,created_at,regions(name),vehicle_models(canonical_name,vehicle_makes(canonical_name)),part_categories(name)")
      .in("status", ["open", "offers_received"]).neq("buyer_user_id", user.id).order("created_at", { ascending: false }).limit(50),
    sb.from("offers").select("request_id").eq("dealer_id", dealer.id),
  ]);
  const replied = new Set((mine ?? []).map((o) => o.request_id));
  return (
    <div>
      <h1 className="page-title">Part requests</h1>
      <p className="lede">Buyers looking for a part. Send a price and the buyer can contact you. Buyer phone numbers stay private until they choose to call you.</p>
      {sp.error && <p className="err" role="alert">{sp.error}</p>}
      {sp.sent && <p className="notice" role="status">Offer sent. The buyer will see it in their requests.</p>}
      {!reqs?.length ? <p className="lede" style={{ marginTop: 28 }}>No open requests right now. Check back soon.</p> : (
        <div className="inq-list">
          {reqs.map((r) => {
            const vm = r.vehicle_models as unknown as { canonical_name: string; vehicle_makes: { canonical_name: string } | null } | null;
            const region = (r.regions as unknown as { name: string } | null)?.name, cat = (r.part_categories as unknown as { name: string } | null)?.name;
            return (
              <article className="inq" key={r.id}>
                <header><b className="inq-title">{r.part_description}</b><span className="meta">{vm ? `${vm.vehicle_makes?.canonical_name ?? ""} ${vm.canonical_name}` : "Any vehicle"}{r.year ? ` · ${r.year}` : ""}</span>{r.urgency && <span className={`pill ${r.urgency === "today" ? "pop" : ""}`}>{URGENCY[r.urgency] ?? r.urgency}</span>}</header>
                <p className="meta">{[cat, r.part_number && `Part no. ${r.part_number}`, region].filter(Boolean).join(" · ")}</p>
                {replied.has(r.id) ? <span className="pill ok" style={{ alignSelf: "flex-start" }}>You replied</span> : (
                  <form action={sendOffer} className="enq">
                    <input type="hidden" name="request_id" value={r.id} />
                    <div className="row3">
                      <input className="control" name="price_ghs" type="number" min="1" step="0.01" placeholder="Price (GH₵)" required />
                      <select className="control" name="condition" required defaultValue="">{<option value="" disabled>Condition</option>}{Object.entries(CONDITIONS).filter(([k]) => k !== "unknown").map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                      <select className="control" name="availability" required defaultValue="">{<option value="" disabled>Availability</option>}{Object.entries(STOCK).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>
                    </div>
                    <input className="control" name="fitment_note" maxLength={300} placeholder="Note to buyer (fits which trim? warranty? delivery?)" />
                    <button className="btn pop sm" style={{ alignSelf: "flex-start" }}>Send offer</button>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
