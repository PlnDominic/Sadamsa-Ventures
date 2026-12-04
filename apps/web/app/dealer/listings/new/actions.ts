"use server";
import { listingInputSchema } from "@parts/shared";
import { requireDealer } from "@/lib/dealer";

type Payload = { id: string; publish: boolean; oem?: string; brand?: string; description?: string; side?: string; quantity?: number; imageKeys: string[]; data: unknown };

export async function createListing(p: Payload): Promise<{ ok: true } | { ok: false; error: string }> {
  const { sb, dealer } = await requireDealer();
  const parsed = listingInputSchema.safeParse(p.data);
  if (!parsed.success) return { ok: false, error: parsed.error.issues.map((i) => i.message).join(" · ") };
  const v = parsed.data;
  if (p.publish && p.imageKeys.length === 0) return { ok: false, error: "Add at least one photo to publish this listing." };
  // Photos must live in this dealer's own storage folder.
  if (p.imageKeys.some((k) => !k.startsWith(`${dealer.id}/${p.id}/`))) return { ok: false, error: "Invalid image reference." };

  const { data: loc } = await sb.from("dealer_locations").select("id").eq("dealer_id", dealer.id).eq("is_primary", true).maybeSingle();
  const { error } = await sb.from("listings").insert({
    id: p.id, dealer_id: dealer.id, part_id: v.partId ?? null, category_id: v.categoryId, title: v.title, description: p.description?.trim() || null,
    condition: v.condition, brand: p.brand?.trim() || null, price_type: v.priceType, price_ghs: v.priceType === "quote_required" ? null : v.priceGhs,
    stock_status: v.stockStatus, quantity: p.quantity ?? null, is_universal: v.isUniversal, pickup_location_id: loc?.id ?? null,
    attributes: p.side && p.side !== "na" ? { side: p.side } : {}, status: "draft",
  });
  if (error) return { ok: false, error: error.message };

  const cleanup = async (msg: string) => { await sb.from("listings").delete().eq("id", p.id); return { ok: false as const, error: msg }; };
  if (v.fitments.length) {
    const { error: e } = await sb.from("listing_fitments").insert(v.fitments.map((f) => ({ listing_id: p.id, model_id: f.modelId, year_from: f.yearFrom, year_to: f.yearTo, confidence: "seller_confirmed" })));
    if (e) return cleanup(e.message);
  }
  if (p.oem?.trim()) {
    const { error: e } = await sb.from("listing_identifiers").insert({ listing_id: p.id, identifier_type: "oem", identifier_value: p.oem.trim().toUpperCase() });
    if (e) return cleanup(e.message);
  }
  if (p.imageKeys.length) {
    const { error: e } = await sb.from("listing_images").insert(p.imageKeys.map((k, i) => ({ listing_id: p.id, storage_key: k, sort_order: i, is_primary: i === 0 })));
    if (e) return cleanup(e.message);
  }
  if (p.publish) {
    // Trigger enforces subscription eligibility + plan cap; keep the draft if it refuses.
    const { error: e } = await sb.from("listings").update({ status: "active" }).eq("id", p.id);
    if (e) return { ok: false, error: `Saved as draft, but could not publish: ${e.message}` };
  }
  return { ok: true };
}
