"use client";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CONDITIONS, STOCK, YEARS, YEAR_MAX, YEAR_MIN } from "@parts/shared";
import { createClient } from "@/lib/supabase/client";
import { createListing } from "@/app/dealer/listings/new/actions";
import type { Category, Model } from "@/lib/catalog";

type Fit = { modelId: string; from: string; to: string };
type Photo = { file: File; url: string };

/** Resize to max 1600px and re-encode as JPEG: saves mobile data and drops EXIF (incl. GPS). */
async function compress(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas"); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
  c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("compress failed"))), "image/jpeg", 0.82));
}

export function ListingForm({ dealerId, models, categories, parts }: { dealerId: string; models: Model[]; categories: Category[]; parts: { id: number; canonical_name: string; category_id: number }[] }) {
  const router = useRouter();
  const [f, setF] = useState({ categoryId: "", partId: "", title: "", condition: "used", brand: "", priceType: "fixed", price: "", stock: "in_stock", quantity: "", side: "na", oem: "", description: "", universal: false });
  const [fits, setFits] = useState<Fit[]>([{ modelId: "", from: "", to: "" }]);
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string, v: string | boolean) => setF((s) => ({ ...s, [k]: v }));
  const catParts = useMemo(() => parts.filter((p) => String(p.category_id) === f.categoryId), [parts, f.categoryId]);

  function addPhotos(list: FileList | null) {
    if (!list) return;
    const ok = [...list].filter((x) => /^image\/(jpeg|png|webp)$/.test(x.type));
    if (ok.length < list.length) setErr("Only JPG, PNG or WebP photos are accepted.");
    setPhotos((p) => [...p, ...ok.map((file) => ({ file, url: URL.createObjectURL(file) }))].slice(0, 8));
  }

  async function submit(publish: boolean) {
    setErr(""); setBusy(true);
    try {
      const id = crypto.randomUUID(), sb = createClient(), keys: string[] = [];
      for (const [i, p] of photos.entries()) {
        const key = `${dealerId}/${id}/${i}.jpg`;
        const { error } = await sb.storage.from("listing-images").upload(key, await compress(p.file), { contentType: "image/jpeg" });
        if (error) throw new Error(`Photo upload failed: ${error.message}`);
        keys.push(key);
      }
      const fitments = f.universal ? [] : fits.filter((x) => x.modelId).map((x) => ({ modelId: Number(x.modelId), yearFrom: Number(x.from), yearTo: Number(x.to || x.from) }));
      const res = await createListing({
        id, publish, oem: f.oem, brand: f.brand, description: f.description, side: f.side, quantity: f.quantity ? Number(f.quantity) : undefined, imageKeys: keys,
        data: { title: f.title, categoryId: Number(f.categoryId), partId: f.partId ? Number(f.partId) : undefined, condition: f.condition, priceType: f.priceType,
          priceGhs: f.priceType === "quote_required" ? undefined : Number(f.price) || undefined, stockStatus: f.stock, fitments, isUniversal: f.universal },
      });
      if (!res.ok) { setErr(res.error); setBusy(false); return; }
      router.push("/dealer/listings?created=1"); router.refresh();
    } catch (e) { setErr(e instanceof Error ? e.message : "Something went wrong"); setBusy(false); }
  }

  const byMake = new Map<string, Model[]>();
  models.forEach((m) => byMake.set(m.vehicle_makes?.canonical_name ?? "Other", [...(byMake.get(m.vehicle_makes?.canonical_name ?? "Other") ?? []), m]));

  return (
    <form className="form-card" onSubmit={(e) => { e.preventDefault(); submit(true); }}>
      <h2>1 · Part</h2>
      <div className="row2">
        <label className="field"><span>Category *</span><select className="control" required value={f.categoryId} onChange={(e) => { set("categoryId", e.target.value); set("partId", ""); }}><option value="">Select category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field"><span>Part</span><select className="control" value={f.partId} disabled={!catParts.length} onChange={(e) => { set("partId", e.target.value); const p = catParts.find((x) => String(x.id) === e.target.value); if (p && !f.title) set("title", p.canonical_name); }}><option value="">{catParts.length ? "Select part (optional)" : "Pick a category first"}</option>{catParts.map((p) => <option key={p.id} value={p.id}>{p.canonical_name}</option>)}</select></label>
      </div>
      <label className="field"><span>Listing title *</span><input className="control" required minLength={3} maxLength={140} value={f.title} onChange={(e) => set("title", e.target.value)} placeholder="e.g. Corolla alternator, 90A" /></label>
      <div className="row2">
        <label className="field"><span>Condition *</span><select className="control" value={f.condition} onChange={(e) => set("condition", e.target.value)}>{Object.entries(CONDITIONS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
        <label className="field"><span>Brand / manufacturer</span><input className="control" value={f.brand} onChange={(e) => set("brand", e.target.value)} /></label>
      </div>
      <div className="row2">
        <label className="field"><span>Side / position</span><select className="control" value={f.side} onChange={(e) => set("side", e.target.value)}><option value="na">Not applicable</option><option value="left">Left</option><option value="right">Right</option><option value="front">Front</option><option value="rear">Rear</option></select></label>
        <label className="field"><span>OEM / part number</span><input className="control" value={f.oem} onChange={(e) => set("oem", e.target.value)} placeholder="Helps buyers find an exact match" /></label>
      </div>

      <h2>2 · Fits which vehicles?</h2>
      <label className="check"><input type="checkbox" checked={f.universal} onChange={(e) => set("universal", e.target.checked)} /> Universal part (fits many vehicles)</label>
      {!f.universal && <>
        {fits.map((x, i) => (
          <div className="fitrow" key={i}>
            <select className="control" aria-label="Vehicle" value={x.modelId} onChange={(e) => setFits(fits.map((y, j) => j === i ? { ...y, modelId: e.target.value } : y))}>
              <option value="">Make &amp; model</option>{[...byMake].map(([mk, ms]) => <optgroup key={mk} label={mk}>{ms.map((m) => <option key={m.id} value={m.id}>{mk} {m.canonical_name}</option>)}</optgroup>)}
            </select>
            <select className="control" aria-label="From year" value={x.from} onChange={(e) => setFits(fits.map((y, j) => j === i ? { ...y, from: e.target.value, to: y.to || e.target.value } : y))}><option value="">From</option>{[...YEARS].reverse().map((y) => <option key={y}>{y}</option>)}</select>
            <select className="control" aria-label="To year" value={x.to} onChange={(e) => setFits(fits.map((y, j) => j === i ? { ...y, to: e.target.value } : y))}><option value="">To</option>{[...YEARS].reverse().filter((y) => !x.from || y >= Number(x.from)).map((y) => <option key={y}>{y}</option>)}</select>
            {fits.length > 1 && <button type="button" className="btn flat secondary sm" onClick={() => setFits(fits.filter((_, j) => j !== i))}>Remove</button>}
          </div>
        ))}
        <button type="button" className="btn flat secondary sm" onClick={() => setFits([...fits, { modelId: "", from: "", to: "" }])}>+ Add another vehicle</button>
        <p className="hint">Years {YEAR_MIN}–{YEAR_MAX}. Only list vehicles you are sure this part fits; buyers see it as &ldquo;seller-confirmed&rdquo;.</p>
      </>}

      <h2>3 · Price &amp; stock</h2>
      <div className="row3">
        <label className="field"><span>Price type</span><select className="control" value={f.priceType} onChange={(e) => set("priceType", e.target.value)}><option value="fixed">Fixed price</option><option value="negotiable">Negotiable</option><option value="quote_required">Request quote</option></select></label>
        <label className="field"><span>Price (GH₵){f.priceType !== "quote_required" && " *"}</span><input className="control" type="number" min="0.01" step="0.01" inputMode="decimal" disabled={f.priceType === "quote_required"} required={f.priceType !== "quote_required"} value={f.price} onChange={(e) => set("price", e.target.value)} /></label>
        <label className="field"><span>Availability</span><select className="control" value={f.stock} onChange={(e) => set("stock", e.target.value)}>{Object.entries(STOCK).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
      </div>
      <label className="field"><span>Quantity (optional)</span><input className="control" type="number" min="0" value={f.quantity} onChange={(e) => set("quantity", e.target.value)} /></label>

      <h2>4 · Photos</h2>
      <div className="photos">{photos.map((p, i) => <div key={p.url} className="ph-thumb"><img src={p.url} alt="" /><button type="button" aria-label="Remove photo" onClick={() => setPhotos(photos.filter((_, j) => j !== i))}>×</button>{i === 0 && <i>Main</i>}</div>)}
        {photos.length < 8 && <label className="ph-add">+ Add<input type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => { addPhotos(e.target.files); e.target.value = ""; }} /></label>}</div>
      <p className="hint">Up to 8 photos. Use clear photos of the real item, especially for used parts. Photos are resized automatically.</p>
      <label className="field"><span>Description</span><textarea className="control area" maxLength={1000} value={f.description} onChange={(e) => set("description", e.target.value)} /></label>

      {err && <p className="err" role="alert">{err}</p>}
      <div className="actions-row"><button className="btn" disabled={busy}>{busy ? "Saving…" : "Publish listing"}</button><button type="button" className="btn secondary" disabled={busy} onClick={() => submit(false)}>Save draft</button></div>
      <p className="hint">By publishing you confirm the details above are accurate.</p>
    </form>
  );
}
