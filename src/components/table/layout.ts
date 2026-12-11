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

/** IN THE GAME every seat keeps its place and the text hangs below it (owner 2026-12-10: the last move, then who they might
 *  be). Full tables get smaller cards so the words have room: a closed card says nothing, the words do. */
// (owner 2026-12-11 "make the role cards smaller so the focus on the text will be better": was 86/72/60 high)
export const seatCard = (n: number) => (n <= 7 ? { h: 70, w: 49 } : n === 8 ? { h: 60, w: 42 } : { h: 52, w: 36 });
/** your own seat sits a little higher: the table's words about you fit above the garland */
export const YOU_UP = 22;
/** the room for text below a seat: its middle, width and height, clear of the next seat, the centre box and the garland */
export function belowSpot(seat: number, you: number, n: number): { cx: number; w: number; h: number } {
  const card = seatCard(n), half = (card.h + 18) / 2; // card + name tag
  const at = (s: number) => { const p = seatSpot(s, you, n); return s === you ? { x: p.x, y: p.y - YOU_UP } : p; };
  const { x, y } = at(seat), top = y + half;
  if (seat === you) { // between the texts of the two players beside you
    const b = belowSpot((you + 1) % n, you, n);
    return { cx: x, w: Math.min(240, 2 * (Math.abs(x - b.cx) - b.w / 2 - 4)), h: HAND_TOP - 4 - top };
  }
  let w = n > 8 ? 80 : x < 110 || x > W - 110 ? 102 : 130;
  let cx = Math.max(3 + w / 2, Math.min(W - 3 - w / 2, x));
  const L = W / 2 - PLAY_BOX.w / 2 - 4, boxEnd = PLAY_BOX.top + PLAY_BOX.h;
  let end = HAND_TOP - 4;
  const overBox = (c: number) => c + w / 2 > L && c - w / 2 < W - L;
  if (top < boxEnd && overBox(cx)) {
    if (top + 60 < PLAY_BOX.top) end = PLAY_BOX.top - 6; // above the box
    else { w = Math.min(w, L - 3); cx = x < W / 2 ? Math.min(cx, L - w / 2) : Math.max(cx, W - L + w / 2); } // in the strip beside it
  }
  for (let s = 0; s < n; s++) {
    const o = at(s);
    if (s === seat || o.y <= y + 1) continue;
    const dx = Math.abs(o.x - cx);
    if (dx < w / 2 + card.w / 2 + 44) end = Math.min(end, o.y - half - 8); // clear of their action tag (owner 2026-12-11)
    else if (dx < w / 2 + 40) end = Math.min(end, o.y + half - 26); // beside the card, above the name tag
  }
  return { cx, w, h: Math.max(0, end - top) };
}
