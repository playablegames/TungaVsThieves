// THE PLAYERS round the courtyard (owner + team 2026-11-19, "classy"): every player is the CARD BACK with a gold
// name plate (no card count — owner 2026-11-20); whoever is up glows gold. YOUR seat shows your own role card face-up.
// No piles or Stones are ever shown — the pile passes player to player clockwise and the Stones pass secretly.
/* eslint-disable @next/next/no-img-element */
import { ROLE_BACK, roleArt } from "@/components/CardIcon";
import { isThiefRole, type Note } from "./knowledge";
import { PLAY_BOX, W, seatSpot, belowSpot, seatCard, YOU_UP } from "./layout";
import type { Below, LastMove, Said } from "./live";

/** the centre box (layout.ts PLAY_BOX). A seat beside it gets the strip between the box and
 *  the edge for its chip + tags (width + shift so the strip's middle sits under it); other seats: null */
const BOX_HALF = PLAY_BOX.w / 2 + 5;
const BOX_END = PLAY_BOX.top + PLAY_BOX.h;
/** "thinking…" (~88 wide) slides sideways off the centre box */
function thinkShift(x: number, y: number): number {
  if (y - 46 < PLAY_BOX.top || y - 76 > BOX_END + 4 || Math.abs(x - W / 2) < 40) return 0;
  const edge = PLAY_BOX.w / 2 + 46; // half the box + half the bubble
  return x < W / 2 ? Math.min(0, W / 2 - edge - x) : Math.max(0, W / 2 + edge - x);
}

/** a long name on a seat at the screen's edge slides in until all of it shows */
function nameShift(x: number, name: string): number {
  const half = Math.min(112, name.length * 7.4 + 20) / 2 + 2;
  return Math.max(0, half - x) - Math.max(0, half - (W - x));
}

/** a seat near the screen's edge: its words keep clear of the centre box */
const sideSeat = (x: number) => x < 110 || x > W - 110;

/** the box's two shields (owner 2026-12-08): house = the village, mask = the thieves */
export const sideBadge = (role: string) => (isThiefRole(role) ? "/art/badges/thieves.webp" : "/art/badges/tunga.webp");

export interface SeatInfo { seat: number; name: string; alive: boolean; cards?: number; role?: string | null; hand?: string[] | null }

// (owner 2026-12-11) what others say: village role green, thief role red; a Stone in its own colour
const THIEF_WORDS = new Set(["Chor", "Lootera", "Gunda", "Daku", "Thief"]);
function aboutColour(line: string) {
  const word = line.replace(/ ×\d+$/, "");
  if (word.startsWith("Have Tunga")) return "#ffb04a";
  if (word.startsWith("Have Bhadra")) return "#8cc4ff";
  if (word === "No Stone") return "#c9cfdf";
  return THIEF_WORDS.has(word) ? "#ff7a6a" : "#7fe08a";
}

export function Seats({ clock = null, below, spot = null, lit = null, players, you, myRole, active, total, reveal = false, votes = {}, picked = [], hideYou = false, talking = [], muted = [], onSeat, doing = {}, thinking = null, saying = {}, notes = {}, whispering = [], unread = {}, live = {} }: {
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
  doing?: Record<number, LastMove>;
  /** (owner 2026-12-09) whose turn it is and still deciding: a "thinking…" bubble */
  thinking?: number | null;
  /** what they just said (bots' talk and typed talk), for a few seconds */
  saying?: Record<number, { text: string; key: number }>;
  /** players you muted for yourself (a small slashed speaker) */
  muted?: number[];
  /** tap another player's seat: chat + your tags (ProfileBox), and mute / report for people */
  onSeat?: (seat: number) => void;
  /** what only YOU know about them, kept all game (knowledge.ts): role from Kundli / Teer Kaman, cards seen or passed */
  notes?: Record<number, Note>;
  /** THE LIVE ARGUMENT (owner 2026-12-10, live.ts): what each player said, above the one who said it, until their next turn */
  live?: Record<number, Said[]>;
  /** who they might be (live.ts whoTheyMightBe): their own claim, then what others say about them */
  below?: Record<number, Below>;
  /** they whispered just now (everyone sees THAT, never what) */
  whispering?: number[];
  /** what they said that you haven't opened (whisper = at least one was whispered to you) */
  unread?: Record<number, { n: number; whisper: boolean }>;
  /** [3.4] open vote: the live count on each player, a red bubble */
  votes?: Record<number, number>;
}) {
  return (
    <>
      {players.map((p) => {
        const count_ = total ?? players.length, game = Boolean(below) && !reveal;
        const spot_ = seatSpot(p.seat, you, count_), x = spot_.x, y = spot_.y - (game && p.seat === you ? YOU_UP : 0);
        const size = game ? seatCard(count_) : { h: 86, w: 60 };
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
            onClick={onSeat ? () => onSeat(p.seat) : undefined} role={onSeat ? "button" : undefined} aria-label={onSeat ? `${p.name}: whisper or announce` : undefined}
            style={{ left: x, top: y, zIndex: me && saying[p.seat] ? 5 : live[p.seat]?.length || thinking === p.seat ? 4 : undefined }}>
            <div className="relative" style={dim}>
              {/* (owner 2026-12-06) a woven mat on the ground under every player, with its shadow — nobody floats */}
              <span aria-hidden className="pointer-events-none absolute left-1/2 h-[44px] -translate-x-1/2 rounded-[10px]"
                style={{ top: size.h - 36, width: size.w + 24, background: "repeating-linear-gradient(90deg, #7a4a22 0 5px, #93602e 5px 10px)", boxShadow: "inset 0 0 0 2px #5a3414, 0 8px 14px rgba(0,0,0,.6)", opacity: 0.92 }} />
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
                className="relative rounded-[6px] object-cover" style={{ height: size.h, width: size.w, boxShadow: `${ring}, 0 8px 16px rgba(0,0,0,.6)` }} />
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
              {hush && !unread[p.seat] && (
                <span className="tt-pop absolute -left-[10px] top-[30px] grid size-[22px] place-items-center rounded-full bg-[#5b3fa0] text-[#f2ecff] shadow-[0_0_0_2px_#021230]" aria-label={`${p.name} is whispering`}>
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M4 4h16v11H9l-5 4z" /></svg>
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
            {/* (owner 2026-12-11 "last action at the top") above the card, every seat (yours too), clear of the unread number;
                a bubble or "thinking" takes its place */}
            {/* (owner 2026-12-11 "upper and lower text are clashing") one line in a small dark tag ON the card's top edge, so it
                never reaches the words of the seat above */}
            {game && doing[p.seat] && !live[p.seat]?.length && thinking !== p.seat && (
              <div className="pointer-events-none absolute bottom-[calc(100%-9px)] z-[4] flex w-[120px] justify-center"
                style={{ left: `calc(50% - ${60 - Math.max(0, 63 - x) + Math.max(0, x + 63 - W)}px)`, opacity: p.alive ? 1 : 0.7 }}>
                <p className="tt-pop whitespace-nowrap rounded-full bg-[rgba(2,18,48,.92)] px-1.5 py-px font-semibold shadow-[0_0_0_1px_rgba(247,187,31,.35)]"
                  style={{ color: doing[p.seat]!.passed ? "#c9cfdf" : "#f7bb1f", fontSize: count_ > 8 ? 9 : 10, lineHeight: count_ > 8 ? "12px" : "13px" }}>{doing[p.seat]!.text}</p>
              </div>
            )}
            {/* (owner 2026-12-10) said and not read yet: a number above them, never dimmed; tap them to read it */}
            {unread[p.seat] && !reveal && !live[p.seat]?.length && thinking !== p.seat && (
              <span key={unread[p.seat].n} className={`tt-pop pointer-events-none absolute z-[5] ${game && doing[p.seat] ? "-left-[12px] -top-[16px]" : "-top-[13px] left-1/2 -ml-[12px]"} grid h-[24px] w-[24px] place-items-center rounded-full rounded-bl-[5px] text-[12.5px] font-bold shadow-[0_0_0_2px_#021230,0_4px_10px_rgba(0,0,0,.5)]`}
                style={unread[p.seat].whisper ? { background: "#5b3fa0", color: "#f2ecff" } : { background: "#fff7e0", color: "#2a1404" }} aria-label={`${unread[p.seat].n} new from ${p.name}`}>{Math.min(9, unread[p.seat].n)}</span>
            )}
            {thinking === p.seat && !me && !live[p.seat]?.length && (
              <div className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-[6]" style={{ transform: `translateX(calc(-50% + ${thinkShift(x, y)}px))` }} aria-label={`${p.name} is thinking`}>
                <div className="tt-pop relative flex items-center gap-1 rounded-2xl bg-[#fff7e0] px-2.5 py-1 text-[12.5px] font-semibold italic text-[#5a3a14] shadow-[0_6px_14px_rgba(0,0,0,.55)]">
                  thinking<span className="tt-dots" aria-hidden><i>.</i><i>.</i><i>.</i></span>
                  <span className="absolute -bottom-[5px] size-[10px] rotate-45 bg-[#fff7e0]" style={{ left: `calc(50% - ${5 + Math.max(-28, Math.min(28, thinkShift(x, y)))}px)` }} />
                </div>
              </div>
            )}
            {/* your own words: one line, only while just said (you know what you said); the others keep theirs till their turn */}
            {live[p.seat]?.length > 0 && (!me || saying[p.seat]) && (() => {
              // above the speaker, always inside the screen and clear of the centre box; just said = bright, older = softer
              const count = total ?? players.length;
              // words at the height of the centre box go in the strip beside it, never over it
              const beside = !me && y - 46 > PLAY_BOX.top && y - 100 < BOX_END + 4;
              const w = me ? 204 : beside ? W / 2 - BOX_HALF - 3 : sideSeat(x) || count > 8 ? 110 : 190;
              // the top left seat keeps clear of the settings button
              const cx = beside ? (x < W / 2 ? 3 + w / 2 : W - 3 - w / 2) : Math.max((!me && y < 190 && x < 130 ? 64 : 4) + w / 2, Math.min(W - 4 - w / 2, x));
              return (
                <div className="pointer-events-none absolute bottom-[calc(100%+6px)] flex justify-center" style={{ width: w, left: `calc(50% + ${cx - x}px)`, transform: "translateX(-50%)" }}>
                  <div key={live[p.seat].at(-1)!.n} className="tt-pop max-w-full rounded-[12px] bg-[#fff7e0] px-2 py-[3px] [overflow-wrap:anywhere] text-center text-[12px] font-semibold leading-[14.5px] text-[#2a1404] shadow-[0_6px_14px_rgba(0,0,0,.55)]"
                    style={{ opacity: saying[p.seat] ? 1 : 0.9, minWidth: Math.min(w, 2 * Math.abs(cx - x) + 28),
                      fontSize: w < 120 && live[p.seat].some((l) => l.text.split(" ").some((word) => word.length > 10)) ? 10.5 : undefined }} aria-label={`${p.name} says: ${live[p.seat].map((l) => l.text).join(". ")}`}>
                    {live[p.seat].map((l) => <p key={l.text} className={me ? "truncate" : y < 120 ? "line-clamp-2 text-balance" : "line-clamp-3 text-balance [&+p]:mt-[3px]"}>{l.text}</p>)}
                  </div>
                  <span className="absolute -bottom-[4px] size-[9px] rotate-45 bg-[#fff7e0]" style={{ left: Math.max(8, Math.min(w - 17, w / 2 + (x - cx) - 4)) }} />
                </div>
              );
            })()}
            <div className="relative -mt-1.5" style={{ ...dim, ...(dark && p.alive && below?.[p.seat] ? { opacity: 0.8 } : {}) /* words below a name nobody can read map nobody */, transform: `translateX(${nameShift(x, p.name)}px)` }}>
              <div className={`max-w-[112px] truncate whitespace-nowrap rounded-full bg-[#021230f0] py-[3px] font-semibold ${p.name.length > 9 ? "px-2 text-[11.5px]" : "px-3 text-[12.5px]"}`}
                style={{ color: me ? "#f7bb1f" : turn ? "#ffe7a6" : "#fff", boxShadow: `inset 0 0 0 ${me || turn ? 1.5 : 1}px rgba(247,187,31,${me || turn ? 1 : 0.55})` }}>
                {me && p.name.length < 8 ? `${p.name} · you` : p.name}
              </div>
              {(me ? myRole : reveal ? p.role : null) && (
                // (owner 2026-12-08, box art) your side as the box's shield on YOUR name tag all game (only your phone knows
                // your role); at THE END every seat shows its side the same way
                <img src={sideBadge(me ? myRole! : p.role!)} alt={isThiefRole(me ? myRole! : p.role!) ? "Thief" : "Villager"}
                  className="absolute -left-[13px] top-1/2 h-[28px] w-auto -translate-y-1/2 drop-shadow-[0_2px_3px_rgba(0,0,0,.7)]" draggable={false} />
              )}
            </div>
            {/* (owner 2026-12-10) BELOW THE SEAT, hanging free so the seat never moves: the last move in full words (gold = a card,
                grey = passed), then who they might be: plain words, all alike, always with whose word it is. Never a tick, a box
                or a role's colour. A line with no room left wraps into a hidden second column: whole lines only, the first first */}
            {game && (() => {
              const b = p.alive ? below![p.seat] : undefined, at = belowSpot(p.seat, you, count_), many = count_ > 8;
              // (owner 2026-12-11) their own claims (cream), then what others say about them (the accusation colour)
              const lines = b ? [...(b.own ? [b.own] : []), ...b.others] : [];
              const about = b?.about ?? [];
              if (!lines.length && !about.length) return null;
              // (owner 2026-12-11 "fix all glitches") the bubble of the seat just under this one sits over these words: they
              // step aside while it shows
              const here = seatSpot(p.seat, you, count_);
              const covered = players.some((q) => q.seat !== p.seat && live[q.seat]?.length && (() => { const o = seatSpot(q.seat, you, count_); return Math.abs(o.x - here.x) < 80 && o.y > here.y && o.y - here.y < 200; })());
              const shade = "[text-shadow:0_1px_3px_#000,0_0_6px_#000] [overflow-wrap:anywhere] tt-pop w-full shrink-0 text-balance text-center";
              return (
                <div className="relative h-0 w-0">
                  <div className="absolute top-0 flex flex-col flex-wrap content-start overflow-hidden transition-opacity duration-200" data-room={p.seat} style={{ width: at.w, height: at.h, left: at.cx - x - at.w / 2, opacity: covered ? 0 : 1 }}>
                    {lines.map((line) => <p key={line} data-below={p.seat} className={`${shade} pt-px font-medium text-[#fff7e0] ${many ? "text-[9.5px] leading-[10.5px]" : "text-[10.5px] leading-[11.5px]"}`}>{line}</p>)}
                    {about.map((line) => <p key={`a${line}`} data-about={p.seat} style={{ color: aboutColour(line) }} className={`${shade} pt-px font-semibold ${many ? "text-[9.5px] leading-[10.5px]" : "text-[10.5px] leading-[11.5px]"}`}>{line}</p>)}
                  </div>
                </div>
              );
            })()}
          </div>
        );
      })}
    </>
  );
}
