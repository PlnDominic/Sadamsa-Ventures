"use client";
import { useState } from "react";
import { YEARS, normalizeGhanaPhone } from "@parts/shared";
import { createClient } from "@/lib/supabase/client";

type Opt = { id: number; name: string };
type Model = { id: number; canonical_name: string; vehicle_makes?: { canonical_name: string } | null };

/** Posts straight to Postgres under RLS (consent required, 5/day cap enforced by the database). Photo goes to the buyer's own storage folder. */
export function RequestForm({ models, categories, regions }: { models: Model[]; categories: Opt[]; regions: Opt[] }) {
  const [f, setF] = useState({ model_id: "", year: "", category_id: "", part_description: "", part_number: "", region_id: "", urgency: "this_week", consent: false });
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const set = (k: string, v: string | boolean) => setF((p) => ({ ...p, [k]: v }));
  const byMake = new Map<string, Model[]>();
  for (const m of models) { const k = m.vehicle_makes?.canonical_name ?? "Other"; byMake.set(k, [...(byMake.get(k) ?? []), m]); }

  async function submit(e: React.FormEvent) {
    e.preventDefault(); setErr("");
    if (f.part_description.trim().length < 3) return setErr("Please describe the part you need.");
    if (!f.consent) return setErr("Please tick the box so dealers can contact you.");
    if (file && (file.size > 3 * 1024 * 1024 || !/^image\/(jpeg|png|webp)$/.test(file.type))) return setErr("Photo must be a JPG, PNG or WebP under 3 MB.");
    setBusy(true);
    const sb = createClient();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) { window.location.href = "/login?next=/request/new"; return; }
    let photo_key: string | null = null;
    if (file) {
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      photo_key = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const up = await sb.storage.from("request-photos").upload(photo_key, file, { contentType: file.type });
      if (up.error) { setBusy(false); return setErr("Could not upload the photo. Try again or post without it."); }
    }
    const { data, error } = await sb.from("part_requests").insert({
      buyer_user_id: user.id, model_id: f.model_id ? Number(f.model_id) : null, year: f.year ? Number(f.year) : null,
      category_id: f.category_id ? Number(f.category_id) : null, part_description: f.part_description.trim(),
      part_number: f.part_number.trim() || null, photo_key, region_id: f.region_id ? Number(f.region_id) : null,
      urgency: f.urgency, contact_consent: true,
    }).select("id").single();
    setBusy(false);
    if (error || !data) return setErr(error?.message.includes("5 requests") ? "You can post up to 5 requests per day. Please try again tomorrow." : "Could not post your request. Please try again.");
    window.location.href = `/request?posted=1`;
  }

  return (
    <form onSubmit={submit} className="form-card">
      <h2>Your vehicle</h2>
      <div className="row2">
        <label className="field"><span>Make &amp; model</span>
          <select className="control" value={f.model_id} onChange={(e) => set("model_id", e.target.value)}>
            <option value="">Not sure / any</option>
            {[...byMake].map(([make, ms]) => <optgroup key={make} label={make}>{ms.map((m) => <option key={m.id} value={m.id}>{make} {m.canonical_name}</option>)}</optgroup>)}
          </select></label>
        <label className="field"><span>Year</span>
          <select className="control" value={f.year} onChange={(e) => set("year", e.target.value)}><option value="">Any year</option>{YEARS.map((y) => <option key={y} value={y}>{y}</option>)}</select></label>
      </div>
      <h2>The part</h2>
      <label className="field"><span>What do you need?</span>
        <textarea className="control area" required minLength={3} maxLength={500} placeholder="e.g. Front left brake caliper, or a photo of the broken part" value={f.part_description} onChange={(e) => set("part_description", e.target.value)} /></label>
      <div className="row2">
        <label className="field"><span>Category (optional)</span>
          <select className="control" value={f.category_id} onChange={(e) => set("category_id", e.target.value)}><option value="">Not sure</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field"><span>Part number (optional)</span>
          <input className="control" maxLength={60} placeholder="OEM / part no." value={f.part_number} onChange={(e) => set("part_number", e.target.value)} /></label>
      </div>
      <label className="field"><span>Photo (optional, helps dealers match it)</span>
        <input className="control" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
      <div className="row2">
        <label className="field"><span>Where are you?</span>
          <select className="control" value={f.region_id} onChange={(e) => set("region_id", e.target.value)}><option value="">Anywhere in Ghana</option>{regions.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
        <label className="field"><span>How soon?</span>
          <select className="control" value={f.urgency} onChange={(e) => set("urgency", e.target.value)}><option value="today">Today</option><option value="this_week">This week</option><option value="flexible">I&apos;m flexible</option></select></label>
      </div>
      <label className="check"><input type="checkbox" checked={f.consent} onChange={(e) => set("consent", e.target.checked)} /> <span>I agree that dealers who reply may contact me. My number is only shared when I choose to contact a dealer.</span></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn pop" disabled={busy}>{busy ? "Posting…" : "Post request"}</button>
    </form>
  );
}
