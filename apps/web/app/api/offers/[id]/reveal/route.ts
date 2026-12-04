import { clientHash, currentUserId, errorResponse, isUuid } from "@/lib/contact";
import { createAdminClient } from "@/lib/supabase/admin";

// POST { channel } → dealer numbers for an offer on the signed-in buyer's own request.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  const user = await currentUserId();
  if (!user) return Response.json({ error: "Please sign in." }, { status: 401 });
  if (!isUuid(id) || !["call", "whatsapp"].includes(body.channel)) return Response.json({ error: "Bad request" }, { status: 400 });
  const { data, error } = await createAdminClient().rpc("reveal_offer_contact", { p_offer: id, p_channel: body.channel, p_client_hash: clientHash(req), p_user: user });
  if (error || !data?.[0]) return errorResponse(error?.message ?? "");
  const d = data[0];
  return Response.json({ dealerName: d.dealer_name, phone: d.public_phone, whatsapp: d.whatsapp_phone }, { headers: { "Cache-Control": "no-store" } });
}
