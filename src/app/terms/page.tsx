// TERMS OF USE (2026-11-16): the terms of use. Google Play's user-content policy wants the rules a player accepts before
// chatting or talking, with the behaviour that isn't allowed spelled out; India's IT Rules 2021 want a published user
// agreement. Plain words, short.
import type { Metadata } from "next";
import { A, LegalPage, Part, Points } from "@/components/LegalPage";
import { ADULT_AGE, COMPANY } from "@/lib/legal";
import { testWindow } from "@/server/points";

export const metadata: Metadata = { title: "Terms of use — Tunga vs Thieves" };
export const revalidate = 3600; // the Play to Pay dates come from the database (set on launch day)

const day = (d: Date) => d.toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" });

export default async function Terms() {
  const w = await testWindow().catch(() => null);
  const when = w ? <>From <b>{day(w.from)}</b> to <b>{day(w.to)}</b></> : <>For 3 months from launch</>;
  const until = w ? `on ${day(w.to)}` : "after those 3 months";
  return (
    <LegalPage title="Terms of use" lead="Tunga vs Thieves is a game of bluffing among friends. Lie about your cards as much as you like. Be decent to the people.">
      <Part title="Who can play">
        <Points items={[
          <>Playing at a table with other people is for players aged {ADULT_AGE} and over.</>,
          <>If you are under {ADULT_AGE} you can play against the computer players. Chat, voice and tables with other people stay closed.</>,
          <>The game asks when you were born before your first game. Answer truthfully.</>,
        ]} />
      </Part>
      <Part title="What is not allowed">
        <p>In your name, in messages and when you talk at a table:</p>
        <Points items={[
          "Bullying, threats or harassment of any player.",
          "Hate or abuse about religion, caste, gender, sexuality, disability, region or language.",
          "Sexual talk or content. Anything sexual involving a child is a crime and is reported to the police.",
          "Sharing someone's private details, such as their phone number, address or photos.",
          "Pretending to be another real person, or to be us.",
          "Asking a player for money, or using a table for betting or selling.",
          "Anything against the law in India.",
          "Breaking the game on purpose: hacking, scripts, or flooding a table.",
        ]} />
      </Part>
      <Part title="If someone breaks the rules">
        <Points items={[
          <>Tap their seat. You can mute them for yourself, and <b>Report this player</b> sends us a report with the table code.</>,
          "The host of a table can mute a player for everyone.",
          "We read every report. We can close a table, delete what was sent, and keep a player out where we are able to.",
          <>For anything serious, write to us: see <A href="/contact">Contact and complaints</A>.</>,
        ]} />
      </Part>
      <Part title="Voice and messages">
        <p>Voice at a table goes live between the phones and is not recorded by us. Messages you send are kept with that game. See <A href="/privacy">Privacy</A>.</p>
      </Part>
      <Part title="Free to play. Win a free Bale box.">
        <p>The game is free: no entry fee, no bets, nothing to pay to play.</p>
        <p>{when}, while the 20 boxes last:</p>
        <Points items={[
          "Sign in to play (18 and over): with Google, or with a code sent to your email. Under 18 plays with bots only and never signs in.",
          "You get 10 points for every win, at a table with friends or with bots. At most 5 wins a day count, and only games of 4 minutes or more where you made your own moves.",
          <>Only players aged {ADULT_AGE} and over can collect points, because tables with other people are for {ADULT_AGE}+.</>,
          "500 points = one free Bale box, delivered anywhere in India. One box per person.",
          "Claiming the box uses all your points.",
          "After you claim it, we may offer Tunga vs Thieves in the same parcel for ₹499, paid on delivery. Saying no doesn't change your free box.",
          "Points have no cash value. They can't be sold, transferred or exchanged for money.",
          <>The offer ends {until}, or once 20 boxes are claimed, whichever comes first. Points not used by then are lost.</>,
          "We can cancel points or a box won unfairly: one person using several accounts, fixed games, or bots and scripts.",
          "If you refuse the delivery, the box isn't sent again.",
          "We may change or end the offer. Boxes already claimed will still be sent.",
        ]} />
        <p>The printed card games are also sold at <A href={COMPANY.site}>playablegames.in</A>.</p>
      </Part>
      <Part title="Our work, your words">
        <p>The game, its rules, names and art belong to {COMPANY.name}. What you type or say stays yours; you let us carry it to the other players at your table and keep it with the game as described in Privacy.</p>
      </Part>
      <Part title="No promises we can't keep">
        <p>We try to keep the game running and fair, but it is offered as it is. A table can drop, a bug can spoil a game, and we may change or stop the game. As far as the law allows, we are not liable for loss that follows from using it.</p>
      </Part>
      <Part title="The law">
        <p>These rules follow the laws of India. Disputes go to the courts at Mumbai. If we change these rules, the game will ask you to agree again before your next game.</p>
      </Part>
    </LegalPage>
  );
}
