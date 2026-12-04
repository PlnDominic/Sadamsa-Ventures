"use client";
import { usePathname } from "next/navigation";
import { Heart, User } from "./icons";

const Home = (p: React.SVGProps<SVGSVGElement>) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" {...p}><path d="M4 11l8-7 8 7v9a1 1 0 01-1 1h-4v-6H9v6H5a1 1 0 01-1-1v-9z" /></svg>;
const Grid = (p: React.SVGProps<SVGSVGElement>) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" {...p}><rect x="4" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" /></svg>;
const Plus = (p: React.SVGProps<SVGSVGElement>) => <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" {...p}><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>;

const TABS = [
  { href: "/", label: "Home", Icon: Home, match: (p: string) => p === "/" },
  { href: "/search", label: "Browse", Icon: Grid, match: (p: string) => p.startsWith("/search") || p.startsWith("/listing") },
  { href: "/favorites", label: "Saved", Icon: (p: React.SVGProps<SVGSVGElement>) => <Heart width={22} height={22} {...p} />, match: (p: string) => p.startsWith("/favorites") },
  { href: "/request", label: "Request", Icon: Plus, match: (p: string) => p.startsWith("/request") },
  { href: "/dealer", label: "Account", Icon: (p: React.SVGProps<SVGSVGElement>) => <User width={22} height={22} {...p} />, match: (p: string) => p.startsWith("/dealer") || p.startsWith("/login") || p.startsWith("/account") },
];

/** Floating bottom tab bar (mobile only): active tab sits in a light circle, like a native app. */
export function MobileTabBar() {
  const path = usePathname() ?? "/";
  return (
    <nav className="tabbar" aria-label="Main">
      {TABS.map(({ href, label, Icon, match }) => {
        const on = match(path);
        return <a key={href} href={href} className={`${on ? "on" : ""}${href === "/request" ? " req" : ""}`} aria-label={label} aria-current={on ? "page" : undefined}><span><Icon /></span></a>;
      })}
    </nav>
  );
}
