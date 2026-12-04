"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { normalizeGhanaPhone } from "@parts/shared";
import { createClient } from "@/lib/supabase/client";

export function LoginForm() {
  const router = useRouter(); const next = useSearchParams().get("next") || "/dealer";
  const [phone, setPhone] = useState(""); const [code, setCode] = useState(""); const [sent, setSent] = useState<string | null>(null);
  const [err, setErr] = useState(""); const [busy, setBusy] = useState(false); const [wait, setWait] = useState(0);
  useEffect(() => { if (wait <= 0) return; const t = setTimeout(() => setWait(wait - 1), 1000); return () => clearTimeout(t); }, [wait]);

  async function send(e?: React.FormEvent) {
    e?.preventDefault(); setErr("");
    const e164 = normalizeGhanaPhone(phone);
    if (!e164) return setErr("Enter a valid Ghana number, e.g. 024 123 4567");
    setBusy(true);
    const { error } = await createClient().auth.signInWithOtp({ phone: e164 });
    setBusy(false);
    if (error) return setErr(error.message);
    setSent(e164); setWait(60);
  }
  async function verify(e: React.FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    const { error } = await createClient().auth.verifyOtp({ phone: sent!, token: code.trim(), type: "sms" });
    setBusy(false);
    if (error) return setErr("That code didn't work or has expired. Request a new one.");
    router.replace(next); router.refresh();
  }
  return !sent ? (
    <form onSubmit={send} className="form-card">
      <label className="field"><span>Mobile number</span><input className="control" inputMode="tel" autoComplete="tel" placeholder="024 123 4567" value={phone} onChange={(e) => setPhone(e.target.value)} required /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={busy}>{busy ? "Sending…" : "Send code"}</button>
    </form>
  ) : (
    <form onSubmit={verify} className="form-card">
      <p className="hint" style={{ margin: 0 }}>Code sent to {sent}</p>
      <label className="field"><span>6-digit code</span><input className="control" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={code} onChange={(e) => setCode(e.target.value)} required /></label>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn" disabled={busy || code.length < 6}>{busy ? "Checking…" : "Verify & continue"}</button>
      <button type="button" className="btn secondary" disabled={wait > 0} onClick={() => send()}>{wait > 0 ? `Resend in ${wait}s` : "Resend code"}</button>
    </form>
  );
}
