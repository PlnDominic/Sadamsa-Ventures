import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./site.css";
import { Header } from "@/components/Header";
import { MobileTabBar } from "@/components/MobileTabBar";
import { getCategories } from "@/lib/catalog";

export const metadata: Metadata = {
  title: { default: "Sadamsa Parts — Find the right spare part in Ghana", template: "%s · Sadamsa Parts" },
  description: "Search spare parts by your exact vehicle across verified dealers in Ghana. Compare prices in GH₵, then call or WhatsApp the dealer.",
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#000000" }, { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" }] };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const categories = await getCategories();
  return (
    <html lang="en-GH">
      <body>
        <Header categories={categories} />
        <main>{children}</main>
        <MobileTabBar />
        <footer><div className="container">© {new Date().getFullYear()} Sadamsa Ventures. Prices in Ghana cedi (GH₵). Dealers set their own prices and are responsible for listing accuracy.</div></footer>
      </body>
    </html>
  );
}
