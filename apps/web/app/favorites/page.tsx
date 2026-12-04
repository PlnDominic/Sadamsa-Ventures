import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { imageUrl } from "@/lib/images";
import { CONDITIONS, formatGHS } from "@parts/shared";

export const metadata = { title: "Saved" };

async function unsave(fd: FormData) {
  "use server";
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (user) await sb.from("favorites").delete().eq("user_id", user.id).eq("listing_id", String(fd.get("listing_id")));
  redirect("/favorites");
}

export default async function Saved() {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/favorites");
  const { data: favs } = await sb.from("favorites").select("listing_id,created_at,listings(id,title,price_type,price_ghs,condition,status,listing_images(storage_key,is_primary,sort_order))")
    .eq("user_id", user.id).not("listing_id", "is", null).order("created_at", { ascending: false });
  type L = { id: string; title: string; price_type: string; price_ghs: number | null; condition: keyof typeof CONDITIONS; status: string; listing_images: { storage_key: string; is_primary: boolean; sort_order: number }[] };
  const items = (favs ?? []).map((f) => f.listings as unknown as L | null).filter((l): l is L => !!l && l.status === "active");
  const gone = (favs?.length ?? 0) - items.length;
  return (
    <div className="container">
      <h1 className="page-title">Saved</h1>
      <p className="lede">Parts you&apos;ve bookmarked. Prices and stock are set by dealers and can change.</p>
      {!items.length ? <div className="empty"><h2>Nothing saved yet</h2><p>Tap Save on any listing to keep it here.</p><a className="btn" href="/search">Browse parts</a></div> : (
        <div className="cards">
          {items.map((l) => {
            const img = [...l.listing_images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.sort_order - b.sort_order)[0];
            return (
              <div className="card-wrap" key={l.id}>
                <form action={unsave} className="save-btn"><input type="hidden" name="listing_id" value={l.id} /><button aria-label="Remove from saved" title="Remove from saved">♥</button></form>
                <a href={`/listing/${l.id}`} className="card">
                  <div className="thumb">{img ? <img src={imageUrl(img.storage_key)!} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <span>No photo</span>}<span className="badge">{CONDITIONS[l.condition]}</span></div>
                  <div className="body"><h3>{l.title}</h3><div className="price">{l.price_type === "quote_required" ? "Request quote" : formatGHS(l.price_ghs)}</div></div>
                </a>
              </div>
            );
          })}
        </div>
      )}
      {gone > 0 && <p className="meta" style={{ paddingBottom: 60 }}>{gone} saved listing{gone > 1 ? "s are" : " is"} no longer available.</p>}
    </div>
  );
}
