import type { SVGProps } from "react";
const base = { width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" } as const;
type P = SVGProps<SVGSVGElement>;
export const Shield = (p: P) => <svg {...base} {...p}><path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6l7-3z" /><path d="M9 12l2 2 4-4" /></svg>;
export const Phone = (p: P) => <svg {...base} {...p}><path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" /></svg>;
export const Mail = (p: P) => <svg {...base} {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 7l9 6 9-6" /></svg>;
export const Search = (p: P) => <svg {...base} {...p}><circle cx="11" cy="11" r="6" /><path d="M20 20l-4-4" /></svg>;
export const Heart = (p: P) => <svg {...base} {...p}><path d="M12 20s-7-4.4-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.6-7 10-7 10z" /></svg>;
export const User = (p: P) => <svg {...base} {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c1-4 4-6 8-6s7 2 8 6" /></svg>;
export const Menu = (p: P) => <svg {...base} {...p}><path d="M4 7h16M4 12h16M4 17h16" /></svg>;
export const Chevron = (p: P) => <svg {...base} strokeWidth={2} {...p}><path d="M9 6l6 6-6 6" /></svg>;
export const ChevronLeft = (p: P) => <svg {...base} strokeWidth={2} {...p}><path d="M15 6l-6 6 6 6" /></svg>;
export const Tools = (p: P) => <svg {...base} {...p}><path d="M14 6a4 4 0 005 5l-8 8a2 2 0 01-3-3l8-8" /><path d="M14 6l3-3" /></svg>;
export const Truck = (p: P) => <svg {...base} {...p}><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="17" r="1.8" /><circle cx="17" cy="17" r="1.8" /></svg>;
export const Headset = (p: P) => <svg {...base} {...p}><path d="M4 14v-2a8 8 0 0116 0v2" /><rect x="3" y="14" width="4" height="6" rx="1.5" /><rect x="17" y="14" width="4" height="6" rx="1.5" /></svg>;
export const Mobile = (p: P) => <svg {...base} {...p}><rect x="7" y="2.5" width="10" height="19" rx="2" /><path d="M11 18.5h2" /></svg>;
export const Wheel = (p: P) => <svg {...base} {...p}><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="3" /><path d="M12 3v6M12 15v6M3 12h6M15 12h6" /></svg>;

/** Brake-disc illustration used for hero/banners until real product photography exists. */
export function Rotor({ size = 280 }: { size?: number }) {
  const holes = Array.from({ length: 8 }, (_, i) => { const a = (i / 8) * Math.PI * 2; return [100 + Math.cos(a) * 44, 100 + Math.sin(a) * 44]; });
  return (
    <svg width={size} height={size} viewBox="0 0 200 200" aria-hidden="true">
      <defs>
        <radialGradient id="rg" cx="40%" cy="35%"><stop offset="0" stopColor="#f2f2f2" /><stop offset="1" stopColor="#8d9096" /></radialGradient>
      </defs>
      <circle cx="100" cy="100" r="92" fill="url(#rg)" /><circle cx="100" cy="100" r="62" fill="none" stroke="#6b6e74" strokeWidth="1" strokeDasharray="2 4" />
      <circle cx="100" cy="100" r="30" fill="#c9cbd0" stroke="#6b6e74" />
      {holes.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="6" fill="#2b2d31" />)}
      <circle cx="100" cy="100" r="9" fill="#3a3c41" />
      <path d="M150 38a74 74 0 0118 62" fill="none" stroke="#ffffff" strokeWidth="12" strokeLinecap="round" />
    </svg>
  );
}
