"use client";
import { useState } from "react";

/** Reveals the dealer's number for one offer. Numbers come from the server only after the buyer taps. */
export function OfferContact({ offerId, requestTitle }: { offerId: string; requestTitle: string }) {
  const [rev, setRev] = useState<{ dealerName: string; phone: string; whatsapp: string } | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  async function reveal(channel: "call" | "whatsapp") {
    setBusy(true); setErr("");
    const r = await fetch(`/api/offers/${offerId}/reveal`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel }) });
    const j = await r.json(); setBusy(false);
    if (!r.ok) return setErr(j.error ?? "Could not load contact details.");
    setRev(j);
    if (channel === "whatsapp") window.open(`https://wa.me/${j.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello, I got your offer for "${requestTitle}" on the parts marketplace. Is it still available?`)}`, "_blank", "noopener");
  }
  if (rev) return <div className="inline"><a className="btn flat sm" href={`tel:${rev.phone}`}>Call {rev.phone}</a><a className="btn flat sm wa" target="_blank" rel="noopener noreferrer" href={`https://wa.me/${rev.whatsapp.replace(/\D/g, "")}`}>WhatsApp</a></div>;
  return <div className="inline"><button className="btn flat sm" disabled={busy} onClick={() => reveal("call")}>Show phone number</button><button className="btn flat sm wa" disabled={busy} onClick={() => reveal("whatsapp")}>WhatsApp</button>{err && <span className="err">{err}</span>}</div>;
}
