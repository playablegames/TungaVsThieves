import { handle } from "@/server/http";
import { pointsOf, userOf } from "@/server/points";

/** PLAY TO PAY: the signed-in player's points (Authorization: Bearer <Supabase access token>) */
export async function GET(req: Request) {
  return handle(async () => pointsOf(await userOf(req)));
}
