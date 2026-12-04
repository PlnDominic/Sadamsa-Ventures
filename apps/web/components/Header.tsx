import { SITE, FALLBACK_CATEGORIES } from "@/lib/site";
import type { Category } from "@/lib/catalog";
import { MobileMenu } from "./MobileMenu";
import { Chevron, Heart, Menu, Search, User, Wheel } from "./icons";

export function Header({ categories }: { categories: Category[] }) {
  const cats = categories.length ? categories : FALLBACK_CATEGORIES.map((name, i) => ({ id: i + 1, name, slug: "" }));
  return (
    <header className="site-header">
      <div className="container top">
        <a href="/" className="logo" aria-label={SITE.name}>
          <picture><source srcSet="/logo-dark.png" media="(prefers-color-scheme: dark)" /><img src="/logo.png" alt={SITE.name} width={900} height={137} /></picture>
        </a>
        <div className="locale"><span>English</span><span>GH₵ GHS</span></div>
        <div className="mobile-only"><MobileMenu categories={categories} /></div>
      </div>

      <div className="container searchrow">
        <form action="/search" method="get" className="searchbar" role="search">
          <select name="category" aria-label="Category" defaultValue="">
            <option value="">All Categories</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <input name="q" placeholder="Search part name or OEM number" aria-label="Search" />
          <button type="submit"><Search width={16} height={16} /><span>Search</span></button>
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
            <a href="/">Home</a><a href="/search">Makes</a><a href="/search?sort=newest">Newest</a><a href="/request">Request a part</a><a href="/shops">Dealers</a><a href="/dealers">For dealers</a><a href="/help">Help</a>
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
