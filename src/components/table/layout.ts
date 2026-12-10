// THE TABLE STAGE (owner 2026-11-19): one fixed design size, scaled to fit the phone (game-ui-ux: one reference
// resolution, scaled). Everything on the table is placed in these units.
export const W = 442;
export const H = 884;
/** centre of the courtyard circle and its radius */
export const CY = 338; // (owner 2026-11-23 "make the table bigger", then "use the top space too": was 330, 352)
export const R = 148;
/** (owner 2026-12-08) THE ALTAR in the middle (box art from above): its centre, width, and the two hollows the Stones sit in */
export const ALTAR_CY = CY - 18;
export const ALTAR_W = 268;
export const ALTAR_H = Math.round((ALTAR_W * 552) / 540);
export const HOLLOW_R = Math.round(ALTAR_W * 0.1);
export const HOLLOWS = [0.368, 0.632].map((fx) => ({ x: W / 2 - ALTAR_W / 2 + fx * ALTAR_W, y: ALTAR_CY - ALTAR_H / 2 + 0.44 * ALTAR_H }));
/** the centre box sits BELOW the hollows so the Stones' seats stay in sight */
export const BOX_TOP = HOLLOWS[0].y + HOLLOW_R + 8;
/** (owner 2026-12-10 "the centre box should cover the altar") IN THE GAME the box sits over the altar, whose stone ring and
 *  flowers frame it. The lobby, the start and the end keep BOX_TOP: there the altar and the Stones are the show */
export const PLAY_BOX = { w: 220, h: 208, top: ALTAR_CY - 60 };
/** the ellipse the players stand on */
export const RX = 180;
export const RY = 236; // was 196, 222
/** where your area (the mat with your cards) begins */
export const HAND_TOP = 650; // (owner 2026-11-23 "cards and buttons smaller, table bigger": was 588)

/** you sit at the bottom; the others go round CLOCKWISE in seat order (the pile travels this way) */
export function seatSpot(seat: number, you: number, n: number) {
  const rel = (seat - you + n) % n;
  const a = Math.PI / 2 + (rel * 2 * Math.PI) / n;
  return { x: W / 2 + RX * Math.cos(a), y: CY + RY * Math.sin(a) };
}

/** THE CHAT in the middle of the ring (owner 2026-12-10 "make it bigger"): the biggest box that fits between the players for
 *  this table size. It never covers a name; it may cover the cards of the two players beside you. */
export function chatFrame(n: number) {
  const seats = Array.from({ length: n }, (_, i) => ({ ...seatSpot(i, 0, n), me: i === 0 }));
  let best = { left: 112, top: 190, width: W - 224, height: 265 }, area = 0;
  for (let left = 84; left <= 121; left++) {
    let top = 64, bottom = H;
    for (const p of seats) {
      if (p.x + 40 <= left || p.x - 40 >= W - left) continue; // beside the box
      if (p.y < CY) top = Math.max(top, p.y + 64); else bottom = Math.min(bottom, p.me ? p.y - 52 : p.y + 34);
    }
    const a = (W - 2 * left) * (bottom - top);
    if (a > area) { area = a; best = { left, top: Math.round(top), width: W - 2 * left, height: Math.round(bottom - top) }; }
  }
  return best;
}
