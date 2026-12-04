import { SITE, FALLBACK_CATEGORIES } from "@/lib/site";
import type { Category } from "@/lib/catalog";
import { Chevron, Heart, Mail, Menu, Phone, Search, Shield, User, Wheel } from "./icons";

export function Header({ categories }: { categories: Category[] }) {
  const cats = categories.length ? categories : FALLBACK_CATEGORIES.map((name, i) => ({ id: i + 1, name, slug: "" }));
  return (
    <header className="site-header">
      <div className="container top">
        <a href="/" className="logo" aria-label={SITE.name}>
          <Wheel width={44} height={44} strokeWidth={2.2} />
          <span><small>ONLINE PARTS MARKETPLACE</small><b>SADAMSA<i>PARTS</i></b></span>
        </a>
        <div className="info-boxes">
          <div className="info"><span className="ibox"><Shield /></span><span><small>Dealers:</small><b>Verified badges</b></span></div>
          <div className="info"><span className="ibox"><Phone /></span><span><small>Call us:</small><b>{SITE.phone}</b></span></div>
          <div className="info"><span className="ibox"><Mail /></span><span><small>Email us:</small><b>{SITE.email}</b></span></div>
        </div>
        <div className="locale"><span>English</span><span>GH₵ GHS</span></div>
      </div>

      <div className="container searchrow">
        <form action="/search" method="get" className="searchbar" role="search">
          <select name="category" aria-label="Category" defaultValue="">
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input name="q" placeholder="Search part name or OEM number" aria-label="Search" />
          <button type="submit"><Search width={16} height={16} /> Search</button>
        </form>
        <div className="actions">
          <a href="/favorites" className="iconbtn" aria-label="Favorites"><Heart /></a>
          <a href="/account" className="iconbtn" aria-label="Account"><User /></a>
          <a href="/request" className="checkout"><span className="ibox sm"><Wheel width={18} height={18} /></span><span><small>Can&apos;t find it?</small><b>Request a part</b></span></a>
        </div>
      </div>

      <nav className="navbar" aria-label="Primary">
        <div className="container navin">
          <a href="/search" className="shopcats"><Menu width={20} height={20} /> Shop Categories</a>
          <div className="navlinks">
            <b>Exact fitment first -</b>
            <a href="/">Home</a><a href="/search">Makes</a><a href="/search?sort=newest">Newest</a><a href="/request">Request a part</a><a href="/dealers">For dealers</a><a href="/help">Help</a>
          </div>
        </div>
      </nav>
    </header>
  );
}

export function SideCategories({ categories }: { categories: Category[] }) {
  const cats = categories.length ? categories : FALLBACK_CATEGORIES.map((name, i) => ({ id: i + 1, name, slug: "" }));
  return (
    <ul className="catlist">
      {cats.map((c) => (
        <li key={c.id}><a href={c.slug ? `/search?category=${c.id}` : "/search"}><span><i>▸</i>{c.name}</span><Chevron width={12} height={12} /></a></li>
      ))}
    </ul>
  );
}
