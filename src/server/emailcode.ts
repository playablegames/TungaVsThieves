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

/** (2026-12-03) The code email, in the box's look (night navy + gold). First codes went to Gmail's Spam, so it is a
 *  full email: sender name, what it is for, when it expires, what to do if it wasn't you, who sent it, and a plain-text
 *  copy saying the same. Owner: "copy code should be at the top, all OTP emails have it" — Gmail and phones show their
 *  own "Copy code" button when the code leads the SUBJECT and the first line, so it is in both. */
export function codeEmail(code: string): { subject: string; text: string; html: string } {
  const subject = `${code} is your Tunga vs Thieves code`;
  const text = [
    `${code} is your Tunga vs Thieves code.`,
    "",
    "Type it in the game to start playing. It expires in 1 hour.",
    "",
    "If you didn't ask for this code, ignore this email. Nobody can sign in without it.",
    "",
    "Playable Games, Mumbai",
    "https://tunga.playablegames.in",
  ].join("\n");
  const serif = "Georgia,'Times New Roman',serif";
  const html = `<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"></head>
<body style="margin:0;padding:0;background:#010a1f">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${code} is your Tunga vs Thieves code. It expires in 1 hour.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#010a1f;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px;background:#021230;border:1px solid #6b5420;border-radius:16px">
<tr><td align="center" style="padding:30px 24px 6px"><img src="https://tunga.playablegames.in/email/logo-gold.png" width="200" alt="Tunga vs Thieves" style="display:block;border:0;width:200px;max-width:70%;height:auto"></td></tr>
<tr><td align="center" style="padding:14px 24px 0;font-family:${serif};font-size:13px;letter-spacing:3px;color:#c9a54a;text-transform:uppercase">Your sign-in code</td></tr>
<tr><td align="center" style="padding:14px 24px 6px">
<table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="background:#0a1d45;border:1px solid #c9a54a;border-radius:12px;padding:16px 26px;font-family:Arial,Helvetica,sans-serif;font-size:36px;font-weight:bold;letter-spacing:10px;color:#f4d27a">${code}</td></tr></table>
</td></tr>
<tr><td align="center" style="padding:6px 24px 0;font-family:Arial,Helvetica,sans-serif;font-size:13px;color:#8fa0c4">Expires in 1 hour</td></tr>
<tr><td align="center" style="padding:20px 32px 0;font-family:${serif};color:#c9a54a;font-size:14px">&#9670;</td></tr>
<tr><td align="center" style="padding:12px 32px 4px;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5;color:#e8ecf5">Type it in the game to start playing.<br>The thieves are waiting.</td></tr>
<tr><td align="center" style="padding:14px 32px 28px;font-family:Arial,Helvetica,sans-serif;font-size:13px;line-height:1.5;color:#8fa0c4">Didn't ask for this code? Ignore this email.<br>Nobody can sign in without it.</td></tr>
</table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px"><tr><td align="center" style="padding:16px 24px;font-family:Arial,Helvetica,sans-serif;font-size:12px;line-height:1.5;color:#5d6b8a">Playable Games, Mumbai · <a href="https://tunga.playablegames.in" style="color:#c9a54a;text-decoration:none">tunga.playablegames.in</a></td></tr></table>
</td></tr></table></body></html>`;
  return { subject, text, html };
}

export async function sendCode(email: string): Promise<{ length: number }> {
  const code = await makeCode(email);
  const m = codeEmail(code);
  const ok = await mailTo(email, m.subject, m.text, m.html);
  if (!ok) throw new HttpError(503, "Couldn't send the email. Try again.");
  return { length: code.length };
}
