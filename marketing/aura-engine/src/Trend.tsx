/* Trend reels in the style Joel referenced: the photographer on screen, a spoken-style question,
   then his real work landing around him. Cards appear on an eighth-note grid of the 80 BPM track
   (11 frames apart) and each covers well under a quarter of the frame, so nothing flashes. */
import { AbsoluteFill, Easing, Html5Audio, Img, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { C, F, Grain, SHADOW, img } from "./brand";

const STEP = 11; // one eighth note at 80 BPM, 30 fps
const ease = Easing.bezier(0.22, 1, 0.36, 1);

const pop = (f: number, at: number) => interpolate(f, [at, at + 7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });

const Card: React.FC<{ src: string; at: number; x: number; y: number; w: number; h: number; rot?: number; pos?: string }> = ({ src, at, x, y, w, h, rot = 0, pos = "50% 35%" }) => {
  const f = useCurrentFrame();
  const a = pop(f, at);
  if (f < at) return null;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, transform: `scale(${0.9 + 0.1 * a}) rotate(${rot}deg)`, opacity: a, boxShadow: SHADOW, overflow: "hidden", background: C.ink }}>
      <Img src={img(src)} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: pos }} />
    </div>
  );
};

/* the question, set like a spoken line: serif italic in quotes */
const Quote: React.FC<{ text: string; from: number; to: number; top: number; size?: number; dark?: boolean; pill?: boolean }> = ({ text, from, to, top, size = 84, dark, pill }) => {
  const f = useCurrentFrame();
  const a = interpolate(f, [from, from + 10, to - 8, to], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div style={{ position: "absolute", left: 70, right: 70, top, textAlign: "center", opacity: a, transform: `translateY(${(1 - a) * 18}px)`, fontFamily: F.serif, fontStyle: "italic", fontWeight: 500, fontSize: size, lineHeight: 1.12, color: dark ? C.ink : C.cream, textShadow: dark ? "none" : "0 2px 24px rgba(0,0,0,0.45)" }}>
      {pill ? <span style={{ background: C.cream, color: C.ink, padding: "10px 34px 16px", borderRadius: 999, boxShadow: SHADOW, textShadow: "none" }}>{text}</span> : text}
    </div>
  );
};

/* closing card: the offer, no prices, no counts, just the hook and where to go */
export type Offer = { title: string; em: string; line: string; cta: string; social?: string };
const EndCard: React.FC<{ o: Offer }> = ({ o }) => {
  const f = useCurrentFrame();
  const a = (d: number) => interpolate(f, [d, d + 14], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp", easing: ease });
  const fade = interpolate(f, [0, 14], [0, 1], { extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: C.cream, opacity: fade }}>
      <div style={{ position: "absolute", left: 80, right: 80, top: 600 }}>
        <Img src={img("aura-mark-dark.png")} style={{ height: 90, opacity: a(6) }} />
        <div style={{ marginTop: 50, opacity: a(12), transform: `translateY(${(1 - a(12)) * 24}px)`, fontFamily: F.display, fontWeight: 600, fontSize: 112, lineHeight: 1, letterSpacing: "-0.03em", color: C.ink }}>
          {o.title} <span style={{ fontFamily: F.serif, fontStyle: "italic", fontWeight: 500, color: C.orange, letterSpacing: "-0.01em" }}>{o.em}</span>
        </div>
        <div style={{ marginTop: 34, opacity: a(22), fontFamily: F.body, fontWeight: 500, fontSize: 44, lineHeight: 1.35, color: C.ink }}>{o.line}</div>
        <div style={{ marginTop: 56, opacity: a(32), fontFamily: F.body, fontWeight: 700, fontSize: 44, color: C.ink }}>{o.cta}</div>
        <div style={{ marginTop: 14, opacity: a(38), fontFamily: F.body, fontWeight: 500, fontSize: 32, color: C.muted }}>{o.social ?? "@aura.filmsca · itsaurafilms.com"}</div>
      </div>
    </AbsoluteFill>
  );
};

const Albin: React.FC<{ until?: number; dim?: number }> = ({ dim = 0 }) => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Img src={img("albin-portrait.jpg")} style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "50% 40%", transform: `scale(${interpolate(f, [0, 300], [1.03, 1.1])})` }} />
      <AbsoluteFill style={{ background: "rgba(27,18,11,1)", opacity: dim }} />
    </AbsoluteFill>
  );
};

const Music: React.FC<{ total: number }> = ({ total }) => (
  <Html5Audio src={staticFile("audio/felt.wav")} volume={(fr) => interpolate(fr, [total - 40, total - 2], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" })} />
);

/* ── 1. "Can I see some of your work?" (Albin, then a grid fills in around him) ── */
const GRID = ["w-img_9115.jpg", "w-_dsc2521.jpg", "w-wed-7.jpg", "w-por-snow-1.jpg", "w-baby-18.jpg", "w-_dsc1655.jpg", "w-por-9.jpg", "w-wed-6.jpg"];
const CELLS = [[60, 380], [400, 300], [740, 380], [60, 860], [740, 860], [60, 1340], [400, 1420], [740, 1340]];
export const SEE_FRAMES = 60 + GRID.length * STEP + 60 + 120;
export const SeeWork: React.FC<{ o: Offer }> = ({ o }) => {
  const start = 60, gridEnd = start + GRID.length * STEP + 60;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Music total={SEE_FRAMES} />
      <Albin />
      <Quote text="“Can I see some of your work?”" from={4} to={start + 4} top={150} dark />
      {GRID.map((s, i) => <Card key={s} src={s} at={start + i * STEP} x={CELLS[i][0]} y={CELLS[i][1]} w={280} h={400} />)}
      <Quote text="Yes." from={start + GRID.length * STEP - 6} to={gridEnd} top={150} dark />
      <Sequence from={gridEnd}><EndCard o={o} /></Sequence>
      <Grain />
    </AbsoluteFill>
  );
};

/* ── 2. "a glimpse of our work" (words build, then the work stacks up) ── */
const WORDS = ["a", "glimpse", "of", "our", "work"];
const STACK = ["w-_dsc8307.jpg", "w-wed-8.jpg", "w-por-13.jpg", "w-_dsc1460.jpg", "w-por-snow-2.jpg", "w-_dsc2163.jpg", "w-_dsc8034.jpg", "w-por-5.jpg", "w-wed-7.jpg", "w-img_3431.jpg"];
const SPOTS = [[140, 300, -4], [460, 520, 3], [120, 860, 2], [480, 1060, -3], [260, 420, 1], [520, 240, -2], [100, 1220, -2], [430, 760, 4], [250, 1000, -1], [290, 560, 0]];
export const glimpseFrames = (n: number) => 75 + n * STEP + 50 + 120;
export const GLIMPSE_FRAMES = glimpseFrames(STACK.length);
export const Glimpse: React.FC<{ o: Offer; words?: string[]; stack?: string[] }> = ({ o, words = WORDS, stack = STACK }) => {
  const f = useCurrentFrame();
  const start = 75, end = start + stack.length * STEP + 50;
  const titleOut = interpolate(f, [start - 6, start + 4], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Music total={glimpseFrames(stack.length)} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 760, textAlign: "center", opacity: titleOut }}>
        {words.map((w, i) => {
          const a = pop(f, 6 + i * STEP);
          const last = i === words.length - 1;
          return (
            <div key={w} style={{ opacity: a, transform: `translateY(${(1 - a) * 20}px)`, lineHeight: 0.92, fontFamily: last ? F.serif : F.display, fontStyle: last ? "italic" : "normal", fontWeight: last ? 500 : 600, fontSize: last ? 150 : 120, letterSpacing: last ? "-0.01em" : "-0.03em", color: last ? C.orange : C.cream }}>{w}</div>
          );
        })}
      </div>
      {stack.map((s, i) => <Card key={s + i} src={s} at={start + i * STEP} x={SPOTS[i][0]} y={SPOTS[i][1]} w={500} h={660} rot={SPOTS[i][2]} />)}
      <Sequence from={end}><EndCard o={o} /></Sequence>
      <Grain />
    </AbsoluteFill>
  );
};

/* ── 3. "So you're a photographer?" (Albin, then three signature frames land over him) ── */
const SIG = [
  ["w-_dsc8231.jpg", 70, 330, 400, 530, -3], ["w-_dsc2521.jpg", 610, 300, 400, 530, 2], ["w-wed-7.jpg", 330, 560, 420, 560, -1],
  ["w-baby-18.jpg", 60, 900, 400, 530, 2], ["w-por-9.jpg", 620, 860, 400, 530, -2], ["w-_dsc1655.jpg", 330, 1080, 420, 560, 1],
  ["w-por-snow-2.jpg", 80, 1360, 380, 500, -2], ["w-wed-6.jpg", 620, 1380, 400, 500, 3], ["w-img_9115.jpg", 340, 1300, 400, 540, 0],
] as const;
export const PHOTOG_FRAMES = 66 + SIG.length * 11 + 60 + 120;
export const SoPhotographer: React.FC<{ o: Offer }> = ({ o }) => {
  const start = 66, end = start + SIG.length * 11 + 60;
  return (
    <AbsoluteFill style={{ background: C.ink }}>
      <Music total={PHOTOG_FRAMES} />
      <Albin />
      <Quote text="“So you’re a photographer?”" from={4} to={start + 2} top={150} dark />
      {SIG.map(([s, x, y, w, h, r], i) => <Card key={s} src={s} at={start + i * 11} x={x} y={y} w={w} h={h} rot={r} />)}
      <Sequence from={end}><EndCard o={o} /></Sequence>
      <Grain />
    </AbsoluteFill>
  );
};

/* the two offers: no prices, no minutes, no photo counts; the website and a conversation do that */
export const HOLIDAY_OFFER: Offer = { title: "Holiday", em: "Minis.", line: "Photos back before Christmas. Ask us what you have in mind.", cta: "Details at itsaurafilms.com →" };
export const CHRISTMAS_OFFER: Offer = { title: "Christmas", em: "Minis.", line: "Photos back before Christmas. Ask us what you have in mind.", cta: "Details at itsaurafilms.com →" };
export const SNOW_OFFER: Offer = { title: "Snow", em: "Minis.", line: "Kingston, this January. Tell us what you have in mind.", cta: "Details at itsaurafilms.com →" };
export const SERVICES_OFFER: Offer = { title: "Aura", em: "Films.", line: "Weddings, engagements, portraits and families. Based in Kingston. Ask us where you are.", cta: "See the work at itsaurafilms.com →" };

/* brand CTA for the three website/social reels: no minis, no prices */
export const BRAND_OFFER: Offer = { title: "Aura", em: "Films.", line: "Weddings, engagements, portraits and families. Based in Kingston.", cta: "See more at itsaurafilms.com →", social: "Instagram @aura.filmsca · Facebook: Aura Films" };
/* snow reel: only the snow frames we actually have */
export const SNOW_WORDS = ["snow", "minis", "this", "January"];
export const SNOW_STACK = ["c-snow-1.jpg", "c-snow-trio-a.jpg", "c-snow-2.jpg", "c-snow-trio-b.jpg", "c-snow-trio-c.jpg"];
export const SNOW_DETAILS: Offer = { title: "Snow", em: "Minis.", line: "Kingston, this January. Dates and details on our site.", cta: "See the details at itsaurafilms.com →", social: "Instagram @aura.filmsca · Facebook: Aura Films" };
