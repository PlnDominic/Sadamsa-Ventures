import { requireDealer } from "@/lib/dealer";
export const metadata = { title: "Shop profile" };
export default async function Profile() {
  const { sb, dealer } = await requireDealer();
  const { data: loc } = await sb.from("dealer_locations").select("*").eq("dealer_id", dealer.id).eq("is_primary", true).maybeSingle();
  const rows: [string, string | null][] = [["Shop name", dealer.business_name], ["Type", dealer.dealer_type], ["Phone", dealer.public_phone], ["WhatsApp", dealer.whatsapp_phone], ["Location", [loc?.locality, loc?.city].filter(Boolean).join(", ")], ["GhanaPost GPS", loc?.ghanapost_gps], ["Verification", dealer.verification_status.replace("_", " ")]];
  return <div><h1 className="page-title">Shop profile</h1><dl className="dl">{rows.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v || "—"}</dd></div>)}</dl><p className="hint">Editing profile details and uploading verification documents is coming next.</p></div>;
}
