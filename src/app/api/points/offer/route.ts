import { body, handle } from "@/server/http";
import { answerOffer, userOf } from "@/server/points";

/** PLAY TO PAY ④: the one thank-you offer, answered once — { choice: "tunga" | "none" } */
export async function POST(req: Request) {
  return handle(async () => answerOffer(await userOf(req), (await body(req)).choice));
}
