/**
 * Hero film timing, 30 fps. The voice-over is one take (public/voiceover/full.mp3 as recorded; voice.mp3 is the same take with every line levelled and normalised to -16 LUFS, ElevenLabs voice "Alice - British
 * Female"). Each spoken line is cut out of it and placed with a short gap, so the film stays quick. Line times were
 * measured with ffmpeg silencedetect on 2026-11-27; re-measure them if the take changes.
 */
export const FPS = 30;
const LEAD = 0.6; // silence before the first line, s
const GAP = 0.55; // silence between lines, s
const TAIL = 3.4; // logo hold after the last line, s

/** [start, end] of each spoken line inside full.mp3, in seconds. */
export const LINES: [number, number][] = [
  [0.0, 4.88], // Not sure which bin? In Perak, more than half of us just throw it in the general waste.
  [5.97, 7.89], // And most of it ends up in landfill.
  [9.33, 12.31], // Meet SnapPick. You snap it, your neighbours pick it.
  [13.41, 17.72], // One photo tells you what it is, and whether it can be recycled. Even offline.
  [18.74, 19.92], // Quick tips get it ready.
  [20.68, 22.89], // Then book a pickup from collectors nearby.
  [23.66, 26.0], // Your address stays private until they're on their way.
  [26.69, 29.59], // Collected. Confirmed. Rated. Done.
  [30.21, 33.24], // And everyone can watch Perak's progress on a public dashboard.
  [33.83, 37.25], // SnapPick. Keep Perak clean, one snap at a time.
];

/** Where each line plays in the film, in frames: [from, durationInFrames, trimBefore]. */
export const VOICE = (() => {
  let t = LEAD;
  return LINES.map(([a, b]) => {
    const from = Math.round(t * FPS);
    const trimBefore = Math.max(0, Math.round(a * FPS) - 2);
    const duration = Math.round((b - a) * FPS) + 6;
    t += b - a + GAP;
    return { from, duration, trimBefore };
  });
})();

/** Scene start frames: a few frames before each line, the first at 0. */
export const SCENES = VOICE.map((v, i) => (i === 0 ? 0 : v.from - 6));
export const TOTAL = VOICE[VOICE.length - 1].from + VOICE[VOICE.length - 1].duration + Math.round(TAIL * FPS);

export const sceneLength = (i: number) => (i + 1 < SCENES.length ? SCENES[i + 1] : TOTAL) - SCENES[i];
