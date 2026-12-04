import { getSupabase } from "@/lib/supabase";

export const metadata = { title: "Dealer directory", description: "Browse verified spare-parts shops across Ghana." };
type Sp = { q?: string; city?: string; verified?: string };
type Row = { id: string; business_name: string; slug: string; dealer_type: string | null; description: string | null; verification_status: string; city: string | null; locality: string | null };

export default async function Shops({ searchParams }: { searchParams: Promise<Sp> }) {
  const sp = await searchParams;
  const sb = getSupabase();
  let rows: Row[] = [];
  if (sb) {
    let q = sb.from("public_dealers").select("id,business_name,slug,dealer_type,description,verification_status,city,locality").order("business_name").limit(200);
    if (sp.q?.trim()) q = q.ilike("business_name", `%${sp.q.trim().replace(/[%,]/g, "")}%`);
    if (sp.city) q = q.eq("city", sp.city);
    if (sp.verified === "1") q = q.eq("verification_status", "verified");
    const { data } = await q;
    rows = (data ?? []) as Row[];
  }
  const cities = [...new Set(rows.map((r) => r.city).filter(Boolean) as string[])].sort();
  const link = (patch: Partial<Sp>) => "/shops?" + new URLSearchParams(Object.entries({ ...sp, ...patch }).filter(([, v]) => v) as [string, string][]);
  rows.sort((a, b) => Number(b.verification_status === "verified") - Number(a.verification_status === "verified") || a.business_name.localeCompare(b.business_name));

  return (
    <div className="container">
      <div className="results-head"><h1>Dealer directory</h1><p>{rows.length} {rows.length === 1 ? "shop" : "shops"}{sp.city ? ` in ${sp.city}` : ""}</p></div>
      <form className="dir-search" action="/shops" method="get">
        <input name="q" defaultValue={sp.q ?? ""} placeholder="Search by shop name" aria-label="Search by shop name" />
        {sp.city && <input type="hidden" name="city" value={sp.city} />}
        {sp.verified && <input type="hidden" name="verified" value={sp.verified} />}
        <button className="btn" type="submit">Search</button>
      </form>
      <div className="filters" role="group" aria-label="Filters">
        <a className={`chip ${!sp.city ? "active" : ""}`} href={link({ city: undefined })}>All cities</a>
        {cities.map((c) => <a key={c} className={`chip ${sp.city === c ? "active" : ""}`} href={link({ city: c })}>{c}</a>)}
        <a className={`chip ${sp.verified === "1" ? "active" : ""}`} href={link({ verified: sp.verified === "1" ? undefined : "1" })}>Verified only</a>
      </div>
      {rows.length === 0 ? (
        <div className="empty"><h2>No shops found</h2><p>Try a different name or city, or be the first to list your shop.</p><a className="btn" href="/dealers">Become a dealer</a></div>
      ) : (
        <div className="dir-grid">
          {rows.map((d) => (
            <a key={d.id} className="dir-card" href={`/shops/${d.slug}`}>
              <div className="dir-top"><span className="dir-av" aria-hidden>{d.business_name.slice(0, 1).toUpperCase()}</span>
                <div><b>{d.business_name}</b><small>{[d.locality, d.city].filter(Boolean).join(", ") || "Ghana"}</small></div></div>
              <div className="dir-pills">{d.verification_status === "verified" ? <span className="pill ok">Verified</span> : <span className="pill">Not yet verified</span>}{d.dealer_type && <span className="pill">{d.dealer_type}</span>}</div>
              {d.description && <p>{d.description}</p>}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
