import { createClient } from "@/lib/supabase/server";
import { CONDITIONS, STOCK, formatGHS } from "@parts/shared";
import { ActionButton } from "@/components/dealer/ActionButton";
import { OfferContact } from "@/components/request/OfferContact";
import { redirect } from "next/navigation";

export const metadata = { title: "My requests" };
const STATUS: Record<string, string> = { open: "Waiting for offers", offers_received: "Offers received", contacted: "In touch", fulfilled: "Sorted", closed: "Closed" };

async function closeRequest(fd: FormData) {
  "use server";
  const sb = await createClient();
  const status = String(fd.get("status")) === "fulfilled" ? "fulfilled" : "closed";
  await sb.from("part_requests").update({ status }).eq("id", String(fd.get("id")));   // RLS: owner only
  redirect("/request");
}

type Offer = { id: string; price_ghs: number | null; condition: keyof typeof CONDITIONS | null; availability: keyof typeof STOCK | null; fitment_note: string | null; dealers: { business_name: string; verification_status: string } | null };

export default async function Requests({ searchParams }: { searchParams: Promise<{ posted?: string }> }) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  const sp = await searchParams;
  if (!user) return (
    <div className="container narrow">
      <h1 className="page-title">Request a part</h1>
      <div className="req-hero"><b>Tell dealers what you need</b><span>Describe the part, add a photo if you have one, and verified dealers across Ghana send you prices. Free for buyers.</span><a className="btn pop" href="/login?next=/request/new">Sign in to request</a></div>
      <ol className="steps-mini"><li>Describe the part</li><li>Dealers send offers</li><li>Call or WhatsApp the one you like</li></ol>
    </div>
  );
  const { data: reqs } = await sb.from("part_requests")
    .select("id,part_description,part_number,year,status,created_at,vehicle_models(canonical_name,vehicle_makes(canonical_name)),offers(id,price_ghs,condition,availability,fitment_note,dealers(business_name,verification_status))")
    .order("created_at", { ascending: false }).limit(50);
  return (
    <div className="container narrow-form">
      <h1 className="page-title">My requests</h1>
      <p className="lede">Dealers reply here. You choose who to contact.</p>
      {sp.posted && <p className="notice" role="status">Request posted. Dealers can see it now. Check back soon for offers.</p>}
      <a className="btn pop" href="/request/new">+ New request</a>
      {!reqs?.length ? <p className="lede" style={{ marginTop: 28 }}>You haven&apos;t requested anything yet.</p> : (
        <div className="inq-list">
          {reqs.map((r) => {
            const vm = r.vehicle_models as unknown as { canonical_name: string; vehicle_makes: { canonical_name: string } | null } | null;
            const offers = (r.offers ?? []) as unknown as Offer[];
            const open = r.status === "open" || r.status === "offers_received" || r.status === "contacted";
            return (
              <article className="inq" key={r.id}>
                <header>
                  <b className="inq-title">{r.part_description}</b>
                  <span className="meta">{vm ? `${vm.vehicle_makes?.canonical_name ?? ""} ${vm.canonical_name}` : "Any vehicle"}{r.year ? ` · ${r.year}` : ""}</span>
                  <span className={`pill ${offers.length ? "pop" : ""}`}>{offers.length ? `${offers.length} offer${offers.length > 1 ? "s" : ""}` : STATUS[r.status]}</span>
                </header>
                {offers.map((o) => (
                  <div className="inq offer" key={o.id}>
                    <header><b>{o.dealers?.business_name ?? "Dealer"}{o.dealers?.verification_status === "verified" ? " · Verified" : ""}</b><span className="price">{o.price_ghs ? formatGHS(o.price_ghs) : "Call for price"}</span></header>
                    <p className="meta">{[o.condition && CONDITIONS[o.condition], o.availability && STOCK[o.availability]].filter(Boolean).join(" · ")}</p>
                    {o.fitment_note && <p className="inq-msg">&ldquo;{o.fitment_note}&rdquo;</p>}
                    <OfferContact offerId={o.id} requestTitle={r.part_description} />
                  </div>
                ))}
                {open && <div className="inline"><ActionButton action={closeRequest} fields={{ id: r.id, status: "fulfilled" }} label="I found it" /><ActionButton action={closeRequest} fields={{ id: r.id, status: "closed" }} label="Close request" /></div>}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
