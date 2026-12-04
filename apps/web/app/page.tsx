import { VehicleSearch } from "@/components/VehicleSearch";
import { getCategories, getModels } from "@/lib/catalog";

export const revalidate = 300;

export default async function Home() {
  const [models, categories] = await Promise.all([getModels(), getCategories()]);
  const popular = models.filter((m) => m.launch_priority === 1).slice(0, 12);
  return (
    <div className="wrap">
      <section className="hero">
        <h1>The right part.<br />First time.</h1>
        <p>Search by your exact vehicle. Compare local dealers. Call or WhatsApp in one tap.</p>
        <VehicleSearch models={models} />
        {!models.length && <p className="notice">Catalogue not connected yet — add your Supabase keys to <code>apps/web/.env.local</code>.</p>}
      </section>

      {popular.length > 0 && (
        <section className="block">
          <h2>Popular vehicles</h2>
          <div className="chips">
            {popular.map((m) => <a key={m.id} className="chip" href={`/search?model=${m.id}`}>{m.vehicle_makes?.canonical_name} {m.canonical_name}</a>)}
          </div>
        </section>
      )}

      {categories.length > 0 && (
        <section className="block">
          <h2>Shop by category</h2>
          <div className="grid-cat">
            {categories.map((c) => <a key={c.id} className="tile" href={`/search?category=${c.id}`}><b>{c.name}</b><small>Browse</small></a>)}
          </div>
        </section>
      )}
    </div>
  );
}
