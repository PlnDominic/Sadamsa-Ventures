import { redirect } from "next/navigation";
import { requireUser, slugify } from "@/lib/dealer";
import { normalizeGhanaPhone } from "@parts/shared";

export const metadata = { title: "Register your shop" };
const TYPES = ["New parts shop", "Used / foreign-used parts", "Workshop / garage", "Wholesaler", "Other"];

async function register(formData: FormData) {
  "use server";
  const { sb, user } = await requireUser();
  const g = (k: string) => String(formData.get(k) ?? "").trim();
  const phone = normalizeGhanaPhone(g("public_phone"));
  const wa = g("whatsapp_phone") ? normalizeGhanaPhone(g("whatsapp_phone")) : null;
  if (!g("business_name") || !phone || (g("whatsapp_phone") && !wa) || !g("city") || !g("locality") || g("accept") !== "on")
    redirect("/dealer/register?error=" + encodeURIComponent("Please complete all required fields with valid Ghana phone numbers."));
  const { data: dealer, error } = await sb.from("dealers").insert({
    owner_user_id: user.id, business_name: g("business_name"), slug: `${slugify(g("business_name"))}-${Math.random().toString(36).slice(2, 6)}`,
    dealer_type: g("dealer_type"), description: g("description") || null, public_phone: phone, whatsapp_phone: wa, verification_status: "pending",
  }).select("id").single();
  if (error || !dealer) redirect("/dealer/register?error=" + encodeURIComponent(error?.message ?? "Could not create shop"));
  const { error: locErr } = await sb.from("dealer_locations").insert({
    dealer_id: dealer.id, region_id: Number(g("region_id")) || null, city: g("city"), locality: g("locality"),
    address: g("address") || null, ghanapost_gps: g("ghanapost_gps") || null, is_primary: true,
  });
  if (locErr) redirect("/dealer/register?error=" + encodeURIComponent(locErr.message));
  redirect("/dealer?welcome=1");
}

export default async function Register({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { sb } = await requireUser();
  const { data: { user } } = await sb.auth.getUser();
  const { data: existing } = await sb.from("dealers").select("id").eq("owner_user_id", user!.id).limit(1).maybeSingle();
  if (existing) redirect("/dealer");
  const { data: regions } = await sb.from("regions").select("id,name").order("name");
  const { error } = await searchParams;
  return (
    <div className="narrow-form">
      <h1 className="page-title">Register your shop</h1>
      <p className="lede">Buyers see your shop name, area and verification badge. Your phone number is only revealed when a buyer taps to contact you.</p>
      {error && <p className="err" role="alert">{error}</p>}
      <form action={register} className="form-card">
        <h2>Shop profile</h2>
        <label className="field"><span>Shop name *</span><input className="control" name="business_name" required maxLength={80} /></label>
        <label className="field"><span>Type of shop *</span><select className="control" name="dealer_type" required>{TYPES.map((t) => <option key={t}>{t}</option>)}</select></label>
        <label className="field"><span>What do you sell?</span><textarea className="control area" name="description" maxLength={400} placeholder="e.g. Toyota and Honda engine and suspension parts, new and used" /></label>
        <h2>Location</h2>
        <div className="row2">
          <label className="field"><span>Region</span><select className="control" name="region_id"><option value="">Select region</option>{regions?.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
          <label className="field"><span>City / town *</span><input className="control" name="city" required placeholder="Accra" /></label>
        </div>
        <label className="field"><span>Market / area *</span><input className="control" name="locality" required placeholder="Abossey Okai" /></label>
        <div className="row2">
          <label className="field"><span>Shop address</span><input className="control" name="address" /></label>
          <label className="field"><span>GhanaPost GPS (optional)</span><input className="control" name="ghanapost_gps" placeholder="GA-123-4567" /></label>
        </div>
        <h2>Contact</h2>
        <div className="row2">
          <label className="field"><span>Shop phone *</span><input className="control" name="public_phone" inputMode="tel" required placeholder="024 123 4567" /></label>
          <label className="field"><span>WhatsApp number</span><input className="control" name="whatsapp_phone" inputMode="tel" placeholder="Same as phone if blank" /></label>
        </div>
        <label className="check"><input type="checkbox" name="accept" /> I will keep my listings accurate and honour the prices and fitment I publish.</label>
        <button className="btn">Create shop</button>
        <p className="hint">Your shop shows as &ldquo;verification pending&rdquo; until our team reviews it. You can start listing right away.</p>
      </form>
    </div>
  );
}
