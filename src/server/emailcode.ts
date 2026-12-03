// EMAIL CODE SIGN-IN (2026-12-03, owner: "if insta then email code"; "there's already SMTP_PASS in vercel").
// The game makes the code itself instead of Supabase's mailer (no Supabase settings to change, no 2-an-hour cap):
// the admin API makes a one-time code for the email without sending anything, and our own mailbox sends it.
// The phone then signs in with supabase.auth.verifyOtp — a normal Supabase session, the same account as Google
// when it is the same email.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { HttpError } from "./game";
import { mailTo } from "./mail";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const admin: SupabaseClient | null = url && service ? createClient(url, service, { auth: { persistSession: false } }) : null;

export const cleanEmail = (raw: unknown): string | null => {
  const m = String(raw ?? "").trim().toLowerCase().slice(0, 120);
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(m) ? m : null;
};

/** a fresh code for this email (account made on first use); never sent anywhere but returned */
export async function makeCode(email: string): Promise<string> {
  if (!admin) throw new HttpError(503, "Sign-in is not available right now");
  let r = await admin.auth.admin.generateLink({ type: "magiclink", email });
  if (r.error) {
    // first time: make the account (email counts as confirmed once they type the code), then the code
    const made = await admin.auth.admin.createUser({ email, email_confirm: true });
    if (made.error && !/already|registered|exists/i.test(made.error.message)) throw new HttpError(500, "Couldn't start sign-in. Try again.");
    r = await admin.auth.admin.generateLink({ type: "magiclink", email });
  }
  const code = r.data?.properties?.email_otp;
  if (r.error || !code) throw new HttpError(500, "Couldn't make a code. Try again.");
  return code;
}

export async function sendCode(email: string): Promise<{ length: number }> {
  const code = await makeCode(email);
  const ok = await mailTo(email, `${code} is your Tunga code`,
    `${code}\n\nType this code in Tunga vs Thieves to play.\nIf you didn't ask for it, ignore this email.`,
    `<div style="font-family:Arial,sans-serif;color:#1f1f1f"><p style="font-size:32px;letter-spacing:6px;font-weight:bold;margin:0 0 12px">${code}</p><p>Type this code in Tunga vs Thieves to play.</p><p style="color:#747775;font-size:13px">If you didn't ask for it, ignore this email.</p></div>`);
  if (!ok) throw new HttpError(503, "Couldn't send the email. Try again.");
  return { length: code.length };
}
