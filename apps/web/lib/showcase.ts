/** Example photos shown on the homepage until dealers publish real listings. They are NOT listings: no price, no dealer. */
export type Showcase = { src: string; title: string; q: string; credit?: { by: string; license: string; url: string } };
export const SHOWCASE: Showcase[] = [
  { src: "/parts/alternator.jpg", title: "Alternators", q: "alternator", credit: { by: "Angelsharum", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Alternator.jpg" } },
  { src: "/parts/brake-caliper.jpg", title: "Brake calipers", q: "brake caliper", credit: { by: "Jdm-insane-cars", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Discbreak_caliper_subaru.jpg" } },
  { src: "/parts/shock-absorber.png", title: "Shock absorbers", q: "shock absorber" },
  { src: "/parts/spark-plug.jpg", title: "Spark plugs", q: "spark plug", credit: { by: "Sonett72", license: "free use", url: "https://commons.wikimedia.org/wiki/File:Sparkplug.jpg" } },
];
