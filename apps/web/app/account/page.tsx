import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const metadata = { title: "Account" };

async function saveName(fd: FormData) {
  "use server";
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/account");
  const name = String(fd.get("display_name") ?? "").trim().slice(0, 60);
  const { error } = await sb.from("profiles").update({ display_name: name || null }).eq("id", user.id);
  redirect(error ? `/account?error=${encodeURIComponent("Could not save your name.")}` : "/account?saved=1");
}
async function signOut() {
  "use server";
  await (await createClient()).auth.signOut();
  redirect("/");
}
async function deleteAccount(fd: FormData) {
  "use server";
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/account");
  if (String(fd.get("confirm")).trim().toUpperCase() !== "DELETE") redirect(`/account?error=${encodeURIComponent("Type DELETE to confirm.")}`);
  const admin = createAdminClient();
  const { error } = await admin.rpc("delete_account_data", { p_user: user.id });
  if (error) redirect(`/account?error=${encodeURIComponent(error.message.includes("dealer_owner") ? "You own a dealer shop. Please contact support to close the shop before deleting your account." : "Could not delete your account. Please try again.")}`);
  await admin.auth.admin.deleteUser(user.id);
  await sb.auth.signOut();
  redirect("/?deleted=1");
}

export default async function Account({ searchParams }: { searchParams: Promise<{ error?: string; saved?: string }> }) {
  const sb = await createClient();
  const { data: { user } } = await sb.auth.getUser();
  if (!user) redirect("/login?next=/account");
  const sp = await searchParams;
  const [{ data: profile }, { data: dealer }, { count: reqCount }, { count: favCount }] = await Promise.all([
    sb.from("profiles").select("display_name,phone").eq("id", user.id).maybeSingle(),
    sb.from("dealers").select("id,business_name").eq("owner_user_id", user.id).is("deleted_at", null).limit(1).maybeSingle(),
    sb.from("part_requests").select("id", { count: "exact", head: true }).in("status", ["open", "offers_received", "contacted"]),
    sb.from("favorites").select("listing_id", { count: "exact", head: true }).eq("user_id", user.id),
  ]);
  return (
    <div className="container narrow-form">
      <h1 className="page-title">Account</h1>
      <p className="lede">{profile?.phone ?? user.phone ?? "Signed in"}</p>
      {sp.error && <p className="err" role="alert">{sp.error}</p>}
      {sp.saved && <p className="notice" role="status">Saved.</p>}
      <form action={saveName} className="form-card">
        <label className="field"><span>Your name (optional)</span><input className="control" name="display_name" maxLength={60} defaultValue={profile?.display_name ?? ""} placeholder="How dealers should address you" /></label>
        <button className="btn sm" style={{ alignSelf: "flex-start" }}>Save</button>
      </form>
      <div className="acct-list">
        <a href="/request"><span>My requests</span><span>{reqCount ? <span className="count">{reqCount}</span> : null} ›</span></a>
        <a href="/favorites"><span>Saved parts</span><span>{favCount ?? 0} ›</span></a>
        <a href={dealer ? "/dealer" : "/dealer/register"}><span>{dealer ? `Dealer area · ${dealer.business_name}` : "Sell parts: register your shop"}</span><span>›</span></a>
      </div>
      <form action={signOut}><button className="btn secondary">Sign out</button></form>
      <section className="danger" aria-labelledby="del">
        <h2 id="del">Delete account</h2>
        <p className="meta">Removes your requests, saved parts and sign-in. Enquiries you sent keep the dealer&apos;s record but are no longer linked to you. This cannot be undone.</p>
        <form action={deleteAccount} className="inline" style={{ marginTop: 12 }}>
          <input className="control" name="confirm" placeholder="Type DELETE" autoComplete="off" style={{ maxWidth: 180 }} />
          <button className="btn danger-btn sm" style={{ marginTop: 0 }}>Delete my account</button>
        </form>
      </section>
    </div>
  );
}
