import { CONDITIONS, CONFIDENCE, STOCK, formatGHS, type Condition, type Stock, type Confidence } from "@parts/shared";
import { VehicleSearch } from "@/components/VehicleSearch";
import { getCategories, getModels } from "@/lib/catalog";
import { getSupabase } from "@/lib/supabase";
import { imageUrl } from "@/lib/images";

export const metadata = { title: "Search parts" };
type Sp = { model?: string; year?: string; q?: string; category?: string; condition?: string; sort?: string };
type Row = { listing_id: string; title: string; price_type: string; price_ghs: number | null; condition: Condition; stock_status: Stock;
  dealer_name: string; locality: string | null; city: string | null; verification_status: string; fitment_confidence: Confidence; primary_image: string | null; total_count: number };

export default async function Search({ searchParams }: { searchParams: Promise<Sp> }) {
  const sp = await searchParams;
  const [models, categories] = await Promise.all([getModels(), getCategories()]);
  const sb = getSupabase();
  const modelId = sp.model ? Number(sp.model) : null;
  const year = sp.year ? Number(sp.year) : null;
  let rows: Row[] = [];
  if (sb) {
    const { data } = await sb.rpc("search_listings", {
      p_query: sp.q?.trim() || null, p_model_id: modelId, p_year: year,
      p_category_id: sp.category ? Number(sp.category) : null, p_condition: sp.condition || null, p_sort: sp.sort || "best_match",
    });
    rows = (data ?? []) as Row[];
    void sb.from("search_events").insert({ query: sp.q ?? null, model_id: modelId, year, result_count: rows.length }); // demand analytics (§19.3)
  }
  const m = models.find((x) => x.id === modelId);
  const heading = m ? `${m.vehicle_makes?.canonical_name} ${m.canonical_name}${year ? ` ${year}` : ""}` : sp.q ? `“${sp.q}”` : "All parts";
  const link = (patch: Partial<Sp>) => "/search?" + new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);

  return (
    <div className="wrap" style={{ maxWidth: 1200 }}>
      <div className="results-head">
        <h1>{heading}</h1>
        <p>{rows.length ? `${rows[0].total_count} ${rows[0].total_count === 1 ? "listing" : "listings"} · exact fitment first` : "Refine your search below."}</p>
      </div>
      <VehicleSearch models={models} model={sp.model} year={sp.year} q={sp.q} />
      <div className="filters" role="group" aria-label="Filters" style={{ marginTop: 28 }}>
        <a className={`chip ${!sp.category ? "active" : ""}`} href={link({ category: undefined })}>All categories</a>
        {categories.map((c) => <a key={c.id} className={`chip ${sp.category === String(c.id) ? "active" : ""}`} href={link({ category: String(c.id) })}>{c.name}</a>)}
      </div>

      {rows.length === 0 ? (
        <div className="empty">
          <h2>No matching parts yet</h2>
          <p>We only show exact matches for your vehicle, never guesses. Try a different year or search by OEM number, or request the part and let dealers come to you.</p>
          <a className="btn" href="/request">Request a part</a>
        </div>
      ) : (
        <div className="cards">
          {rows.map((r) => (
            <a key={r.listing_id} href={`/listing/${r.listing_id}${modelId ? `?model=${modelId}${year ? `&year=${year}` : ""}` : ""}`} className="card">
              <div className="thumb">{r.primary_image ? <img src={imageUrl(r.primary_image)!} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span>No photo</span>}<span className="badge">{CONDITIONS[r.condition]}</span></div>
              <div className="body">
                <h3>{r.title}</h3>
                <div className="price">{r.price_type === "quote_required" ? "Request quote" : formatGHS(r.price_ghs)}{r.price_type === "negotiable" && <span className="meta"> · negotiable</span>}</div>
                <div className={`fit`}>{CONFIDENCE[r.fitment_confidence]}</div>
                <div className={`status ${r.stock_status === "in_stock" ? "ok" : r.stock_status === "out_of_stock" ? "bad" : "warn"}`}>{STOCK[r.stock_status]}</div>
                <div className="meta">{r.dealer_name}{r.verification_status === "verified" ? " · Verified" : ""} · {[r.locality, r.city].filter(Boolean).join(", ")}</div>
              </div>
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
