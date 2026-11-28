import { AbsoluteFill, interpolate, Sequence, staticFile } from 'remotion';
import { Audio } from '@remotion/media';
import { SCENES, sceneLength, TOTAL, VOICE } from './timing';
import { S10SignOff, S1Unsure, S2Landfill, S3Meet, S4Photo, S5Tips, S6Book, S7Private, S8Done, S9Dashboard } from './scenes/Scenes';

const SCENE_COMPONENTS = [S1Unsure, S2Landfill, S3Meet, S4Photo, S5Tips, S6Book, S7Private, S8Done, S9Dashboard, S10SignOff];
const NAMES = ['1 Not sure', '2 Landfill', '3 Meet SnapPick', '4 One photo', '5 Quick tips', '6 Book a pickup', '7 Address private', '8 Done', '9 Dashboard', '10 Sign-off'];

/** The hero film: problem, solution, features. Hard cuts between scenes, each timed to its voice line (timing.ts). */
export function Hero() {
  return (
    <AbsoluteFill style={{ background: '#f5f7f2' }}>
      {SCENE_COMPONENTS.map((Scene, i) => (
        <Sequence key={i} name={NAMES[i]} from={SCENES[i]} durationInFrames={sceneLength(i)}>
          <Scene />
        </Sequence>
      ))}
      {/* Music: Flow Music "Fresh Horizon" (public/music). Quiet under the voice, up for the logo, faded out at the end. */}
      <Audio
        src={staticFile('music/fresh-horizon.mp3')}
        volume={(f) =>
          interpolate(f, [0, 20, VOICE[VOICE.length - 1].from + 40, VOICE[VOICE.length - 1].from + 80, TOTAL - 40, TOTAL - 1], [0, 0.14, 0.14, 0.3, 0.3, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          })
        }
      />
      {VOICE.map((v, i) => (
        <Sequence key={`vo${i}`} name={`Voice ${i + 1}`} from={v.from} durationInFrames={v.duration}>
          <Audio src={staticFile('voiceover/voice.mp3')} trimBefore={v.trimBefore} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
}
