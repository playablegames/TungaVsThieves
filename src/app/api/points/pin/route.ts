import { handle } from "@/server/http";
import { lookupPin } from "@/server/woo";

/** PLAY TO PAY ②: PIN code -> city + state for the address sheet */
export async function GET(req: Request) {
  return handle(async () => (await lookupPin(new URL(req.url).searchParams.get("pin") ?? "")) ?? { city: "", state: "" });
}
