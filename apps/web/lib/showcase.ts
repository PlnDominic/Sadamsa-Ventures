/** Example photos shown on the homepage until dealers publish real listings. They are NOT listings: no price, no dealer. */
export type Showcase = { src: string; title: string; q: string; credit?: { by: string; license: string; url: string } };
export const SHOWCASE_A: Showcase[] = [
  { src: "/parts/alternator.jpg", title: "Alternators", q: "alternator", credit: { by: "Angelsharum", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Alternator.jpg" } },
  { src: "/parts/brake-caliper.jpg", title: "Brake calipers", q: "brake caliper", credit: { by: "Jdm-insane-cars", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Discbreak_caliper_subaru.jpg" } },
  { src: "/parts/shock-absorber.png", title: "Shock absorbers", q: "shock absorber" },
  { src: "/parts/spark-plug.jpg", title: "Spark plugs", q: "spark plug", credit: { by: "Sonett72", license: "free use", url: "https://commons.wikimedia.org/wiki/File:Sparkplug.jpg" } },
];
export const SHOWCASE_B: Showcase[] = [
  { src: "/parts/air-filter.jpg", title: "Air filters", q: "air filter", credit: { by: "Ilya Plekhanov", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Air_filter_for_Toyota_1KR-FE.jpg" } },
  { src: "/parts/oil-filter.jpg", title: "Oil filters", q: "oil filter", credit: { by: "Dvortygirl", license: "CC BY-SA 3.0", url: "https://commons.wikimedia.org/wiki/File:Engine_oil_filter.JPG" } },
  { src: "/parts/battery.jpg", title: "Batteries", q: "battery", credit: { by: "TaurusEmerald", license: "CC BY-SA 4.0", url: "https://commons.wikimedia.org/wiki/File:Super_Start_Platinum_Car_Battery.jpg" } },
  { src: "/parts/headlight-bulb.jpg", title: "Headlight bulbs", q: "headlight bulb", credit: { by: "Marek Ślusarczyk", license: "CC BY 3.0", url: "https://commons.wikimedia.org/wiki/File:045_Replacing_car_headlight_bulb_-_HIR2_type_12V_halogen_lightbulb_for_Toyota_Auris.jpg" } },
];
