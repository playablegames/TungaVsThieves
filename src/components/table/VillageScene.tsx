// THE NIGHT VILLAGE (owner 2026-11-19, every piece approved on a sketch): night navy sky with a moon, far huts and
// coconut palms, the courtyard circle in dusk plum (owner picked it) with Warli dancers in rice-paste white and diyas round it, and the
// lanterns hanging over YOUR area. Owner removed: flags, rangolis, banana plants, temple, tulsi pot, cart wheel,
// bullock, the hut behind the top player. The Stones are NEVER drawn (they pass secretly). Pure SVG, no images.
import { CY, H, HAND_TOP, R, W } from "./layout";

const CHALK = "#f3e6cc";
const GOLD = "#f7bb1f";

function Dancer({ i, n }: { i: number; n: number }) {
  return (
    <g transform={`rotate(${(i * 360) / n} ${W / 2} ${CY}) translate(${W / 2} ${CY - (R - 19)})`} fill={CHALK} fillOpacity={0.85} stroke={CHALK} strokeOpacity={0.85} strokeWidth={1} strokeLinecap="round">
      <circle cx={0} cy={-7} r={2.2} stroke="none" />
      <path d="M-3 -4 L3 -4 L0 0Z M0 0 L2.8 4.4 L-2.8 4.4Z" stroke="none" />
      <path d="M-2.6 -3.6 L-7.4 -1.2 M2.6 -3.6 L7.4 -1.2 M-1.4 4.4 L-3 8 M1.4 4.4 L3 8" fill="none" />
    </g>
  );
}

/** the lit windows, doors and diyas of the houses in courtyard.webp (884×1768 → table units ÷2): x, y, glow radius,
 *  and a cycle length + start so each one goes dark and comes back at its own time */
const HOUSE_LIGHTS: [number, number, number, number, number][] = [
  [209, 48, 16, 13, 2], [279, 62, 22, 17, 9], [303, 57, 15, 11, 5], [304, 91, 14, 19, 12],
  [21, 178, 22, 15, 7], [27, 200, 13, 21, 3], [426, 212, 22, 12, 10], [416, 229, 13, 16, 1],
  [6, 492, 20, 18, 6], [12, 512, 12, 14, 11], [436, 528, 20, 20, 4], [430, 552, 12, 13, 8],
];

export function VillageScene() {
  const diyas = Array.from({ length: 8 }, (_, i) => {
    const a = Math.PI / 2 + Math.PI / 8 + (i * Math.PI) / 4;
    return { x: W / 2 + (R + 22) * Math.cos(a), y: CY + (R + 22) * Math.sin(a) };
  });
  return (
    <svg className="pointer-events-none absolute inset-0" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
      <defs>
        <filter id="tt-glow" x="-1" y="-1" width="3" height="3"><feGaussianBlur stdDeviation="1.8" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        <radialGradient id="tt-halo"><stop offset=".5" stopColor="#fff6d8" /><stop offset="1" stopColor="#fff6d8" stopOpacity="0" /></radialGradient>
        <radialGradient id="tt-dusk"><stop offset="0" stopColor="#2a2236" /><stop offset=".7" stopColor="#1b1628" /><stop offset="1" stopColor="#110e1c" /></radialGradient>
        <linearGradient id="tt-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0a2258" /><stop offset=".13" stopColor="#0d2a66" /><stop offset=".19" stopColor="#0a2152" />
          <stop offset=".2" stopColor="#15193a" /><stop offset=".5" stopColor="#191a37" /><stop offset="1" stopColor="#15142c" />
        </linearGradient>
        <radialGradient id="tt-lamp"><stop offset="0" stopColor="#ffd27a" stopOpacity=".95" /><stop offset=".35" stopColor="#ff9a32" stopOpacity=".45" /><stop offset="1" stopColor="#ff7a1e" stopOpacity="0" /></radialGradient>
        <radialGradient id="tt-shade"><stop offset="0" stopColor="#02040a" stopOpacity=".9" /><stop offset="1" stopColor="#02040a" stopOpacity="0" /></radialGradient>
        <radialGradient id="tt-vignette" cx=".5" cy=".4" r=".75"><stop offset=".45" stopColor="#000" stopOpacity="0" /><stop offset=".85" stopColor="#000" stopOpacity=".55" /><stop offset="1" stopColor="#000" stopOpacity=".8" /></radialGradient>
        <radialGradient id="tt-fire" cx=".5" cy={CY / H} r=".5" gradientTransform={`translate(.5 ${CY / H}) scale(1.4 .6) translate(-.5 ${-CY / H})`}>
          <stop offset="0" stopColor="#ff9628" stopOpacity=".24" /><stop offset=".55" stopColor="#ff781e" stopOpacity=".07" /><stop offset="1" stopColor="#ff781e" stopOpacity="0" />
        </radialGradient>
      </defs>
      {/* (owner 2026-12-06: "I hate that profiles are floating in air") the courtyard seen from ABOVE: mud ground, hut
          roofs and palms only round the edges, no sky — the players sit on the ground (Seats draws a mat under each) */}
      <image href="/art/courtyard.webp" width={W} height={H} preserveAspectRatio="xMidYMid slice" />
      {/* (owner 2026-12-07 "make the game cinematic") night falls: the whole courtyard darker, the edges near black,
          and the houses' lights switching on and off by themselves */}
      <rect width={W} height={H} fill="#03060f" opacity={0.5} />
      {HOUSE_LIGHTS.map(([x, y, r, dur, delay], i) => (
        <g key={i}>
          <circle className="tt-lamp-off" style={{ animationDuration: `${dur}s`, animationDelay: `-${delay}s` }} cx={x} cy={y} r={r * 0.9} fill="url(#tt-shade)" />
          <circle className="tt-lamp" style={{ animationDuration: `${dur}s`, animationDelay: `-${delay}s` }} cx={x} cy={y} r={r} fill="url(#tt-lamp)" />
        </g>
      ))}
      <rect width={W} height={H} fill="url(#tt-vignette)" />

      <circle cx={W / 2} cy={CY} r={R} fill="url(#tt-dusk)" stroke={GOLD} strokeOpacity={0.7} strokeWidth={2} />
      <circle cx={W / 2} cy={CY} r={R - 6} fill="none" stroke={CHALK} strokeOpacity={0.35} />
      <circle cx={W / 2} cy={CY} r={R - 32} fill="none" stroke={CHALK} strokeOpacity={0.35} />
      {Array.from({ length: 30 }, (_, i) => <Dancer key={i} i={i} n={30} />)}
      {diyas.map(({ x, y }, i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <ellipse cx={0} cy={3} rx={14} ry={6} fill="rgba(255,150,40,.22)" />
          <path d="M-5 1 Q0 6 5 1Z" fill="#b5602a" />
          <path className="tt-flame" style={{ animationDelay: `-${(i * 0.37).toFixed(2)}s` }} d="M0 -7 Q2.6 -2 0 1 Q-2.6 -2 0 -7Z" fill="#ffcf4a" filter="url(#tt-glow)" />
        </g>
      ))}
    </svg>
  );
}

/** the marigold garland along the top of your area, and the four lanterns hanging over it (owner: lanterns go here) */
export function MatEdge() {
  const flowers = [];
  for (let x = 4; x < W; x += 11) {
    const y = 14 - 6 * Math.sin((x / W) * Math.PI * 2 + Math.PI / 2);
    flowers.push(<g key={x}><circle cx={x} cy={y} r={4} fill={(x / 11 | 0) % 3 === 1 ? "#d9a520" : "#d06a14"} /><circle cx={x} cy={y} r={1.6} fill="#8a3a00" opacity={0.6} /></g>);
  }
  const lanterns: [number, number, string][] = [[20, 26, "#ff8a2a"], [58, 14, "#e8434b"], [384, 14, "#ffcf4a"], [422, 26, "#ff8a2a"]];
  return (
    <svg className="pointer-events-none absolute left-0 z-[2]" style={{ top: HAND_TOP - 9 }} width={W} height={80} aria-hidden>
      <g opacity={0.75}><path d={`M0 8 Q110 22 221 10 Q332 22 442 8`} stroke="#2f6a2a" strokeWidth={2} fill="none" />{flowers}</g>
      {lanterns.map(([x, len, c], i) => (
        <g key={x} className="tt-sway" style={{ animationDelay: `-${i}s` }}>
          <line x1={x} y1={10} x2={x} y2={10 + len} stroke="#3a2412" />
          <rect x={x - 3} y={9 + len} width={6} height={3} fill="#3a2010" />
          <ellipse cx={x} cy={21 + len} rx={7} ry={9} fill={c} filter="url(#tt-glow)" />
          <rect x={x - 3} y={29 + len} width={6} height={2} fill="#3a2010" />
        </g>
      ))}
    </svg>
  );
}
