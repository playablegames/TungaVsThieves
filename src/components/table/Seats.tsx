// THE PLAYERS round the courtyard (owner + team 2026-11-19, "classy"): every player is the CARD BACK with a gold
// name plate (no card count — owner 2026-11-20); whoever is up glows gold. YOUR seat shows your own role card face-up.
// No piles or Stones are ever shown — the pile passes player to player clockwise and the Stones pass secretly.
/* eslint-disable @next/next/no-img-element */
import { CardIcon, ROLE_BACK, roleArt } from "@/components/CardIcon";
import type { Card } from "@/rules/game";
import { isThiefRole, type Note } from "./knowledge";
import { BOX_TOP, W, seatSpot } from "./layout";
import type { Slot, Slots } from "./WhisperPanel";

/** your own knowledge of their Stone (Talashi, a pass, a Hera Pheri on you) CONFIRMS the Stone slot */
function withNote(slot: Slot | undefined, note: string | undefined): Slot | undefined {
  if (!note) return slot;
  const m = /(Tunga|Bhadra)/g, seen = note.match(m);
  const now = seen ? seen.join(" + ") : "No Stone";
  const claim = slot?.now?.replace(/^Took /, "");
  return { now, sure: true, was: claim && claim !== now ? slot!.now : undefined };
}
function SlotRow({ label, slot, bare = false }: { label: string; slot: Slot; bare?: boolean }) {
  const thief = slot.sure && label === "ROLE" && slot.now!.split("/").some(isThiefRole);
  return (
    <div className="flex max-w-full items-center gap-1 leading-[16px]" aria-label={`${label}: ${slot.now ?? "unknown"}${slot.sure ? " (confirmed)" : slot.now ? " (claimed)" : ""}${slot.was ? `, was ${slot.was}` : ""}`}>
      {!bare && <span className="shrink-0 text-[8.5px] font-bold tracking-[.8px] text-[#ffe7a6] opacity-75 [text-shadow:0_1px_2px_#000]">{label}</span>}
      {slot.was && <span className="min-w-0 shrink truncate text-[10.5px] font-semibold text-[#ffe7a6] line-through opacity-60 [text-shadow:0_1px_2px_#000]">{slot.was}</span>}
      {slot.now && (slot.sure ? (
        <span className="min-w-0 truncate rounded-full px-1.5 text-[11px] font-bold" style={thief ? { background: "#e8434b", color: "#fff" } : { background: "#f7bb1f", color: "#2a1404" }}>✓ {slot.now}</span>
      ) : (
        <span className="min-w-0 truncate rounded-full border border-dashed border-[#ffe7a6b0] bg-[#021230eb] px-1.5 text-[11px] font-semibold italic text-[#ffe7a6]">{slot.now}{slot.now.startsWith("Not ") ? "" : "?"}</span>
      ))}
    </div>
  );
}

/** the centre box (Centre.tsx: 204 wide, ~160 tall from BOX_TOP). A seat beside it gets the strip between the box and
 *  the edge for its chip + tags (width + shift so the strip's middle sits under it); other seats: null */
const BOX_HALF = 102 + 6;
function side(x: number, y: number): React.CSSProperties | undefined {
  const top = y + 40, bottom = y + 120; // the chip + tags sit ~40-120 below the seat's middle
  if (bottom < BOX_TOP - 4 || top > BOX_TOP + 176 || Math.abs(x - W / 2) < BOX_HALF) return undefined;
  const [a, b] = x < W / 2 ? [4, W / 2 - BOX_HALF] : [W / 2 + BOX_HALF, W - 4];
  return { width: b - a, transform: `translateX(${(a + b) / 2 - x}px)` };
}

/** the box's two shields (owner 2026-12-08): house = the village, mask = the thieves */
export const sideBadge = (role: string) => (isThiefRole(role) ? "/art/badges/thieves.webp" : "/art/badges/tunga.webp");

/** (owner 2026-12-09 "see the action taken at a glance, in the profile itself; passed = another colour") */
export interface Move_ { kind: "pass" | "play" | "hit" | "miss" | "dal"; text: string; card?: Card }
const CHIP: Record<Move_["kind"], { background: string; color: string; boxShadow: string }> = {
  pass: { background: "#2b3147f0", color: "#c9cfdf", boxShadow: "inset 0 0 0 1px rgba(201,207,223,.35)" },
  play: { background: "#2a1d04f0", color: "#f7bb1f", boxShadow: "inset 0 0 0 1px rgba(247,187,31,.75)" },
  hit: { background: "#0d3a22f0", color: "#7ee0a1", boxShadow: "inset 0 0 0 1px rgba(126,224,161,.8)" },
  miss: { background: "#4a1414f0", color: "#ff8a7a", boxShadow: "inset 0 0 0 1px rgba(255,138,122,.8)" },
  dal: { background: "#2d1f4af0", color: "#e6dcff", boxShadow: "inset 0 0 0 1px rgba(203,184,255,.8)" },
};

export interface SeatInfo { seat: number; name: string; alive: boolean; cards?: number; role?: string | null; hand?: string[] | null }

export function Seats({ clock = null, spot = null, lit = null, players, you, myRole, active, total, reveal = false, votes = {}, picked = [], hideYou = false, talking = [], muted = [], onSeat, doing = {}, thinking = null, saying = {}, bubbles = true, notes = {}, whispering = [], unread = {}, claims = {} }: {
  players: SeatInfo[]; you: number; myRole: string | null; active: number[];
  /** (owner 2026-12-06) a moment on the table: these seats glow, everyone else dims */
  spot?: number[] | null;
  /** (owner 2026-12-07 "make the players very dim and just highlight the active players") only these are lit */
  lit?: number[] | null;
  /** (owner 2026-12-06: "it should be clear whose turn, how much time left") the countdown, shown on the active seat */
  clock?: { left: number; total: number } | null;
  /** the lobby: seats round the table, counting the empty ones (default: the players) */
  total?: number;
  /** the game is over: every role card face up in its seat (owner 2026-11-23) */
  reveal?: boolean;
  /** while you play a card: the players you have picked glow (you pick them by name in the bottom area) */
  picked?: number[];
  /** a raised card sits over your seat — your role card hides under it */
  hideYou?: boolean;
  /** voice: who is talking right now (a green ring, owner 2026-11-21 task "bring back voice") */
  talking?: number[];
  /** (owner 2026-11-21: "I don't know what the bots played, there's no communication") their last move this round */
  doing?: Record<number, Move_>;
  /** (owner 2026-12-09) whose turn it is and still deciding: a "thinking…" bubble */
  thinking?: number | null;
  /** (owner 2026-12-09) the words now open in the centre: false = the speaker only lights up, no bubble on the seat */
  bubbles?: boolean;
  /** what they just said (bots' talk and typed talk), for a few seconds */
  saying?: Record<number, { text: string; key: number }>;
  /** players you muted for yourself (a small slashed speaker) */
  muted?: number[];
  /** tap another player's seat: chat + your tags (ProfileBox), and mute / report for people */
  onSeat?: (seat: number) => void;
  /** what only YOU know about them, kept all game (knowledge.ts): role from Kundli / Teer Kaman, cards seen or passed */
  notes?: Record<number, Note>;
  /** ANNOUNCED (owner 2026-12-07): a role or Stone said out loud about them, with who said it — "Daku · Moon" */
  claims?: Record<number, Slots>;
  /** they whispered just now (everyone sees THAT, never what) */
  whispering?: number[];
  /** whispers from them you haven't opened */
  unread?: Record<number, number>;
  /** [3.4] open vote: the live count on each player, a red bubble */
  votes?: Record<number, number>;
}) {
  return (
    <>
      {players.map((p) => {
        const { x, y } = seatSpot(p.seat, you, total ?? players.length);
        const turn = active.includes(p.seat) && p.alive;
        const me = p.seat === you;
        // (owner 2026-12-08) a role your Kundli (or Teer Kaman hit) showed you: their card is OPEN, face up — no tag
        const face = me ? roleArt(myRole) : reveal ? roleArt(p.role) : notes[p.seat]?.role ? roleArt(notes[p.seat].role!) : null;
        if (me && hideYou) return null;
        const inSpot = spot?.includes(p.seat) ?? false;
        const pick = picked.includes(p.seat) || inSpot;
        const dark = Boolean(lit) && !lit!.includes(p.seat) && !picked.includes(p.seat) && !saying[p.seat]; // (owner 2026-12-08) whoever is speaking lights up
        const talk = talking.includes(p.seat);
        const hush = whispering.includes(p.seat);
        // (owner 2026-12-09) the dimming is on the card and name only: the move chip under the name always reads
        const dim = { opacity: (p.alive ? 1 : 0.4) * (dark ? 0.26 : 1), filter: !p.alive ? "grayscale(1)" : dark ? "grayscale(.55) brightness(.8)" : undefined, transition: "opacity .45s ease-out, filter .45s ease-out" };
        const ring = (talk ? "0 0 0 5px rgba(126,224,161,.95), 0 0 18px rgba(126,224,161,.7), " : "") + (pick ? "0 0 0 3px #f7bb1f, 0 0 26px rgba(247,187,31,.95)" : turn ? "0 0 0 2.5px #f7bb1f, 0 0 22px rgba(247,187,31,.8)" : me ? "0 0 0 2px #f7bb1f" : "0 0 0 1.5px rgba(247,187,31,.55)");
        return (
          <div key={p.seat} className="absolute z-[2] flex -translate-x-1/2 -translate-y-1/2 flex-col items-center"
            onClick={onSeat ? () => onSeat(p.seat) : undefined} role={onSeat ? "button" : undefined} aria-label={onSeat ? `${p.name}: chat or announce` : undefined}
            style={{ left: x, top: y }}>
            <div className="relative" style={dim}>
              {/* (owner 2026-12-06) a woven mat on the ground under every player, with its shadow — nobody floats */}
              <span aria-hidden className="pointer-events-none absolute left-1/2 top-[50px] h-[44px] w-[84px] -translate-x-1/2 rounded-[10px]"
                style={{ background: "repeating-linear-gradient(90deg, #7a4a22 0 5px, #93602e 5px 10px)", boxShadow: "inset 0 0 0 2px #5a3414, 0 8px 14px rgba(0,0,0,.6)", opacity: 0.92 }} />
              {turn && clock && (
                <span className="absolute -right-[18px] top-[30px] z-[3] grid size-[30px] place-items-center rounded-full bg-[#021230] text-[12px] font-bold text-[#f7bb1f] shadow-[0_2px_6px_rgba(0,0,0,.6)]" aria-label={`${Math.ceil(clock.left)} seconds left`}>
                  <svg className="absolute inset-0" viewBox="0 0 30 30" aria-hidden>
                    <circle cx={15} cy={15} r={12.5} fill="none" stroke="rgba(247,187,31,.25)" strokeWidth={2.5} />
                    <circle cx={15} cy={15} r={12.5} fill="none" stroke={clock.left <= 10 ? "#ff8a7a" : "#f7bb1f"} strokeWidth={2.5} strokeLinecap="round" transform="rotate(-90 15 15)"
                      strokeDasharray={`${78.5 * Math.min(1, clock.left / clock.total)} 999`} />
                  </svg>
                  <span className="relative">{Math.ceil(clock.left)}</span>
                </span>
              )}
              <img src={face ?? ROLE_BACK} alt={me && myRole ? `You are ${myRole}` : ""} draggable={false}
                className="relative h-[86px] w-[60px] rounded-[6px] object-cover" style={{ boxShadow: `${ring}, 0 8px 16px rgba(0,0,0,.6)` }} />
              {muted.includes(p.seat) && (
                <span className="absolute -bottom-1 -left-[9px] grid size-[22px] place-items-center rounded-full bg-[#021230] text-[#ffe7a6] shadow-[0_0_0_1.5px_rgba(247,187,31,.6)]" aria-label={`${p.name} is muted for you`}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6" /></svg>
                </span>
              )}
              {talk && (
                <span className="absolute -left-[9px] -top-2 grid size-[22px] place-items-center rounded-full bg-[#7ee0a1] text-[#06321a] shadow-[0_0_0_2px_#021230]" aria-label={`${p.name} is talking`}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M4 10v4M9 6v12M14 3v18M19 8v8" /></svg>
                </span>
              )}
              {(hush || (unread[p.seat] ?? 0) > 0) && (
                <span className={`absolute -left-[10px] top-[30px] grid h-[22px] min-w-[22px] place-items-center rounded-full px-1 shadow-[0_0_0_2px_#021230] ${hush ? "tt-pop" : ""}`}
                  style={{ background: (unread[p.seat] ?? 0) > 0 ? "#f7bb1f" : "#ffe7a6", color: "#2a1404" }} aria-label={(unread[p.seat] ?? 0) > 0 ? `${unread[p.seat]} new from ${p.name}` : `${p.name} is whispering`}>
                  {(unread[p.seat] ?? 0) > 0 ? <span className="text-[11.5px] font-bold">{unread[p.seat]}</span>
                    : <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h16v11H9l-5 4z" /></svg>}
                </span>
              )}
              {reveal && (p.hand ?? []).some((c) => c === "TUNGA_STONE" || c === "BHADRA_STONE") && (
                // THE END (owner 2026-11-23: "I was instinctively searching where the Stone was"): the Stones they held, above their card
                <span className="absolute -top-[30px] left-1/2 flex -translate-x-1/2 gap-0.5" aria-label={`${p.name} held ${(p.hand ?? []).filter((c) => c.endsWith("_STONE")).map((c) => (c === "TUNGA_STONE" ? "the Tunga Stone" : "the Bhadra Stone")).join(" and ")}`}>
                  {(p.hand ?? []).filter((c) => c === "TUNGA_STONE" || c === "BHADRA_STONE").map((c) => (
                    <img key={c} src={c === "TUNGA_STONE" ? "/art/v2/stone_tunga-art.webp" : "/art/v2/stone_bhadra-art.webp"} alt="" className="size-[30px] object-contain drop-shadow-[0_2px_4px_rgba(0,0,0,.7)]" />
                  ))}
                </span>
              )}
              {(votes[p.seat] ?? 0) > 0 && (
                <span key={votes[p.seat]} className="tt-pop absolute -right-[9px] -top-2 grid h-[22px] min-w-[22px] place-items-center rounded-full bg-[#e8434b] px-1 text-[12px] font-bold text-white shadow-[0_0_0_2px_#021230]"
                  aria-label={`${votes[p.seat]} votes`}>{votes[p.seat]}</span>
              )}
            </div>
            {thinking === p.seat && !me && !(bubbles && saying[p.seat]) && (
              <div className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-[6] -translate-x-1/2" aria-label={`${p.name} is thinking`}>
                <div className="tt-pop relative flex items-center gap-1 rounded-2xl bg-[#fff7e0] px-2.5 py-1 text-[12.5px] font-semibold italic text-[#5a3a14] shadow-[0_6px_14px_rgba(0,0,0,.55)]">
                  thinking<span className="tt-dots" aria-hidden><i>.</i><i>.</i><i>.</i></span>
                  <span className="absolute -bottom-[5px] left-[calc(50%-5px)] size-[10px] rotate-45 bg-[#fff7e0]" />
                </div>
              </div>
            )}
            {bubbles && saying[p.seat] && (
              // the bubble keeps inside the screen: pinned to the seat's left or right edge near the sides
              // (owner 2026-12-08) big enough to read at a glance, a tail pointing at the speaker
              <div className="pointer-events-none absolute bottom-[calc(100%+8px)] z-[6] w-max max-w-[170px]"
                style={x > W - 110 ? { right: -8 } : x < 110 ? { left: -8 } : { left: "50%", transform: "translateX(-50%)" }}>
                <div key={saying[p.seat].key} className="tt-pop relative rounded-2xl bg-[#fff7e0] px-3 py-1.5 text-center text-[15px] font-semibold leading-tight text-[#2a1404] shadow-[0_6px_14px_rgba(0,0,0,.55)]">
                  {saying[p.seat].text}
                  <span className="absolute -bottom-[5px] size-[11px] rotate-45 bg-[#fff7e0]" style={x > W - 110 ? { right: 30 } : x < 110 ? { left: 30 } : { left: "calc(50% - 5px)" }} />
                </div>
              </div>
            )}
            <div className="relative -mt-1.5" style={dim}>
              <div className="max-w-[112px] truncate whitespace-nowrap rounded-full bg-[#021230f0] px-3 py-[3px] text-[12.5px] font-semibold"
                style={{ color: me ? "#f7bb1f" : turn ? "#ffe7a6" : "#fff", boxShadow: `inset 0 0 0 ${me || turn ? 1.5 : 1}px rgba(247,187,31,${me || turn ? 1 : 0.55})` }}>
                {me ? `${p.name} · you` : p.name}
              </div>
              {(me ? myRole : reveal ? p.role : null) && (
                // (owner 2026-12-08, box art) your side as the box's shield on YOUR name tag all game (only your phone knows
                // your role); at THE END every seat shows its side the same way
                <img src={sideBadge(me ? myRole! : p.role!)} alt={isThiefRole(me ? myRole! : p.role!) ? "Thief" : "Villager"}
                  className="absolute -left-[13px] top-1/2 h-[28px] w-auto -translate-y-1/2 drop-shadow-[0_2px_3px_rgba(0,0,0,.7)]" draggable={false} />
              )}
            </div>
            {/* (owner 2026-12-10 "these tags are coming over the centre box") a side seat beside the box keeps its chip + tags
                in the strip between the box and the screen edge; wraps instead of crossing the box */}
            <div className="flex flex-col items-center" style={side(x, y)}>
            {doing[p.seat] && !me && (
              <div className="tt-pop mt-[3px] flex max-w-[min(150px,100%)] items-center gap-1 rounded-full py-[2px] pl-[3px] pr-2 text-[12px] font-bold leading-[16px] shadow-[0_2px_6px_rgba(0,0,0,.65)]"
                style={{ ...CHIP[doing[p.seat].kind], opacity: p.alive ? 1 : 0.7, translate: side(x, y) ? undefined : `${x < 79 ? 79 - x : x > W - 79 ? W - 79 - x : 0}px 0` }} key={doing[p.seat].text} aria-label={`${p.name}: ${doing[p.seat].kind === "pass" ? `passed ${doing[p.seat].text} cards` : doing[p.seat].text}`}>
                {doing[p.seat].card ? <CardIcon c={doing[p.seat].card!} className="size-[16px] shrink-0" />
                  : <span className="grid size-[16px] shrink-0 place-items-center text-[11px]" aria-hidden>{doing[p.seat].kind === "pass" ? "⏭" : ""}</span>}
                <span className="truncate">{doing[p.seat].text}</span>
              </div>
            )}
            {/* (owner 2026-12-10) THE 3-SLOT SEAT: slot 1 = the chip above; slot 2 = ROLE, slot 3 = STONE — newest only,
                the one it replaced struck through when they clash; solid = confirmed, dashed = a claim */}
            {(() => {
              const sl = claims[p.seat] ?? {};
              // a role you have SEEN (Kundli / hit) is the open card itself: no role slot
              const role = !me && notes[p.seat]?.role ? undefined : sl.role;
              const stone = !me ? withNote(sl.stone, notes[p.seat]?.cards) : sl.stone;
              if (!role && !stone) return null;
              const rows = [role && <SlotRow key="r" label="ROLE" slot={role} bare={me} />, stone && <SlotRow key="s" label="STONE" slot={stone} bare={me} />];
              // your own seat: left of your card (below it is the bubble row, right of it the clock)
              return me ? <div className="absolute right-[calc(50%+38px)] -top-[10px] z-[4] flex w-max max-w-[84px] flex-col items-end gap-[3px]">{rows}</div> : <div className="mt-0.5 flex max-w-full flex-col items-center gap-[2px]">{rows}</div>;
            })()}
            </div>

          </div>
        );
      })}
    </>
  );
}
