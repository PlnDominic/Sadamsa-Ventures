"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Menu } from "./icons";

type Cat = { id: number; name: string; slug: string };
const LINKS: [string, string, boolean?][] = [["/", "Home"], ["/search", "Browse parts"], ["/favorites", "Saved"], ["/request", "Request a part", true], ["/account", "Account"], ["/shops", "Dealers"], ["/dealers", "For dealers"], ["/help", "Help"]];

/** Hamburger + slide-over menu for phones. Replaces the old floating bottom tab bar. */
export function MobileMenu({ categories }: { categories: Cat[] }) {
  const [open, setOpen] = useState(false);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => { window.removeEventListener("keydown", esc); document.body.style.overflow = ""; };
  }, [open]);
  return (
    <div className={open ? "menu-open" : ""}>
      <button className="menu-btn" aria-label="Open menu" aria-expanded={open} aria-controls="mobile-menu" onClick={() => setOpen(true)}><Menu width={22} height={22} /></button>
      <div className="menu-scrim" onClick={() => setOpen(false)} aria-hidden="true" />
      <aside id="mobile-menu" className="menu-sheet" aria-label="Menu" aria-hidden={!open} inert={!open}>
        <button className="close" aria-label="Close menu" onClick={() => setOpen(false)}>×</button>
        <nav aria-label="Main">{LINKS.map(([href, label, hot]) => <a key={href} href={href} className={hot ? "hot" : ""} aria-current={path === href ? "page" : undefined}>{label}<span aria-hidden="true">›</span></a>)}</nav>
        {categories.length > 0 && <><h2>Shop by category</h2><nav className="menu-cats" aria-label="Categories">{categories.map((c) => <a key={c.id} href={c.slug ? `/search?category=${c.id}` : "/search"}>{c.name}</a>)}</nav></>}
      </aside>
    </div>
  );
}
