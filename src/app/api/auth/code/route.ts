// POST {email} -> emails a sign-in code (Instagram / Facebook browsers, where Google refuses to sign in)
import { HttpError } from "@/server/game";
import { body, handle } from "@/server/http";
import { limit } from "@/server/limits";
import { cleanEmail, sendCode } from "@/server/emailcode";

export async function POST(req: Request) {
  const b = await body(req);
  return handle(async () => {
    const email = cleanEmail(b.email);
    if (!email) throw new HttpError(400, "Check the email");
    await limit(req, "code", email);
    return sendCode(email);
  });
}
