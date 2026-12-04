"use client";
import { useState } from "react";
export function Gallery({ urls, alt }: { urls: string[]; alt: string }) {
  const [i, setI] = useState(0);
  if (!urls.length) return <div className="gal-main empty">No photo provided</div>;
  return (
    <div className="gal">
      <div className="gal-main"><img src={urls[i]} alt={`${alt} — photo ${i + 1} of ${urls.length}`} /></div>
      {urls.length > 1 && <div className="gal-thumbs">{urls.map((u, j) => <button key={u} type="button" className={j === i ? "on" : ""} onClick={() => setI(j)} aria-label={`Show photo ${j + 1}`}><img src={u} alt="" loading="lazy" /></button>)}</div>}
    </div>
  );
}
