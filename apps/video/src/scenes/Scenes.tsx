import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { BarChart3, Check, Lock, MapPin, Users, WifiOff } from 'lucide-react';
import { C, FONT, ip } from '../theme';
import { Clean, Night } from '../components/Backgrounds';
import { TypeOn } from '../components/TypeOn';
import { Phone } from '../components/Phone';
import { Item, LogoMark, glass, Chip } from '../components/Bits';
import { CameraScreen, CollectScreen, ConfirmScreen, ResultScreen, ScheduleScreen } from '../screens/Screens';

/*
 * Script v3: problem (1-2), solution (3), sorting (4-5), collection (6-8), community (9), sign-off (10).
 * One statement per shot, big type, no icon-and-caption rows, no tap indicator. Voice lines start 6 frames into
 * each scene (15 in scene 1); see timing.ts.
 */

const fade = (f: number, a: number, b: number) => ip(f, [a, b], [0, 1]);

/** The SnapPick mark assembling from rings (opens and closes the film). */
function LogoAssemble({ size = 200 }: { size?: number }) {
  const f = useCurrentFrame();
  const r = (i: number) => (size / 2) * (0.92 - i * 0.22);
  return (
    <div style={{ position: 'relative', width: size, height: size }}>
      <svg width={size} height={size} style={{ position: 'absolute', inset: 0, opacity: ip(f, [26, 34], [1, 0]) }}>
        {[0, 1, 2].map((i) => (
          <circle
            key={i}
            cx={size / 2}
            cy={size / 2}
            r={r(i)}
            fill="none"
            stroke={C.primary}
            strokeOpacity={1 - i * 0.25}
            strokeWidth={size * 0.05}
            strokeLinecap="round"
            strokeDasharray={`${ip(f, [0, 26], [size * 0.1, 2 * Math.PI * r(i)])} 9999`}
            style={{ rotate: `${ip(f, [0, 30], [-200 + i * 90, 0])}deg`, transformOrigin: `${size / 2}px ${size / 2}px` }}
          />
        ))}
      </svg>
      <div style={{ position: 'absolute', inset: 0, opacity: fade(f, 24, 32), scale: String(ip(f, [24, 36], [0.7, 1])) }}>
        <LogoMark size={size} />
      </div>
    </div>
  );
}

function Wordmark({ f, at, size = 96 }: { f: number; at: number; size?: number }) {
  return (
    <div style={{ fontFamily: FONT, fontSize: size, fontWeight: 900, color: C.ink, letterSpacing: -2, opacity: fade(f, at, at + 10), translate: `0 ${ip(f, [at, at + 12], [24, 0])}px` }}>
      Snap<span style={{ color: C.primary }}>Pick</span>
    </div>
  );
}

/** A big number that counts up. */
function Stat({ f, at, value, decimals = 0, color }: { f: number; at: number; value: number; decimals?: number; color: string }) {
  const v = ip(f, [at, at + 36], [0, value]);
  return (
    <div style={{ fontFamily: FONT, fontSize: 300, fontWeight: 900, color, letterSpacing: -10, lineHeight: 1, opacity: fade(f, at, at + 4), scale: String(ip(f, [at, at + 36], [0.85, 1])) }}>
      {v.toFixed(decimals)}%
    </div>
  );
}

/* 1. Problem: unsure, so it goes in the general bin --------------------------------------------------------- */
export function S1Unsure() {
  const f = useCurrentFrame();
  const STAT = 66;
  const tiles = ['bottle', 'chips', 'box', 'jar', 'can', 'cup', 'bag', 'apple'];
  return (
    <AbsoluteFill>
      <Clean />
      {f < STAT ? (
        <>
          <AbsoluteFill style={{ translate: `${-f * 2.4}px 0`, opacity: 0.45 * fade(f, 0, 14) }}>
            {[0, 1].map((row) =>
              tiles.map((n, i) => (
                <div key={`${row}-${i}`} style={{ ...glass, position: 'absolute', left: 60 + i * 300 + row * 150, top: row === 0 ? 90 : 730, width: 240, height: 240, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Item name={n} h={160} />
                </div>
              )),
            )}
          </AbsoluteFill>
          <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
            <TypeOn segments={[{ t: 'Not sure ' }, { t: 'which bin?', color: C.primary, weight: 800 }]} start={20} size={120} weight={600} align="center" />
          </AbsoluteFill>
        </>
      ) : (
        <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', scale: String(1 + (f - STAT) * 0.0008) }}>
          <Stat f={f} at={STAT} value={54} color={C.primary} />
          <TypeOn segments="just go in the general waste." start={STAT + 14} size={72} weight={600} align="center" style={{ marginTop: 10 }} />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
}

/* 2. Problem: landfill (dark) -------------------------------------------------------------------------------- */
export function S2Landfill() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Night />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', scale: String(1 + f * 0.0012) }}>
        <Stat f={f} at={2} value={82.5} decimals={1} color="#ffffff" />
        <TypeOn segments={[{ t: 'ends up in ' }, { t: 'landfill.', color: C.amber, weight: 800 }]} start={10} perFrame={1.8} size={72} weight={600} color="#fff" align="center" style={{ marginTop: 10 }} />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/* 3. Solution: meet SnapPick, then the website's hero line -------------------------------------------------- */
export function S3Meet() {
  const f = useCurrentFrame();
  const up = ip(f, [36, 50], [0, 1]);
  return (
    <AbsoluteFill>
      <Clean />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', translate: `0 ${-200 * up}px`, scale: String(1 - 0.3 * up) }}>
        <LogoAssemble size={220} />
        <div style={{ marginTop: 30 }}>
          <Wordmark f={f} at={12} />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', top: 230 }}>
        <TypeOn
          segments={[{ t: 'You ' }, { t: 'Snap', color: C.primary }, { t: ' It, Your Neighbours ' }, { t: 'Pick', color: C.primary }, { t: ' It' }]}
          start={40}
          perFrame={1.4}
          size={92}
          weight={800}
          align="center"
        />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/* 4. One photo, recyclable or not, even offline ------------------------------------------------------------- */
export function S4Photo() {
  const f = useCurrentFrame();
  const slide = ip(f, [30, 44], [0, 1]);
  const W = 430;
  return (
    <AbsoluteFill>
      <Clean />
      <div style={{ position: 'absolute', left: 960 - W / 2 + 380 * slide, top: ip(f, [0, 14], [1100, 70]), scale: String(1.02 + f * 0.0004) }}>
        <Phone width={W}>{f < 60 ? <CameraScreen f={f} shot={16} /> : <ResultScreen f={f - 60} rows={[{ label: 'Plastic', status: 'Recyclable' }]} />}</Phone>
        <div style={{ position: 'absolute', left: -40, top: 70, opacity: fade(f, 110, 116), scale: String(ip(f, [110, 120], [0.6, 1])) }}>
          <Chip bg={C.ink} color="#fff" style={{ fontSize: 24, padding: '12px 20px' }}>
            <WifiOff size={24} /> Offline
          </Chip>
        </div>
      </div>
      <div style={{ position: 'absolute', left: 220, top: 360, opacity: slide }}>
        <TypeOn segments="One photo." start={32} size={110} weight={800} />
        <TypeOn segments={[{ t: 'Recyclable ' }, { t: 'or not.', color: C.primary, weight: 800 }]} start={62} size={80} weight={600} />
        <TypeOn segments="Even offline." start={110} size={80} weight={600} color={C.muted} />
      </div>
    </AbsoluteFill>
  );
}

/* 5. Quick tips ---------------------------------------------------------------------------------------------- */
export function S5Tips() {
  const f = useCurrentFrame();
  const steps = [
    ['Empty it', 'bottle'],
    ['Squash it', 'cup'],
    ['Bag it', 'bag'],
  ];
  return (
    <AbsoluteFill>
      <Clean />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 40, scale: String(1 + f * 0.001) }}>
        {steps.map(([t, item], i) => {
          const on = f >= 14 + i * 9;
          return (
            <div
              key={t}
              style={{
                ...glass,
                width: 400,
                height: 460,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 26,
                opacity: fade(f, i * 3, i * 3 + 8),
                translate: `0 ${ip(f, [i * 3, i * 3 + 12], [80, 0])}px`,
                boxShadow: on ? '0 40px 90px rgba(25,128,109,0.22)' : glass.boxShadow,
              }}
            >
              <Item name={item} h={190} />
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ width: 54, height: 54, borderRadius: 27, border: `3px solid ${C.primary}`, background: on ? C.primary : '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', scale: String(on ? ip(f, [14 + i * 9, 20 + i * 9], [1.3, 1]) : 1) }}>
                  {on && <Check size={30} color="#fff" />}
                </div>
                <div style={{ fontSize: 46, fontWeight: 800 }}>{t}</div>
              </div>
            </div>
          );
        })}
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

/* 6. Book a pickup ------------------------------------------------------------------------------------------- */
export function S6Book() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Clean />
      <div style={{ position: 'absolute', left: 1130, top: 40, scale: String(1 + f * 0.0005) }}>
        <Phone width={470}>
          <ScheduleScreen day={f >= 26 ? 1 : 0} time={f >= 44 ? 1 : 0} locked={0} />
        </Phone>
      </div>
      <div style={{ position: 'absolute', left: 220, top: 390 }}>
        <TypeOn segments="Book a pickup." start={6} size={110} weight={800} />
        <TypeOn segments={[{ t: 'Collectors ' }, { t: 'nearby.', color: C.primary, weight: 800 }]} start={30} size={80} weight={600} />
      </div>
    </AbsoluteFill>
  );
}

/* 7. Privacy (dark) ------------------------------------------------------------------------------------------ */
export function S7Private() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Night />
      <div style={{ position: 'absolute', left: 1330, top: 60, opacity: 0.9, rotate: '4deg', scale: String(1 + f * 0.0006) }}>
        <Phone width={430} dark>
          <CollectScreen f={40 + f} cardAt={0} />
        </Phone>
      </div>
      <div style={{ position: 'absolute', left: 180, top: 300 }}>
        <div style={{ width: 130, height: 130, borderRadius: 65, background: C.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', scale: String(ip(f, [0, 12], [0.4, 1])), opacity: fade(f, 0, 6), marginBottom: 40 }}>
          <Lock size={62} color="#fff" />
        </div>
        <TypeOn segments={[{ t: 'Your address ' }, { t: 'stays private', color: '#5be0c4', weight: 800 }]} start={6} size={76} weight={600} color="#fff" />
        <TypeOn segments="until they're on their way." start={34} size={76} weight={600} color="#fff" />
      </div>
    </AbsoluteFill>
  );
}

/* 8. Collected. Confirmed. Rated. Done. (word swap) --------------------------------------------------------- */
export function S8Done() {
  const f = useCurrentFrame();
  const words: [number, string][] = [
    [6, 'Collected.'],
    [26, 'Confirmed.'],
    [46, 'Rated.'],
    [68, 'Done.'],
  ];
  const current = [...words].reverse().find(([t]) => f >= t);
  const stars = f < 46 ? 0 : Math.min(5, Math.floor((f - 46) / 3) + 1);
  return (
    <AbsoluteFill>
      <Clean />
      <div style={{ position: 'absolute', left: 300, top: 50, scale: String(1 + f * 0.0004) }}>
        <Phone width={460}>
          <ConfirmScreen f={f} stars={stars} pressedAt={66} />
        </Phone>
      </div>
      {current && (
        <div key={current[1]} style={{ position: 'absolute', left: 1000, top: 440, fontFamily: FONT, fontSize: 130, fontWeight: 900, letterSpacing: -3, color: current[1] === 'Done.' ? C.primary : C.ink, opacity: fade(f, current[0], current[0] + 4), translate: `0 ${ip(f, [current[0], current[0] + 8], [30, 0])}px` }}>
          {current[1]}
        </div>
      )}
    </AbsoluteFill>
  );
}

/* 9. Public dashboard --------------------------------------------------------------------------------------- */
export function S9Dashboard({ headline = true }: { headline?: boolean }) {
  const f = useCurrentFrame();
  const districts = ['Kinta', 'Kampar', 'Manjung', 'Hilir Perak', 'Batang Padang', 'Kuala Kangsar', 'Larut, Matang dan Selama', 'Perak Tengah'];
  const bars = (seed: number) => (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 10, height: 120 }}>
      {[0.5, 0.8, 0.6, 0.95, 0.7, 0.85].map((h, i) => (
        <div key={i} style={{ width: 26, borderRadius: 8, background: i === 3 ? C.primary : '#b9d8cc', height: `${h * 100 * ip(f, [6 + seed * 3 + i * 3, 26 + seed * 3 + i * 3], [0.1, 1])}%` }} />
      ))}
    </div>
  );
  const head = (Icon: typeof Users, t: string) => (
    <div style={{ display: 'flex', gap: 10, alignItems: 'center', fontWeight: 800, fontSize: 24, marginBottom: 16 }}>
      <Icon color={C.primary} /> {t}
    </div>
  );
  const items: [number, number, number, React.ReactNode][] = [
    [140, 120, 2, <div key="a" style={{ padding: 26 }}>{head(BarChart3, 'Pickups')}{bars(0)}</div>],
    [1460, 110, 5, <div key="b" style={{ padding: 26 }}>{head(Users, 'Households')}{bars(2)}</div>],
    [180, 650, 8, <div key="c" style={{ padding: 26, display: 'flex', gap: 18, alignItems: 'center' }}><Item name="bottle" h={110} /><Item name="can" h={100} /><Item name="box" h={90} /></div>],
    [1460, 660, 11, <div key="d" style={{ padding: 26 }}>{head(BarChart3, 'Materials')}{bars(4)}</div>],
  ];
  return (
    <AbsoluteFill>
      <Clean />
      <AbsoluteFill style={{ scale: String(ip(f, [0, 101], [1.14, 1])) }}>
        {districts.map((d, i) => {
          const a = i * 2;
          const x = [560, 1120, 200, 1500, 700, 1000, 320, 1180][i];
          const y = [180, 210, 360, 380, 820, 860, 900, 930][i];
          return (
            <div key={d} style={{ ...glass, position: 'absolute', left: ip(f, [a, a + 16], [i % 2 ? 2200 : -400, x]), top: y, padding: '14px 24px', fontSize: 26, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 10, borderRadius: 999 }}>
              <MapPin size={24} color={C.primary} /> {d}
            </div>
          );
        })}
        {items.map(([x, y, a, el], i) => (
          <div key={i} style={{ ...glass, position: 'absolute', left: x, top: ip(f, [a, a + 18], [i < 2 ? -400 : 1300, y]) }}>
            {el}
          </div>
        ))}
      </AbsoluteFill>
      {headline && (<AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center' }}>
        <TypeOn segments={[{ t: "Watch Perak's " }, { t: 'progress.', color: C.primary, weight: 800 }]} start={20} size={96} weight={700} align="center" />
      </AbsoluteFill>)}
    </AbsoluteFill>
  );
}

/* 10. Sign-off ----------------------------------------------------------------------------------------------- */
export function S10SignOff() {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill>
      <Clean />
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', translate: '0 -90px' }}>
        <LogoAssemble size={200} />
        <div style={{ marginTop: 30 }}>
          <Wordmark f={f} at={8} />
        </div>
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: 'center', justifyContent: 'center', top: 330 }}>
        <TypeOn segments={[{ t: 'Keep Perak clean, ' }, { t: 'one snap at a time.', color: C.primary }]} start={30} size={58} weight={500} align="center" />
      </AbsoluteFill>
    </AbsoluteFill>
  );
}

