import { body, handle } from "@/server/http";
import { redeem, userOf } from "@/server/points";

/** PLAY TO PAY ②: claim the free Bale box with a delivery address (signed in) */
export async function POST(req: Request) {
  return handle(async () => redeem(await userOf(req), await body(req)));
}
