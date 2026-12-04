import { redirect } from "next/navigation";
import { requireDealer } from "@/lib/dealer";
import { formatGHS } from "@parts/shared";
import { ActionButton } from "@/components/dealer/ActionButton";

export const metadata = { title: "Enquiries" };
const PAGE = 25;
const TABS = [
  { key: "reply", label: "Needs reply", statuses: ["new", "sent_to_dealer"] },
  { key: "contacts", label: "Calls & WhatsApp", statuses: ["buyer_contacted"] },
  { key: "responded", label: "Responded", statuses: ["dealer_responded"] },
  { key: "closed", label: "Closed", statuses: ["fulfilled", "closed"] },
] as const;
const STATUS_LABEL: Record<string, string> = { new: "New", sent_to_dealer: "Needs reply", buyer_contacted: "Contact tap", dealer_responded: "Responded", fulfilled: "Fulfilled", closed: "Closed" };
const ago = (iso: string) => { const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : new Date(iso).toLocaleDateString("en-GH", { day: "numeric", month: "short" }); };

async function setStatus(formData: FormData) {
  "use server";
  const { sb, dealer } = await requireDealer();
  const status = String(formData.get("status")), id = String(formData.get("id")), back = String(formData.get("back") || "/dealer/inquiries");
  if (!["dealer_responded", "fulfilled", "closed"].includes(status)) redirect(back);
  const { error } = await sb.from("inquiries").update({ status }).eq("id", id).eq("dealer_id", dealer.id);   // DB trigger also restricts this to status only
  redirect(error ? `${back}${back.includes("?") ? "&" : "?"}error=${encodeURIComponent(error.message)}` : back);
}

export default async function Inbox({ searchParams }: { searchParams: Promise<{ tab?: string; page?: string; error?: string }> }) {
  const { sb, dealer } = await requireDealer();
  const sp = await searchParams;
  const tab = TABS.find((t) => t.key === sp.tab) ?? TABS[0];
  const page = Math.max(1, Number(sp.page) || 1);

  const counts = await Promise.all(TABS.map(async (t) => (await sb.from("inquiries").select("id", { count: "exact", head: true }).eq("dealer_id", dealer.id).in("status", [...t.statuses])).count ?? 0));
  const { data: rows } = await sb.from("inquiries")
    .select("id,message,buyer_phone,contact_consent,channel,status,created_at,listing_id,listings(title,price_type,price_ghs)")
    .eq("dealer_id", dealer.id).in("status", [...tab.statuses]).order("created_at", { ascending: false }).range((page - 1) * PAGE, page * PAGE);
  const hasMore = (rows?.length ?? 0) > PAGE, list = (rows ?? []).slice(0, PAGE);
  const here = `/dealer/inquiries?tab=${tab.key}${page > 1 ? `&page=${page}` : ""}`;

  return (
    <div>
      <h1 className="page-title">Enquiries</h1>
      <p className="lede">Buyers who messaged you, or tapped to call or WhatsApp you from a listing.</p>
      {sp.error && <p className="err" role="alert">{sp.error}</p>}
      <div className="tabs" role="tablist">{TABS.map((t, i) => <a key={t.key} role="tab" aria-selected={t.key === tab.key} className={`tab ${t.key === tab.key ? "on" : ""}`} href={`/dealer/inquiries?tab=${t.key}`}>{t.label}{counts[i] > 0 && <span className="count">{counts[i]}</span>}</a>)}</div>

      {!list.length ? <p className="lede" style={{ marginTop: 28 }}>{tab.key === "reply" ? "You're all caught up. New buyer enquiries will appear here." : "Nothing here yet."}</p> : (
        <div className="inq-list">
          {list.map((r) => {
            const l = r.listings as unknown as { title: string; price_type: string; price_ghs: number | null } | null;
            const phone = r.contact_consent ? r.buyer_phone : null;
            const wa = phone ? `https://wa.me/${phone.replace(/\D/g, "")}?text=${encodeURIComponent(`Hello, this is ${dealer.business_name} replying to your enquiry about "${l?.title ?? "our listing"}".`)}` : null;
            return (
              <article className="inq" key={r.id}>
                <header>
                  <a href={`/listing/${r.listing_id}`} className="inq-title">{l?.title ?? "Listing"}</a>
                  <span className="meta">{l ? (l.price_type === "quote_required" ? "Request quote" : formatGHS(l.price_ghs)) : ""} · {ago(r.created_at)}</span>
                  <span className={`pill ${r.status === "sent_to_dealer" || r.status === "new" ? "ok" : ""}`}>{STATUS_LABEL[r.status]}</span>
                </header>
                {r.channel === "form" ? <p className="inq-msg">&ldquo;{r.message}&rdquo;</p> : <p className="inq-msg quiet">Buyer tapped <b>{r.channel === "whatsapp" ? "WhatsApp" : "Show phone number"}</b>. They have your number and may contact you.</p>}
                {r.channel === "form" && (phone ? <p className="meta">Buyer phone (shared with consent): <b>{phone}</b></p> : <p className="meta">This older enquiry has no contact number, so you cannot reply to the buyer.</p>)}
                <div className="inline">
                  {phone && <><a className="btn flat sm" href={`tel:${phone}`}>Call buyer</a><a className="btn flat sm wa" href={wa!} target="_blank" rel="noopener noreferrer">WhatsApp buyer</a></>}
                  {tab.key !== "responded" && tab.key !== "closed" && <ActionButton action={setStatus} fields={{ id: r.id, back: here, status: "dealer_responded" }} label="Mark responded" />}
                  {tab.key !== "closed" && <><ActionButton action={setStatus} fields={{ id: r.id, back: here, status: "fulfilled" }} label="Sold / fulfilled" /><ActionButton action={setStatus} fields={{ id: r.id, back: here, status: "closed" }} label="Close" /></>}
                </div>
              </article>
            );
          })}
        </div>
      )}
      {(page > 1 || hasMore) && <div className="pager">{page > 1 && <a className="btn flat secondary sm" href={`/dealer/inquiries?tab=${tab.key}&page=${page - 1}`}>← Newer</a>}{hasMore && <a className="btn flat secondary sm" href={`/dealer/inquiries?tab=${tab.key}&page=${page + 1}`}>Older →</a>}</div>}
    </div>
  );
}
