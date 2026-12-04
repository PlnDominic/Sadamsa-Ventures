import { SHOWCASE_A, SHOWCASE_B, type Showcase } from "@/lib/showcase";
import { formatGHS } from "@parts/shared";
import { getCategories } from "@/lib/catalog";
import { getSupabase } from "@/lib/supabase";
import { imageUrl } from "@/lib/images";
import { SideCategories } from "@/components/Header";
import { Chevron, ChevronLeft, Headset, Mobile, Rotor, Shield, Tools, Truck, Wheel } from "@/components/icons";

export const revalidate = 300;

type Row = { listing_id: string; title: string; price_type: string; price_ghs: number | null; stock_status: string; dealer_name: string; locality: string | null; primary_image: string | null };

async function fetchListings(sort: string): Promise<Row[]> {
  const sb = getSupabase();
  if (!sb) return [];
  const { data } = await sb.rpc("search_listings", { p_sort: sort, p_limit: 8 });
  return (data ?? []) as Row[];
}

function ProductGrid({ rows, showcase }: { rows: Row[]; showcase?: Showcase[] }) {
  // Real listings when present; otherwise neutral placeholders (never fake products or prices).
  const items: (Row | null)[] = rows.length ? rows.slice(0, 4) : [null, null, null, null];
  if (showcase?.length && !rows.length) return (
    <>
      <div className="pgrid">
        {showcase.map((s) => (
          <a key={s.q} href={`/search?q=${encodeURIComponent(s.q)}`} className="prod showcase">
            <div className="img"><img src={s.src} alt={`${s.title} (example photo)`} loading="lazy" /></div>
            <div className="t">{s.title}</div><div className="p">Browse {s.title.toLowerCase()}</div>
          </a>
        ))}
      </div>
      <p className="credits">Example photos, not listings. {showcase.filter((s) => s.credit).map((s, i) => <span key={s.q}>{i ? " · " : ""}<a href={s.credit!.url} target="_blank" rel="noopener noreferrer">{s.title.replace(/s$/, "")}: {s.credit!.by}, {s.credit!.license}</a></span>)}</p>
    </>
  );
  return (
    <div className="pgrid">
      {items.map((r, i) => r ? (
        <a key={r.listing_id} href={`/listing/${r.listing_id}`} className="prod">
          <div className="img">{r.primary_image ? <img src={imageUrl(r.primary_image)!} alt="" loading="lazy" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <Wheel className="ph" width={64} height={64} strokeWidth={1} />}{r.stock_status === "out_of_stock" && <span className="oos">Out Of<br />Stock</span>}</div>
          <div className="t">{r.title}</div>
          <div className="p">{r.price_type === "quote_required" ? "Request quote" : formatGHS(r.price_ghs)}</div>
          <div className="m">{r.dealer_name}{r.locality ? ` · ${r.locality}` : ""}</div>
        </a>
      ) : (
        <div key={i} className="prod skel" aria-hidden="true">
          <div className="img"><Wheel className="ph" width={64} height={64} strokeWidth={1} /></div>
          <div className="t">Dealer listings appear here</div><div className="p">GH₵ —</div>
        </div>
      ))}
    </div>
  );
}

const BLOCKS = [
  { title: "Body Parts", q: ["Headlamp", "Bumper", "Door", "Side mirror"], cat: "body-exterior" },
  { title: "Repair Parts", q: ["Alternator", "Radiator", "Fuel pump", "Shock absorber"], cat: "mechanical-engine" },
  { title: "Wheels", q: ["Rim", "Tyre", "Wheel cover", "Lug nut"], cat: "wheels-tyres" },
];

export default async function Home() {
  const [categories, newest, updated] = await Promise.all([getCategories(), fetchListings("newest"), fetchListings("recently_updated")]);
  const popular = ["Toyota Corolla", "Toyota Camry", "Honda Civic", "Hyundai Elantra"];
  return (
    <div className="container shell">
      <aside className="sidebar">
        <SideCategories categories={categories} />

        <div className="deal">
          <div className="l1">Can&apos;t find the part?</div><div className="l2">REQUEST IT</div>
          <hr /><em>Dealers reply with price &amp; availability</em>
          <div className="steps"><div><b>1</b><small>request</small></div><div><b>2</b><small>offers</small></div><div><b>3</b><small>compare</small></div><div><b>4</b><small>contact</small></div></div>
          <a className="link-u" href="/request">Request a part</a>
        </div>

        <div className="widget">
          <div className="widget-title">Latest</div>
          {(newest.length ? newest.slice(0, 3) : [null, null, null]).map((r, i) => (
            <a key={i} href={r ? `/listing/${r.listing_id}` : "/search"} className="mini">
              <span className="t"><Wheel width={26} height={26} strokeWidth={1.2} /></span>
              <span><small>{r ? r.dealer_name : "New listings"}</small><b>{r ? (r.price_type === "quote_required" ? "Request quote" : formatGHS(r.price_ghs)) : "Coming soon"}</b></span>
            </a>
          ))}
        </div>

        <div className="widget">
          <div className="widget-title">Are you a dealer?</div>
          <div className="dealer-cta"><b>List your parts, reach more buyers</b>Create a shop profile, add inventory with exact fitment, and receive calls and WhatsApp enquiries.<br /><a className="btn flat sm" href="/dealers">Become a dealer</a></div>
        </div>

        <div className="widget">
          <div className="widget-title">Popular vehicles</div>
          {popular.map((v) => (
            <a key={v} href={`/search?q=${encodeURIComponent(v.split(" ")[1])}`} className="mini">
              <span className="t"><Tools width={24} height={24} strokeWidth={1.2} /></span><span><small>Search parts for</small><b>{v}</b></span>
            </a>
          ))}
        </div>
      </aside>

      <div className="main">
        <nav className="mobile-cats" aria-label="Categories">{(categories.length ? categories : []).map((c) => <a key={c.id} className="chip" href={`/search?category=${c.id}`}>{c.name}</a>)}</nav>
        <section className="hero-banner" aria-label="Featured">
          <h1 className="sr-only">Parts for your exact make, model &amp; year</h1>
          <a href="/search" aria-label="Shop now: find parts by make, model and year"><img src="/parts/hero-banner.webp" alt="Sadamsa Parts: the right parts for your exact drive. A brake disc, alternator, shock absorber and spark plug." width={2000} height={786} fetchPriority="high" /></a>
        </section>

        <section className="features" aria-label="Why Sadamsa Parts">
          <div className="feat"><Truck /><span><b>Exact fitment search</b><small>Make · model · year</small></span></div>
          <div className="feat"><Shield /><span><b>Verified dealers</b><small>Clear badge meanings</small></span></div>
          <div className="feat"><Headset /><span><b>Call or WhatsApp</b><small>Contact dealers directly</small></span></div>
          <div className="feat"><Mobile /><span><b>Shop with our App</b><small>Mobile app coming soon</small></span></div>
        </section>

        <section className="catblocks" aria-label="Featured categories">
          {BLOCKS.map((b) => (
            <div className="catblock" key={b.title}>
              <div className="pic"><Wheel width={72} height={72} strokeWidth={1} /></div>
              <div>
                <h3>{b.title}</h3>
                <ul>{b.q.map((x) => <li key={x}><a href={`/search?q=${encodeURIComponent(x)}`}>{x}</a></li>)}</ul>
                <a className="va" href="/search">View All</a>
              </div>
            </div>
          ))}
        </section>

        <section aria-labelledby="trend">
          <div className="sec-head">
            <h2 id="trend">Trending Products</h2>
            <a className="tab on" href="/search?sort=newest">New Products</a><a className="tab" href="/search?sort=recently_updated">Recently Updated</a>
            <a className="arrow" href="/search" aria-label="Previous"><ChevronLeft width={16} height={16} /></a><a className="arrow" href="/search" aria-label="Next"><Chevron width={16} height={16} /></a>
          </div>
          <ProductGrid rows={newest} showcase={SHOWCASE_A} />
        </section>

        <section className="banners" aria-label="Promotions">
          <a className="banner-img" href="/request" aria-label="Can't find your part? Request a part and compare dealer offers"><img src="/parts/request-banner.webp" alt="Sadamsa Parts: can't find your part? Request it. Compare dealer offers." width={2000} height={784} loading="lazy" /></a>
          <a className="banner-img" href="/dealers" aria-label="Find your parts dealer: browse dealers in Accra and Kumasi"><img src="/parts/dealer-banner.webp" alt="Sadamsa Parts: find your parts dealer. Explore shops in Accra and Kumasi." width={2000} height={786} loading="lazy" /></a>
        </section>

        <section aria-labelledby="special">
          <div className="sec-head">
            <h2 id="special">Recently Updated</h2>
            <a className="arrow" href="/search" aria-label="Previous"><ChevronLeft width={16} height={16} /></a><a className="arrow" href="/search" aria-label="Next"><Chevron width={16} height={16} /></a>
          </div>
          <ProductGrid rows={updated} showcase={SHOWCASE_B} />
        </section>
      </div>
    </div>
  );
}
