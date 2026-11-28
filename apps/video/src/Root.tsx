import { AbsoluteFill, Composition, Still } from 'remotion';
import { Hero } from './Hero';
import { FPS, TOTAL } from './timing';
import { HomeScreen } from './screens/Screens';
import { SCREEN_H, SCREEN_W } from './components/Phone';
import { FONT, C } from './theme';

/** The app's home screen at 2x, for the website hero (the website draws the phone frame). */
function PhoneHome() {
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      <div style={{ width: SCREEN_W, height: SCREEN_H, scale: '2', transformOrigin: '0 0', fontFamily: FONT, color: C.ink }}>
        <HomeScreen dashboard />
      </div>
    </AbsoluteFill>
  );
}

export function Root() {
  return (
    <>
      <Composition id="hero" component={Hero} durationInFrames={TOTAL} fps={FPS} width={1920} height={1080} />
      <Still id="phone-home" component={PhoneHome} width={SCREEN_W * 2} height={SCREEN_H * 2} />
    </>
  );
}
