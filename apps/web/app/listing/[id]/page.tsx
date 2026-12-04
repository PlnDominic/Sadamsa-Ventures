import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { CONDITIONS, CONFIDENCE, STOCK, formatGHS, type Condition, type Confidence, type Stock } from "@parts/shared";
import { getSupabase } from "@/lib/supabase";
import { imageUrl } from "@/lib/images";
import { isUuid } from "@/lib/contact";
import { Gallery } from "@/components/listing/Gallery";
import { ContactPanel } from "@/components/listing/ContactPanel";

type Fit = { year_from: number; year_to: number; confidence: Confidence; model_id: number; vehicle_models: { canonical_name: string; vehicle_makes: { canonical_name: string } | null } | null };

async function load(id: string) {
  const sb = getSupabase();
  if (!sb || !isUuid(id)) return null;
  const { data: l } = await sb.from("listings").select("*, part_categories(name,slug)").eq("id", id).maybeSingle();   // RLS: active + eligible dealer only
  if (!l) return null;
  const [{ data: fits }, { data: ids }, { data: imgs }, { data: dealer }, { data: loc }] = await Promise.all([
    sb.from("listing_fitments").select("year_from,year_to,confidence,model_id,vehicle_models(canonical_name,vehicle_makes(canonical_name))").eq("listing_id", id),
    sb.from("listing_identifiers").select("identifier_type,identifier_value").eq("listing_id", id),
    sb.from("listing_images").select("storage_key,sort_order,is_primary").eq("listing_id", id).order("is_primary", { ascending: false }).order("sort_order"),
    sb.from("public_dealers").select("*").eq("id", l.dealer_id).maybeSingle(),
    sb.from("dealer_locations").select("address,ghanapost_gps,latitude,longitude").eq("dealer_id", l.dealer_id).eq("is_primary", true).maybeSingle(),
  ]);
  return { l, fits: (fits ?? []) as unknown as Fit[], ids: ids ?? [], imgs: imgs ?? [], dealer, loc };
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const d = await load((await params).id);
  if (!d) return { title: "Listing not found" };
  return { title: d.l.title, description: `${d.l.title} — ${formatGHS(d.l.price_ghs)} from ${d.dealer?.business_name ?? "a dealer"} in ${d.dealer?.city ?? "Ghana"}.`, openGraph: { images: imageUrl(d.imgs[0]?.storage_key) ?? undefined } };
}

export default async function ListingPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ model?: string; year?: string }> }) {
  const { id } = await params; const sp = await searchParams;
  const d = await load(id);
  if (!d) notFound();
  const { l, fits, ids, imgs, dealer, loc } = d;

  const selModel = sp.model ? Number(sp.model) : null, selYear = sp.year ? Number(sp.year) : null;
  const match = selModel ? fits.find((f) => f.model_id === selModel && (!selYear || (selYear >= f.year_from && selYear <= f.year_to))) : null;
  const selFit = selModel ? fits.find((f) => f.model_id === selModel)?.vehicle_models : null;
  const vehicleLabel = selFit ? `${selFit.vehicle_makes?.canonical_name ?? ""} ${selFit.canonical_name}${selYear ? ` ${selYear}` : ""}`.trim() : undefined;
  const needsConfirm = !l.is_universal && (!fits.length || fits.every((f) => f.confidence === "unverified"));
  const q = encodeURIComponent([dealer?.business_name, loc?.address, dealer?.locality, dealer?.city, "Ghana"].filter(Boolean).join(", "));
  const directions = loc?.latitude && loc?.longitude ? `https://www.google.com/maps/dir/?api=1&destination=${loc.latitude},${loc.longitude}` : `https://www.google.com/maps/search/?api=1&query=${q}`;
  const urls = imgs.map((i) => imageUrl(i.storage_key)!).filter(Boolean);
  const attrs = Object.entries((l.attributes ?? {}) as Record<string, string>);
  const ldJson = { "@context": "https://schema.org", "@type": "Product", name: l.title, image: urls, description: l.description ?? l.title, itemCondition: l.condition.startsWith("new") ? "https://schema.org/NewCondition" : "https://schema.org/UsedCondition",
    ...(l.price_ghs ? { offers: { "@type": "Offer", priceCurrency: "GHS", price: l.price_ghs, availability: l.stock_status === "out_of_stock" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock" } } : {}) };

  return (
    <div className="container listing">
      <nav className="crumbs" aria-label="Breadcrumb"><a href="/">Home</a> › <a href={`/search?category=${l.category_id}`}>{l.part_categories?.name ?? "Parts"}</a> › <span>{l.title}</span></nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ldJson).replace(/</g, "\\u003c") }} />
      <div className="ldetail">
        <div><Gallery urls={urls} alt={l.title} />
          {selModel && (match ? <p className="fitbanner ok">✓ Listed as fitting your {vehicleLabel} ({CONFIDENCE[match.confidence].toLowerCase()})</p> : <p className="fitbanner warn">This part isn&apos;t listed for your selected vehicle. Confirm fitment with the dealer before you buy.</p>)}
        </div>
        <div className="linfo">
          <span className="pill">{CONDITIONS[l.condition as Condition]}</span>
          <h1>{l.title}</h1>
          <div className="lprice">{l.price_type === "quote_required" ? "Request quote" : formatGHS(l.price_ghs)}{l.price_type === "negotiable" && <small> · negotiable</small>}</div>
          <div className={`status ${l.stock_status === "in_stock" ? "ok" : l.stock_status === "out_of_stock" ? "bad" : "warn"}`}>{STOCK[l.stock_status as Stock]}{l.quantity ? ` · ${l.quantity} available` : ""}</div>

          {needsConfirm && <p className="fitbanner warn">Confirm fitment with the dealer before purchase.</p>}
          <div className="fitchips">{l.is_universal && <span className="chip static">Universal part</span>}{fits.map((f, i) => <span key={i} className="chip static">Fits {f.year_from === f.year_to ? f.year_from : `${f.year_from}–${f.year_to}`} {f.vehicle_models?.vehicle_makes?.canonical_name} {f.vehicle_models?.canonical_name} <em>({CONFIDENCE[f.confidence].replace(" fit", "").replace("Confirm fitment with dealer", "unverified").toLowerCase()})</em></span>)}</div>

          <ContactPanel listingId={l.id} title={l.title} vehicle={vehicleLabel} directionsUrl={directions} inStock={l.stock_status !== "out_of_stock"} />

          <div className="dealercard">
            <b>{dealer?.business_name}</b>{dealer?.verification_status === "verified" ? <span className="pill ok">Verified</span> : <span className="pill">Not yet verified</span>}
            <p>{[dealer?.locality, dealer?.city].filter(Boolean).join(", ")}{loc?.address ? ` · ${loc.address}` : ""}{loc?.ghanapost_gps ? ` · ${loc.ghanapost_gps}` : ""}</p>
          </div>
        </div>
      </div>

      <section className="lspecs">
        <h2>Details</h2>
        <dl className="dl">
          <div><dt>Category</dt><dd>{l.part_categories?.name}</dd></div>
          <div><dt>Condition</dt><dd>{CONDITIONS[l.condition as Condition]}</dd></div>
          {l.brand && <div><dt>Brand</dt><dd>{l.brand}</dd></div>}
          {attrs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          {ids.map((x) => <div key={x.identifier_value}><dt>{x.identifier_type === "oem" ? "OEM number" : x.identifier_type.replace("_", " ")}</dt><dd>{x.identifier_value}</dd></div>)}
          <div><dt>Listing ID</dt><dd>{l.id.slice(0, 8)}</dd></div>
        </dl>
        {l.description && <><h2>Description</h2><p className="desc">{l.description}</p></>}
        <p className="hint">Prices, condition and fitment are provided by the dealer, who is responsible for their accuracy. Sadamsa Parts does not process payment or guarantee the transaction. Always inspect the part before paying.</p>
      </section>
    </div>
  );
}
