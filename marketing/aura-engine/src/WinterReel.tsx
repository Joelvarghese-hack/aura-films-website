/* Snow Minis · Reel 1080x1920 · 12 s
   Real winter photographs only. Music: "One Good Day" by HoliznaCC0 (CC0), 80 BPM,
   one scene per bar, one-beat crossfades, music fades over the last 1.5 s. */
import { CalmReel, Shot, calmFrames } from "./calm";

const SHOTS: Shot[] = [
  { src: "c-snow-1.jpg", pos: "50% 30%", kicker: "Kingston · January", line: "Snow Minis.", accent: "Twenty easy minutes in real snow." },
  { src: "c-snow-2.jpg", pos: "45% 35%", kicker: "Up to four people", line: "Twelve photographs to keep." },
  { src: "c-snow-trio-a.jpg", stack: ["c-snow-trio-a.jpg", "c-snow-trio-b.jpg", "c-snow-trio-c.jpg"], line: "You pick the time." },
];

export const WINTER_FRAMES = calmFrames(SHOTS);

export const WinterReel: React.FC = () => <CalmReel shots={SHOTS} audio="audio/felt.wav" endTitle="Snow Minis in Kingston." endCta="Book your time →" fadeOut />;
