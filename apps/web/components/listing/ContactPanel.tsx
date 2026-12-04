"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

type Revealed = { dealerName: string; phone: string; whatsapp: string };
const waNumber = (e164: string) => e164.replace(/\D/g, "");

export function ContactPanel({ listingId, title, vehicle, directionsUrl, inStock }: { listingId: string; title: string; vehicle?: string; directionsUrl: string; inStock: boolean }) {
  const [rev, setRev] = useState<Revealed | null>(null);
  const [busy, setBusy] = useState<"call" | "whatsapp" | null>(null);
  const [err, setErr] = useState("");
  const [form, setForm] = useState({ open: false, message: "", phone: "", consent: false, sent: false, busy: false, err: "" });

  async function reveal(channel: "call" | "whatsapp") {
    setErr(""); setBusy(channel);
    const r = await fetch(`/api/listings/${listingId}/reveal`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channel }) });
    const j = await r.json(); setBusy(null);
    if (!r.ok) return setErr(j.error ?? "Could not load contact details.");
    setRev(j);
    if (channel === "whatsapp") {
      const msg = `Hello, I'm interested in "${title}" (Listing ${listingId.slice(0, 8)})${vehicle ? ` for my ${vehicle}` : ""}. Is it still available?`;
      window.open(`https://wa.me/${waNumber(j.whatsapp)}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    }
  }
  async function send(e: React.FormEvent) {
    e.preventDefault(); setForm((f) => ({ ...f, busy: true, err: "" }));
    const r = await fetch(`/api/listings/${listingId}/inquiry`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ message: form.message, phone: form.phone || undefined, consent: form.consent }) });
    const j = await r.json();
    setForm((f) => r.ok ? { ...f, sent: true, busy: false } : { ...f, busy: false, err: j.error ?? "Could not send." });
  }
  async function guard(action: "save" | "report") {
    const { data: { user } } = await createClient().auth.getUser();
    if (!user) return (window.location.href = `/login?next=${encodeURIComponent(window.location.pathname)}`);
    const sb = createClient();
    if (action === "save") { const { error } = await sb.from("favorites").insert({ user_id: user.id, listing_id: listingId }); setErr(error && error.code !== "23505" ? "Could not save." : ""); if (!error || error.code === "23505") alert("Saved to your favorites."); }
    else { const reason = prompt("Why are you reporting this listing? (e.g. misleading photo, wrong price, counterfeit)"); if (!reason) return; const { error } = await sb.from("reports").insert({ reporter_id: user.id, target_type: "listing", target_id: listingId, reason }); alert(error ? "Could not send report." : "Thanks — our team will review this listing."); }
  }
  async function share() {
    const url = window.location.href;
    if (navigator.share) { try { await navigator.share({ title, url }); } catch {} } else { await navigator.clipboard.writeText(url); alert("Link copied."); }
  }

  return (
    <div className="contact">
      {!inStock && <p className="notice" role="status">This item is marked out of stock. Contact the dealer to ask about availability.</p>}
      {rev ? (
        <div className="revealed"><small>{rev.dealerName}</small><a className="phone" href={`tel:${rev.phone}`}>{rev.phone}</a><a className="btn flat" href={`tel:${rev.phone}`}>Call now</a></div>
      ) : (
        <button className="btn flat big" onClick={() => reveal("call")} disabled={busy !== null}>{busy === "call" ? "Loading…" : "Show phone number"}</button>
      )}
      <button className="btn flat big wa" onClick={() => reveal("whatsapp")} disabled={busy !== null}>{busy === "whatsapp" ? "Opening…" : "Chat on WhatsApp"}</button>
      <button className="btn flat big secondary" onClick={() => setForm((f) => ({ ...f, open: !f.open }))}>Send an enquiry</button>
      {err && <p className="err" role="alert">{err}</p>}

      {form.open && (form.sent ? <p className="notice">Enquiry sent. The dealer will reply to you directly.</p> : (
        <form onSubmit={send} className="enq">
          <textarea className="control area" required minLength={5} maxLength={1000} placeholder="e.g. Is this available? Can you deliver to Kumasi?" value={form.message} onChange={(e) => setForm({ ...form, message: e.target.value })} />
          <input className="control" inputMode="tel" required placeholder="Your phone number, so the dealer can reply" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          <label className="check"><input type="checkbox" checked={form.consent} onChange={(e) => setForm({ ...form, consent: e.target.checked })} /> I agree to let this dealer contact me on this number about this enquiry.</label>
          {form.err && <p className="err" role="alert">{form.err}</p>}
          <button className="btn flat" disabled={form.busy || !form.phone || !form.consent}>{form.busy ? "Sending…" : "Send enquiry"}</button>
        </form>
      ))}

      <div className="mini-actions">
        <a href={directionsUrl} target="_blank" rel="noopener noreferrer">Directions</a><button onClick={() => guard("save")}>Save</button><button onClick={share}>Share</button><button onClick={() => guard("report")}>Report</button>
      </div>
    </div>
  );
}
