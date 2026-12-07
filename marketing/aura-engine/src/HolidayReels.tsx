/* Holiday Minis and Christmas Minis · Reels 1080x1920 · 12 s each
   Real portfolio photographs only. Music: "One Good Day" by HoliznaCC0 (CC0), 80 BPM. */
import { CalmReel, Shot, calmFrames } from "./calm";

const HOLIDAY: Shot[] = [
  { src: "c-hol-_DSC2521.jpg", pos: "50% 30%", kicker: "Kingston · December", line: "Holiday Minis.", accent: "Twenty minutes together." },
  { src: "c-hol-_DSC2313.jpg", pos: "50% 35%", kicker: "Up to four people", line: "Twelve photographs." },
  { src: "c-hol-por-12.jpg", pos: "50% 45%", line: "Back before Christmas." },
];
const CHRISTMAS: Shot[] = [
  { src: "c-hol-_DSC7883.jpg", pos: "55% 30%", kicker: "Kingston · December", line: "Christmas Minis.", accent: "Twenty minutes together." },
  { src: "c-hol-_DSC7798.jpg", pos: "60% 35%", kicker: "Up to four people", line: "Twelve photographs." },
  { src: "c-hol-baby-18.jpg", pos: "50% 40%", line: "In your inbox before the 25th." },
];

export const HOLIDAY_FRAMES = calmFrames(HOLIDAY);
export const CHRISTMAS_FRAMES = calmFrames(CHRISTMAS);

export const HolidayReel: React.FC = () => <CalmReel shots={HOLIDAY} audio="audio/felt.wav" endTitle="Holiday Minis in Kingston." endCta="Book your spot →" fadeOut />;
export const ChristmasReel: React.FC = () => <CalmReel shots={CHRISTMAS} audio="audio/felt.wav" endTitle="Christmas Minis in Kingston." endCta="Book your spot →" fadeOut />;
