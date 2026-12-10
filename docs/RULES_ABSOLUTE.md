# Tunga vs Thieves — absolute rules for the app (ALL GAPS ANSWERED 2026-11-17; Dal Badal timing + elimination flow await the balance check)

The app cannot "adjust" the way a table does, so every step, edge case and tie is written down here.
Sources: **[P]** = the owner's 10 How-to-play pages (approved 2026-11-17) · **[C]** = what the current code does ·
**[?]** = a gap; the owner decides. Nothing marked [?] goes into code until the owner answers it.

---

## 1. Setup

| # | Rule | Source |
|---|---|---|
| 1.1 | 4 to 12 players. | [P] box |
| 1.2 | Teams by player count (villagers + thieves), as the code plays them (checked 2026-11-23): **4→3+1 · 5→3+2 (owner 2026-12-09: 4+1 gave the village 78%; 3+2 = 44%, 1,000 games) · 6→4+2 · 7→4+3 (owner 2026-12-10: 5+2 gave the village 71%; 4+3 = 47%, 3,000 games) · 8→5+3 · 9→6+3 · 10→6+4 · 11→7+4 · 12→8+4.** Rounds: 4-5 players 2 · 6-9 players 3 · 10-12 players 4. Owner 2026-11-23: 12 = 8+4 (only 4 thieves); **no further rule changes** — balance comes from the bots (habits + skill mix). Tried and rejected 2026-11-23: 5→3+2, 7→4+3, 8→6+2, 10→7+3 (each overshot ~20 points); other rounds (owner: no). History: 2026-11-22 tried 5→3+2 · 7→4+3 · 9→5+4 · 12→7+5; 2026-11-17 5 and 8 were 3+2, 5+3; 10 tried 7+3. | [C] |
| 1.3 | Rounds: 2 at 4–5 players · 3 at 6–9 · 4 at 10–12. | [P] |
| 1.4 | Role names: villagers Kisaan, Sarpanch, Baba, Teacher, Police, Doctor, NRI, Deewani · thieves Chor, Lootera, Gunda, Daku (4 thieves at most; Aawara removed 2026-11-23). Taken in that order up to the team size, then shuffled and dealt one each. | [C] |
| 1.4b | **Thieves do NOT know each other.** Each player knows only their own role. | owner |
| 1.4c | **Everyone is told at the start which roles are in play** (e.g. "Kisaan, Sarpanch, Baba, Teacher · Chor, Lootera"), so everyone knows how many villagers and thieves there are and which role names exist. | owner |
| 1.4d | **Everyone knows a Stone is never in the draw pile** — a Stone is always either with a player or in the Procession Pile. | owner |
| 1.5 | **No role powers.** Every villager plays the same; every thief plays the same. The text on role cards is flavour only. (Owner 2026-11-17: the Sarpanch card's "pass the stone" text is WRONG — a print fix; the Doctor's "catch the thieves & get both stones" is the correct villager line.) | owner Q1 |
| 1.6 | The box has 10 of each of the 6 action cards (60) + 2 Stones + 1 Dal Badal. | [C] |
| 1.7 | **Which action cards go into the deal?** Players × 2 action cards are taken, + 2 Stones + Dal Badal, shuffled. 2 each to every player, 3 face down = the Procession Pile. The rest of the action cards = the draw pile. The players × 2 are taken **at random from all 60**. | owner Q2 |
| 1.8 | A **random player** takes the first turn (they pick up the Procession Pile). | owner Q3 |
| 1.9 | Play goes **clockwise** (with you at the bottom of the circle, the next player is on your left), in the same order every round. "Next player" everywhere in these rules means this direction. | owner Q4 |

## 2. A turn

| # | Rule | Source |
|---|---|---|
| 2.1 | Pick up the 3-card pile. You hold 5. | [P] |
| 2.2 | Then EITHER play a matching pair of one action card, OR play nothing. Only one pair per turn. | [P] |
| 2.3 | Only the 6 action cards can be played as pairs. **Stones have no power** — they are only held or passed. **Dal Badal is played as a single card** (it is the only single card with a power). | owner Q5 |
| 2.4 | Every turn is ONE choice: **PLAY or PASS**. PLAY a pair: you hold 3 → pass all 3 → draw 2 from the draw pile at the end of your turn (back to 2). PASS: keep any 2, pass the other 3. | owner Q6 |
| 2.5 | **Playing nothing**: keep any 2, pass the other 3 face down to the next player. | [P] |
| 2.6 | You pass **any 3 cards, face down** — Stones and Dal Badal included. Nobody sees the pile until the next player picks it up. | owner Q7 |
| 2.7 | **Draw pile runs out**: shuffle all the discards into a new draw pile. If even that is not enough, the player draws what is left and holds fewer than 2 until cards come back. | owner Q8 |
| 2.8 | **Turn timer: 45 seconds** (owner 2026-11-21; was 20). If time runs out the app PASSES for you: keeps 2 at random, passes the other 3, never plays a pair. | owner Q9 (20 s); timeout = pass as proposed |
| 2.9 | A round ends when **every living player has had one turn**, counting from the first player. Out players are skipped, so rounds get shorter. | owner Q10 |

## 3. Action cards (each needs a matching pair)

| # | Card | Rule | Source |
|---|---|---|---|
| 3.1 | Talashi | Pick any living player; only you see their 2 action cards. | [P] |
| 3.2 | Hera Pheri | **STEAL, not swap** (owner 2026-11-17: the printed "draw 2 & swap" text is wrong). You take both cards of any living player. Flow: pair → you hold 3 → steal their 2 → **your own 3 go to the next player (no choosing) → you hold the 2 you stole**, no draw (owner 2026-11-23: "your 3 cards are gone to the next person and you can only draw 2 cards or get 2 cards"; same after a Faisla that puts someone out and a Teer Kaman hit). The robbed player **draws 2 straight away**. ⚠ How to play page 6 still says "Draw 2 cards, then swap 2" — fix. | owner Q11 + Q11b |
| 3.3 | Kundli | Pick any living player; you and they see each other's role, in secret. | [P] |
| 3.4 | Faisla | **Every living player votes, the caller too. No voting for yourself.** The player with the **most votes is out — plain most votes, no majority needed.** **You may choose not to vote (a "No vote" button).** 45 s to vote (owner 2026-11-21; was 20); no vote in time = no vote. **OPEN VOTE (owner 2026-11-20): every vote shows to everyone the moment it is cast, and any player may CHANGE their vote until the vote closes — so the table can agree on one target. The vote closes when the 45 s run out, or earlier: once everyone has voted, 5 s after the last change.** | owner Q12 + 2026-11-20 |
| 3.5 | Faisla tie | **A tie for most votes = no result, nobody is out.** | owner Q12 |
| 3.6 | Bhukamp | **The player who plays it picks the side: LEFT (the next player, the way the pile goes) or RIGHT** (owner 2026-12-09). **Only the Bhukamp player chooses: the side, and which of their cards to pass (any card, Stones and Dal Badal included). Everyone else has no choice: the card on that side of their hand (left card for left, right card for right) goes by itself** (owner 2026-12-09). All cards move at once, in secret. The player who played it joins in with the 3 they hold, then passes 3 and draws 2 as normal. 45 s (owner 2026-11-21); time out = a random card is passed. | owner Q13 (timer as proposed) |
| 3.7 | Teer Kaman | Pick a living player and name a role — **the exact role** (Chor ≠ Daku). **Name 1 role at 4–6 players, 2 roles at 7–12** (a hit if either is right). The app checks and announces **HIT** or **MISS** to everyone; the role itself stays secret. **2 roles named: the table learns only HIT or MISS, never which role; the shooter may announce it, and that is a claim. 1 role named: a hit confirms it** (owner 2026-12-10). Hit: they are out. Miss: you are out. | owner Q14 |

## 4. Dal Badal

| # | Rule | Source |
|---|---|---|
| 4.1 | Only a thief can use it, on their turn. The thief shows their role to everyone and picks 3 other living players. Those players swap role cards and play on with the new roles. | [P] |
| 4.2 | **The thief's own role card is in the shuffle: thief + 3 = 4 role cards**, shuffled and dealt back face down, one each. The thief may become a villager; a villager may become a thief. Each sees only their new card. | owner Q15 |
| 4.3 | **Dal Badal is that turn's play** — no pair the same turn. A thief holding it chooses PLAY A PAIR / PLAY DAL BADAL / PASS. After Dal Badal they hold 4: pass 3, keep 1, draw 1 at the end of the turn. **On screen (owner 2026-11-23): Dal Badal is played holding 2 cards — Dal Badal + the one you keep; the other 3 go on by themselves and the draw of 1 is automatic.** | owner Q5 + Q16 + 2026-11-23 |
| 4.4 | Fewer than 3 others alive: **the thief picks all of them** (e.g. 2 others left → 3 role cards shuffled). | owner |
| 4.5 | A villager holding it can never use it; it is passed like any card. | [P] |

### ✅ Dal Badal timing — DECIDED (owner 2026-11-17)
**Only on the thief's own turn**, as that turn's play (4.1, 4.3) — "just do Dal Badal on their turn, simple". Never out
of turn, never during a vote or a Teer Kaman. Team sizes per 1.2 (owner 2026-11-17: 5 = 4+1, 7 = 4+3 (2026-12-10), 8 = 5+3 (2026-11-22), 10 = 6+4).

## 5. Elimination

| # | Rule | Source |
|---|---|---|
| 5.1 | Only Faisla or Teer Kaman can put a player out. | [P] |
| 5.2 | Out by Faisla: your cards go to the player who played Faisla; the caller's own 3 go to the next player (owner 2026-11-23). | [P] |
| 5.3 | Right Teer Kaman: the shooter takes the target's cards and passes their own 3 to the next player (owner 2026-11-23). Wrong: the shooter is out, and their cards go to the next player. | [P] |
| 5.4 | Nobody ever holds too many: **Faisla (someone else out)**: caller holds 3 + their 2 = 5 → pass 3 → hold 2, no draw. **Teer Kaman hit**: shooter 3 + target's 2 = 5 → pass 3 → hold 2, no draw. **Teer Kaman miss**: the shooter is out; their 3 cards go to the next player AS THE PILE. **Faisla caller voted out by their own Faisla**: same — their 3 cards go to the next player as the pile. (Balance-subject.) | owner Q17 |
| 5.5 | The out player must give an extra vote to a living player. It is used once. A newer gift (from a later out player) cancels the older one. | [P] + [C] |
| 5.6 | The extra vote can be used in **a Faisla vote OR the final vote — the holder chooses (a tick box: "Use my extra vote here", their vote counts 2). Used once, then it is gone for good.** | owner Q18 |
| 5.7 | **Instant win**: if every thief is out the village wins at once; if every villager is out the thieves win at once (no final vote). Sides are counted AFTER any Dal Badal shuffle. | owner |
| 5.9 | **Roles stay secret even after going out.** Teer Kaman: the target shows their role card to the SHOOTER ONLY (hit or miss), then the result HIT/MISS is announced — never the role. Faisla: the out player's role is not shown. An out thief keeps their secret and can keep poisoning the game to the end. | owner 2026-11-17 |
| 5.8 | **Out players CAN**: talk during a Faisla / final vote (see 7.1) · give their extra vote once, as they go out. **Out players CANNOT**: hold cards, take turns, play or pass cards, vote, use Dal Badal, receive the extra vote, or be picked by any card. The pile always skips them. | owner Q19 + 2026-11-17 |

## 6. The end

| # | Rule | Source |
|---|---|---|
| 6.1 | After the last round, everyone living votes one player out. Tie: nothing happens. | [P] |
| 6.2 | The voted-out player's cards go to the other team: **a thief voted out with a Stone → that Stone counts for the village; a villager voted out with a Stone → it counts for the thieves.** No single player receives them; the game is counted straight after. | owner Q20 |
| 6.3 | Then the Stones are counted. Village wins if villagers hold both; thieves win if any thief holds one. | [P] |
| 6.4 | **A Stone in the 3-card pile when the game ends counts for the VILLAGE** (owner: it makes the village's job easier — the village is the side that needs help). Out players never hold cards (5.8), so no Stone is ever with an out player. | owner Q21 |
| 6.5 | Roles are revealed only at the end. | [P] |

## Dropped from the old code (not in the approved pages)
Surrender step · open debate before votes · Dal Badal as a shield / out of turn · Bhukamp both ways · 13–30 players.

## 7. Talking (online)

| # | Rule | Source |
|---|---|---|
| 7.1 | **(owner 2026-12-09, later the same day) PEOPLE TALK ANY TIME — "talk on your turn is a BOT rule, voice chat will always be on". The rest of this row is how BOTS talk:** Talk on your own turn only (say out loud, announce, whisper, chat). Your turn = your turn, the pass that ends it, and your Bhukamp. **A Faisla / final vote: everyone talks, out players too. A Teer Kaman aim: every living player may talk before the shot (3.7).** Any other time: read only ("Talk on your turn"). Bots follow the same rule. Words said out loud open in the centre of the table for everyone; a whisper opens there only for the player it is for, the rest see that it happened. Balance 300 games before → after: 5p 80→76, 6p 59→58, 8p 55→51, 10p 50→55, 12p 60→54. | owner 2026-12-09 |
