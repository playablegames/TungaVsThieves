// WELCOME TO TUNGA VILLAGE (owner 2026-12-10, the owner's own script). Plays once at the start of a game, before the
// "who wins" screen and the roles. 11.8 s (owner: "make the entire film quicker"), four shots, words always BELOW the picture:
//   1 the village under the moon   2 the villagers   3 the two Stones   4 the thieves, one slow climb → "Let the game begin" → black
// Sounds are played by the phone on cue: src/lib/filmCues.ts "welcome". Length: src/components/table/spot.ts FILM_MS.
import type { ReactNode } from "react";
import { AbsoluteFill, Easing, Img, interpolate, random, Sequence, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { CINZEL, clamp, GOLD, GOLD_SOFT, Sparks } from "./common";
import villageSrc from "./assets/village-night.webp";
import coverSrc from "./assets/cover-night.webp";

const VILLAGE = villageSrc as unknown as string, COVER = coverSrc as unknown as string;
const NIGHT = "#020a1e";
const ease = Easing.bezier(0.45, 0, 0.3, 1);
/** shot starts, in frames */
export const CUT = { village: 0, people: 66, stones: 162, thieves: 228, end: 354 };
const FADE = 8;

/** a shot fades in over the one before it */
function Shot({ children, len }: { children: ReactNode; len: number }) {
  const f = useCurrentFrame();
  return <AbsoluteFill style={{ background: NIGHT, overflow: "hidden", opacity: interpolate(f, [0, FADE], [0, 1], clamp) }}>{children}<Dust len={len} /></AbsoluteFill>;
}

/** fireflies over every shot, so the still paintings breathe */
function Dust({ len }: { len: number }) {
  const f = useCurrentFrame();
  return <>{Array.from({ length: 22 }, (_, i) => {
    const r = 2 + random(`fr${i}`) * 4, sp = 0.5 + random(`fs${i}`);
    const x = random(`fx${i}`) * 720 + Math.sin(f / 22 + i) * 22, y = 300 + random(`fy${i}`) * 900 - f * sp;
    const o = (0.35 + 0.65 * Math.abs(Math.sin(f / 13 + i * 1.7))) * interpolate(f, [0, 10, len - 6, len], [0, 1, 1, 0], clamp);
    return <div key={i} style={{ position: "absolute", left: x, top: y, width: r, height: r, borderRadius: "50%", background: GOLD_SOFT, boxShadow: `0 0 ${r * 3}px ${GOLD}`, opacity: o * 0.8 }} />;
  })}</>;
}

/** a painting with the camera on a point of it: (cx, cy) in the painting's own pixels sits at (360, at) on screen */
function Camera({ src, w, h, cx, cy, zoom, at, filter }: { src: string; w: number; h: number; cx: number; cy: number; zoom: number; at: number; filter?: string }) {
  return <Img src={src} style={{ position: "absolute", left: 0, top: 0, width: w, height: h, maxWidth: "none", transformOrigin: "0 0", transform: `translate(${360 - cx * zoom}px, ${at - cy * zoom}px) scale(${zoom})`, filter }} />;
}

/** the words stand on night, under the picture */
const Floor = ({ from = 860, full = 1060 }: { from?: number; full?: number }) =>
  <div style={{ position: "absolute", inset: 0, background: `linear-gradient(transparent ${from}px, rgba(2,10,30,.97) ${full}px)` }} />;

function Line({ at, until = 9999, y, size, color = GOLD_SOFT, children, spacing = 1 }: { at: number; until?: number; y: number; size: number; color?: string; children: ReactNode; spacing?: number }) {
  const f = useCurrentFrame();
  const k = interpolate(f, [at, at + 10], [0, 1], { ...clamp, easing: Easing.out(Easing.cubic) });
  return <div style={{ position: "absolute", left: 36, right: 36, top: y, textAlign: "center", fontFamily: CINZEL, fontWeight: 700, fontSize: size, lineHeight: 1.25, letterSpacing: spacing, color, opacity: k * interpolate(f, [until, until + 6], [1, 0], clamp), transform: `translateY(${(1 - k) * 22}px)`, textShadow: "0 4px 18px rgba(0,0,0,.95)" }}>{children}</div>;
}

function Village() {
  const f = useCurrentFrame();
  // down from the moon to the lit huts (the painting is 887 × 1774: moon at 450,130 · huts at y 560)
  const zoom = interpolate(f, [0, 74], [1.75, 0.93], { ...clamp, easing: Easing.out(Easing.cubic) });
  return (
    <>
      <Camera src={VILLAGE} w={887} h={1774} cx={443} cy={0} zoom={zoom} at={0} />
      <Floor from={640} full={1000} />
      <Line at={6} y={850} size={44} spacing={6}>WELCOME TO</Line>
      <Line at={12} y={916} size={84} color={GOLD} spacing={3}>TUNGA<br />VILLAGE</Line>
    </>
  );
}

function People() {
  const f = useCurrentFrame();
  // the villagers' side of the cover, from Baba's turban down to the Stones they guard
  const t = interpolate(f, [0, 98], [0, 1], { ...clamp, easing: ease });
  return (
    <>
      <Camera src={COVER} w={1064} h={1478} cx={interpolate(t, [0, 1], [250, 330])} cy={interpolate(t, [0, 1], [440, 900])} zoom={interpolate(t, [0, 1], [1.5, 1.32])} at={500} />
      <Floor from={800} full={1010} />
      <Line at={6} y={1040} size={46}>Though our village<br />is small,</Line>
      <Line at={28} y={1170} size={46} color={GOLD}>we have 2 Stones more precious than our lives</Line>
    </>
  );
}

function Stone({ at, y, art, name, glow, color }: { at: number; y: number; art: string; name: string; glow: string; color: string }) {
  const f = useCurrentFrame();
  const { fps } = useVideoConfig();
  const k = spring({ frame: f - at, fps, config: { damping: 13, stiffness: 110 } });
  if (f < at) return null;
  const float = Math.sin((f - at) / 12) * 8;
  return (
    <>
      <div style={{ position: "absolute", left: 360 - 420, top: y - 420, width: 840, height: 840, borderRadius: "50%", background: `radial-gradient(circle, rgba(${glow},.6), rgba(${glow},.16) 38%, transparent 66%)`, transform: `scale(${k * (1 + Math.sin(f / 9) * 0.04)})` }} />
      <Img src={staticFile(`art/v2/${art}-art.webp`)} style={{ position: "absolute", left: 360 - 190, top: y - 183, width: 380, transform: `translateY(${(1 - k) * 160 + float}px) scale(${0.4 + k * 0.6}) rotate(${(1 - k) * -40 + Math.sin(f / 20) * 3}deg)`, filter: `drop-shadow(0 0 34px rgba(${glow},.9))` }} />
      <Sparks f={f} at={at + 5} x={360} y={y} n={26} color={color} glow={color} seed={art} />
      <Line at={at + 5} y={y + 206} size={62} color={color} spacing={4}>{name}</Line>
    </>
  );
}

const Stones = () => (
  <>
    <AbsoluteFill style={{ background: "linear-gradient(#0a1c48, #020a1e 70%)" }} />
    <Stone at={3} y={350} art="stone_tunga" name="TUNGA STONE" glow="255,170,40" color={GOLD} />
    <Line at={18} y={668} size={36} spacing={6}>AND</Line>
    <Stone at={22} y={960} art="stone_bhadra" name="BHADRA STONE" glow="50,120,255" color="#8fc0ff" />
  </>
);

function Thieves() {
  const f = useCurrentFrame();
  // (owner 2026-12-10 "slow down… bottom to top") ONE slow climb up the thieves' side of the cover, from Gunda's folded
  // arms to Lootera grinning on the wall; one line at a time
  const t = interpolate(f, [0, 104], [0, 1], { ...clamp, easing: Easing.bezier(0.35, 0.1, 0.45, 1) });
  const lit = interpolate(f, [2, 18], [0.12, 1.15], clamp);
  return (
    <>
      <Camera src={COVER} w={1064} h={1478} cx={interpolate(t, [0, 1], [868, 862])} cy={interpolate(t, [0, 1], [1080, 390])} zoom={1.86} at={520}
        filter={`brightness(${lit}) saturate(${0.5 + lit * 0.5})`} />
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 36%, rgba(190,20,20,.10), rgba(60,0,8,.62) 78%)", mixBlendMode: "multiply" }} />
      <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 36%, rgba(232,50,50,${0.22 + Math.sin(f / 10) * 0.05}), transparent 60%)`, mixBlendMode: "screen" }} />
      <Floor from={820} full={1000} />
      <Line at={6} until={56} y={1050} size={54} color="#ff7a6b">And we thieves<br />are ready to<br />steal them</Line>
      <Line at={63} y={1050} size={76} color={GOLD} spacing={3}>Let the<br />game begin</Line>
      <AbsoluteFill style={{ background: "#000", opacity: interpolate(f, [115, 124], [0, 1], clamp) }} />
    </>
  );
}

export const Welcome = () => {
  const s = (from: number, to: number, el: ReactNode) => {
    const len = Math.min(CUT.end, to + FADE) - from;
    return <Sequence from={from} durationInFrames={len}><Shot len={len}>{el}</Shot></Sequence>;
  };
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {s(CUT.village, CUT.people, <Village />)}
      {s(CUT.people, CUT.stones, <People />)}
      {s(CUT.stones, CUT.thieves, <Stones />)}
      {s(CUT.thieves, CUT.end, <Thieves />)}
    </AbsoluteFill>
  );
};
