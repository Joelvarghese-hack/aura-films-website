import { Composition, Still } from "remotion";
import { FALL_FRAMES, FallMinisReel } from "./FallMinisReel";
import { FELT_FRAMES, FeltReel } from "./FeltReel";
import { WINTER_FRAMES, WinterReel } from "./WinterReel";
import { CHRISTMAS_OFFER, GLIMPSE_FRAMES, Glimpse, HOLIDAY_OFFER, PHOTOG_FRAMES, SEE_FRAMES, SERVICES_OFFER, SNOW_OFFER, SeeWork, SoPhotographer, BRAND_OFFER, SNOW_WORDS, SNOW_STACK, SNOW_DETAILS, glimpseFrames } from "./Trend";
import { CHRISTMAS_FRAMES, ChristmasReel, HOLIDAY_FRAMES, HolidayReel } from "./HolidayReels";
import { PosterEscape, PosterFallCard, PosterFallHero, PosterFelt, PosterParty } from "./Posters";

const S = { width: 1080, height: 1920 };

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="FallMinisReel" component={FallMinisReel} durationInFrames={FALL_FRAMES} fps={30} {...S} />
    <Composition id="FeltReel" component={FeltReel} durationInFrames={FELT_FRAMES} fps={30} {...S} />
    <Composition id="HolidayReel" component={HolidayReel} durationInFrames={HOLIDAY_FRAMES} fps={30} {...S} />
    <Composition id="ChristmasReel" component={ChristmasReel} durationInFrames={CHRISTMAS_FRAMES} fps={30} {...S} />
    <Composition id="SeeWorkChristmas" component={() => <SeeWork o={CHRISTMAS_OFFER} />} durationInFrames={SEE_FRAMES} fps={30} {...S} />
    <Composition id="PhotographerHoliday" component={() => <SoPhotographer o={HOLIDAY_OFFER} />} durationInFrames={PHOTOG_FRAMES} fps={30} {...S} />
    <Composition id="GlimpseSnow" component={() => <Glimpse o={SNOW_OFFER} />} durationInFrames={GLIMPSE_FRAMES} fps={30} {...S} />
    <Composition id="SeeWorkServices" component={() => <SeeWork o={SERVICES_OFFER} />} durationInFrames={SEE_FRAMES} fps={30} {...S} />
    <Composition id="BrandSeeWork" component={() => <SeeWork o={BRAND_OFFER} />} durationInFrames={SEE_FRAMES} fps={30} {...S} />
    <Composition id="BrandPhotographer" component={() => <SoPhotographer o={BRAND_OFFER} />} durationInFrames={PHOTOG_FRAMES} fps={30} {...S} />
    <Composition id="BrandGlimpse" component={() => <Glimpse o={BRAND_OFFER} />} durationInFrames={GLIMPSE_FRAMES} fps={30} {...S} />
    <Composition id="SnowGlimpse" component={() => <Glimpse o={SNOW_DETAILS} words={SNOW_WORDS} stack={SNOW_STACK} />} durationInFrames={glimpseFrames(SNOW_STACK.length)} fps={30} {...S} />
    <Composition id="WinterReel" component={WinterReel} durationInFrames={WINTER_FRAMES} fps={30} {...S} />
    <Still id="P1-FallHero" component={PosterFallHero} {...S} />
    <Still id="P2-FallCard" component={PosterFallCard} {...S} />
    <Still id="P3-Party" component={PosterParty} {...S} />
    <Still id="P4-Escape" component={PosterEscape} {...S} />
    <Still id="P5-Felt" component={PosterFelt} {...S} />
  </>
);
