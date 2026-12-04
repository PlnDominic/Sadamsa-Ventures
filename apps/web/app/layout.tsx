import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sadamsa Parts — Find the right spare part in Ghana", template: "%s · Sadamsa Parts" },
  description: "Search spare parts by your exact vehicle across verified dealers in Ghana. Compare prices in GH₵, then call or WhatsApp the dealer.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#ffffff" }, { media: "(prefers-color-scheme: dark)", color: "#000000" }] };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GH">
      <body>
        <header className="nav">
          <div className="wrap">
            <a href="/" className="brand">Sadamsa Parts</a>
            <nav className="nav-links" aria-label="Primary">
              <a href="/search">Browse parts</a><a href="/dealers">For dealers</a>
            </nav>
          </div>
        </header>
        <main>{children}</main>
        <footer><div className="wrap">© {new Date().getFullYear()} Sadamsa Ventures. Prices in Ghana cedi (GH₵). Dealers set their own prices and are responsible for listing accuracy.</div></footer>
      </body>
    </html>
  );
}
