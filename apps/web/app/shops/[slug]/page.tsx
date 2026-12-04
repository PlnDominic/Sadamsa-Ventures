import { notFound } from "next/navigation";
import { CONDITIONS, STOCK, formatGHS, type Condition, type Stock } from "@parts/shared";
import { getSupabase } from "@/lib/supabase";
import { imageUrl } from "@/lib/images";

type L = { id: string; title: string; price_type: string; price_ghs: number | null; condition: Condition; stock_status: Stock; listing_images: { storage_key: string; is_primary: boolean }[] };

async function load(slug: string) {
  const sb = getSupabase();
  if (!sb) return null;
  const { data: d } = await sb.from("public_dealers").select("*").eq("slug", slug).maybeSingle();
  if (!d) return null;
  const [{ data: loc }, { data: ls }] = await Promise.all([
    sb.from("dealer_locations").select("address,ghanapost_gps").eq("dealer_id", d.id).eq("is_primary", true).maybeSingle(),
    sb.from("listings").select("id,title,price_type,price_ghs,condition,stock_status,listing_images(storage_key,is_primary)").eq("dealer_id", d.id).eq("status", "active").order("created_at", { ascending: false }).limit(60),
  ]);
  return { d, loc, listings: (ls ?? []) as unknown as L[] };
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const r = await load((await params).slug);
  return r ? { title: r.d.business_name, description: r.d.description ?? `Spare parts from ${r.d.business_name} in ${r.d.city ?? "Ghana"}.` } : { title: "Shop not found" };
}

export default async function Shop({ params }: { params: Promise<{ slug: string }> }) {
  const r = await load((await params).slug);
  if (!r) notFound();
  const { d, loc, listings } = r;
  const place = [d.locality, d.city].filter(Boolean).join(", ");
  const maps = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([d.business_name, loc?.address, d.locality, d.city, "Ghana"].filter(Boolean).join(", "))}`;
  return (
    <div className="container">
      <p className="crumbs"><a href="/shops">← Dealer directory</a></p>
      <header className="shop-head">
        <span className="dir-av lg" aria-hidden>{d.business_name.slice(0, 1).toUpperCase()}</span>
        <div>
          <h1>{d.business_name}</h1>
          <div className="dir-pills">{d.verification_status === "verified" ? <span className="pill ok">Verified</span> : <span className="pill">Not yet verified</span>}{d.dealer_type && <span className="pill">{d.dealer_type}</span>}</div>
          <p className="shop-loc">{[place, loc?.address, loc?.ghanapost_gps].filter(Boolean).join(" · ")} · <a href={maps} target="_blank" rel="noopener noreferrer">Open in Maps</a></p>
        </div>
      </header>
      {d.description && <p className="shop-desc">{d.description}</p>}
      <h2 className="shop-h2">Parts from this shop <small>{listings.length}</small></h2>
      {listings.length === 0 ? (
        <div className="empty"><p>This shop has no active listings right now.</p><a className="btn" href="/request">Request a part</a></div>
      ) : (
        <div className="cards">
          {listings.map((l) => {
            const img = l.listing_images.find((i) => i.is_primary) ?? l.listing_images[0];
            return (
              <a key={l.id} href={`/listing/${l.id}`} className="card">
                <div className="thumb">{img ? <img src={imageUrl(img.storage_key)!} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span>No photo</span>}<span className="badge">{CONDITIONS[l.condition]}</span></div>
                <div className="body"><h3>{l.title}</h3><div className="price">{l.price_type === "quote_required" ? "Request quote" : formatGHS(l.price_ghs)}</div><div className="meta">{STOCK[l.stock_status]}</div></div>
              </a>
            );
          })}
        </div>
      )}
      <p className="hint">Open a listing to call or WhatsApp this shop. Contact numbers are revealed there, not shown publicly.</p>
    </div>
  );
}
