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
