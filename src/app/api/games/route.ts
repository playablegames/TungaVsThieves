import { createBotGame, createRoom } from "@/server/game";
import { body, handle } from "@/server/http";
import { userOf } from "@/server/points";

export async function POST(req: Request) {
  return handle(async () => {
    const b = await body(req);
    const uid = (await userOf(req))?.id; // PLAY TO PAY: signed-in seat (optional)
    // "Play with bots": the whole table, dealt and started, in one call
    if (b.bots !== undefined) return createBotGame(b.name, b.bots, b.games, uid);
    return createRoom(b.name, b.games, uid);
  });
}
