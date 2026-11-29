import { body, handle } from "@/server/http";
import { limit } from "@/server/limits";
import { redeem, userOf } from "@/server/points";

/** PLAY TO PAY ②: claim the free Bale box with a delivery address (signed in) */
export async function POST(req: Request) {
  return handle(async () => {
    const user = await userOf(req);
    await limit(req, "redeem", user?.id);
    return redeem(user, await body(req));
  });
}
