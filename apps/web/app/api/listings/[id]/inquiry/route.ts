import { normalizeGhanaPhone } from "@parts/shared";
import { clientHash, currentUserId, errorResponse, isUuid } from "@/lib/contact";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = await req.json().catch(() => ({}));
  if (!isUuid(id) || typeof b.message !== "string") return Response.json({ error: "Bad request" }, { status: 400 });
  const phone = b.phone ? normalizeGhanaPhone(String(b.phone)) : null;
  if (b.phone && !phone) return Response.json({ error: "Enter a valid Ghana phone number or leave it blank." }, { status: 400 });
  const { error } = await createAdminClient().rpc("create_inquiry", { p_listing: id, p_message: b.message, p_buyer_phone: phone, p_consent: b.consent === true, p_client_hash: clientHash(req), p_user: await currentUserId() });
  if (error) return errorResponse(error.message);
  return Response.json({ ok: true });
}
