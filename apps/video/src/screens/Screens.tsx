import { ArrowRight, Calendar, Camera, Check, ChevronRight, Clock, Home, Lock, MapPin, Recycle, ShieldCheck, Star, Trash2, User, WifiOff } from 'lucide-react';
import { Img, staticFile } from 'remotion';
import { C, ip } from '../theme';
import { StatusBar, SCREEN_W } from '../components/Phone';
import { Chip, Item, LogoMark, card } from '../components/Bits';

/** App screens rebuilt from docs/web/app-screens. Only sample values: no real name, email or address. */

const Tab = ({ active }: { active: string }) => (
  <div style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 78, background: '#fff', borderTop: `1px solid ${C.border}`, display: 'flex', justifyContent: 'space-around', paddingTop: 12 }}>
    {[
      ['Home', Home],
      ['Activity', Clock],
      ['Scan', Camera],
      ['Collect', MapPin],
      ['Profile', User],
    ].map(([n, I]) => {
      const Icon = I as typeof Home;
      const on = n === active;
      return (
        <div key={n as string} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, color: on ? C.primary : C.muted, fontSize: 12, fontWeight: on ? 700 : 500 }}>
          <Icon size={22} />
          {n as string}
        </div>
      );
    })}
  </div>
);

/** `dashboard` adds the Community Dashboard card (the website's hero picture); recent activity then shows one row. */
export function HomeScreen({ dashboard = false }: { dashboard?: boolean }) {
  return (
    <div style={{ height: '100%', background: C.bg, position: 'relative' }}>
      <StatusBar />
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 8, fontSize: 30, fontWeight: 900, marginTop: 6 }}>
        <LogoMark size={34} /> SnapPick
      </div>
      <div style={{ margin: '20px 18px 0', borderRadius: 26, background: C.primary, color: '#fff', padding: '18px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <Img src={staticFile('icons/camera-icon.svg')} style={{ width: 62, height: 62 }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>Scan Waste</div>
          <div style={{ fontSize: 13, opacity: 0.85, whiteSpace: 'nowrap' }}>Instantly check if it's recyclable</div>
        </div>
        <div style={{ width: 40, height: 40, borderRadius: 20, border: '1px solid rgba(255,255,255,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ArrowRight size={18} color="#fff" />
        </div>
      </div>
      <div style={{ margin: '12px 18px 0', borderRadius: 26, background: C.secondary, border: `1px solid ${C.border}`, padding: '18px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
        <Img src={staticFile('icons/snapbot-icon.svg')} style={{ width: 62, height: 62 }} />
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>Ask SnapBot</div>
          <div style={{ fontSize: 14, color: C.muted }}>Recycling & sorting advice</div>
        </div>
        <div style={{ width: 40, height: 40, borderRadius: 20, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <ArrowRight size={18} color={C.primary} />
        </div>
      </div>
      {dashboard && (
        <div style={{ margin: '12px 18px 0', borderRadius: 26, background: '#fdf5e1', border: '1px solid rgba(231,183,62,0.4)', padding: '18px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <Img src={staticFile('icons/dashboard-icon.svg')} style={{ width: 62, height: 62 }} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 18, fontWeight: 800, whiteSpace: 'nowrap' }}>Community Dashboard</div>
            <div style={{ fontSize: 14, color: C.muted }}>See how Perak recycles</div>
          </div>
          <div style={{ width: 40, height: 40, borderRadius: 20, background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <ArrowRight size={18} color={C.primary} />
          </div>
        </div>
      )}
      <div style={{ margin: '22px 22px 10px', fontSize: 13, fontWeight: 700, color: C.muted, letterSpacing: 1 }}>YOUR IMPACT</div>
      <div style={{ display: 'flex', gap: 10, margin: '0 18px' }}>
        {['Scans', 'Recyclables', 'Pickups'].map((n, i) => (
          <div key={n} style={{ ...card, flex: 1, padding: 14, height: 110 }}>
            <div style={{ width: 34, height: 34, borderRadius: 12, background: C.secondary, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {[<Recycle key="a" size={18} color={C.primary} />, <Check key="b" size={18} color={C.primary} />, <MapPin key="c" size={18} color={C.primary} />][i]}
            </div>
            <div style={{ fontSize: 26, fontWeight: 800, marginTop: 10 }}>{[12, 30, 2][i]}</div>
            <div style={{ fontSize: 12, color: C.muted }}>{n}</div>
          </div>
        ))}
      </div>
      <div style={{ margin: '22px 22px 10px', fontSize: 13, fontWeight: 700, color: C.muted, letterSpacing: 1 }}>RECENT ACTIVITY</div>
      <div style={{ margin: '0 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {[
          ['Waste Scan', 'Today, 9:40', '3 items', 'bottle'],
          ['Pickup requested', 'Kinta · Tomorrow, morning', 'Pending', 'can'],
          ['Pickup completed', 'Kinta · Rated 5 stars', 'Done', 'box'],
        ].slice(0, dashboard ? 1 : 3).map(([title, sub, chip, item]) => (
          <div key={title} style={{ ...card, display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px' }}>
            <div style={{ width: 44, height: 44, borderRadius: 14, background: C.secondary, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Item name={item} h={32} />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15, fontWeight: 800 }}>{title}</div>
              <div style={{ fontSize: 12, color: C.muted }}>{sub}</div>
            </div>
            <Chip bg={C.secondary} color={C.primary} style={{ fontSize: 12, padding: '4px 10px' }}>{chip}</Chip>
          </div>
        ))}
      </div>
      <Tab active="Home" />
    </div>
  );
}

/** Camera view: the item, a pill, the shutter. After `shot` a flash, a box draws and the label pops. */
export function CameraScreen({ f, shot, item = 'bottle', label = 'Plastic', boxColor = C.primary }: { f: number; shot: number; item?: string; label?: string; boxColor?: string }) {
  const box = { x: 120, y: 200, w: 150, h: 380 };
  const per = 2 * (box.w + box.h);
  return (
    <div style={{ height: '100%', background: '#2a2622', position: 'relative', overflow: 'hidden' }}>
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(circle at 50% 45%, #6b5a48, #2a2622 75%)' }} />
      <StatusBar light />
      <div style={{ position: 'absolute', top: 60, left: SCREEN_W / 2, translate: '-50% 0', background: 'rgba(0,0,0,0.5)', color: '#fff', borderRadius: 999, padding: '8px 16px', fontSize: 14, fontWeight: 700 }}>
        Center Item in Frame
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 210, display: 'flex', justifyContent: 'center', scale: String(ip(f, [0, 60], [1.04, 1])) }}>
        <Item name={item} h={360} />
      </div>
      <svg width={SCREEN_W} height={844} style={{ position: 'absolute', inset: 0 }}>
        <rect x={box.x} y={box.y} width={box.w} height={box.h} rx={10} fill="none" stroke={boxColor} strokeWidth={5} strokeDasharray={per} strokeDashoffset={ip(f, [shot + 8, shot + 26], [per, 0])} />
      </svg>
      <div style={{ position: 'absolute', left: box.x, top: box.y - 38, opacity: ip(f, [shot + 24, shot + 30], [0, 1]), scale: String(ip(f, [shot + 24, shot + 32], [0.6, 1])), transformOrigin: 'left bottom' }}>
        <Chip bg={boxColor} color="#fff">{label}</Chip>
      </div>
      <div style={{ position: 'absolute', bottom: 40, left: SCREEN_W / 2 - 42, width: 84, height: 84, borderRadius: 42, border: '5px solid #fff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 64, height: 64, borderRadius: 32, background: C.primary, scale: String(f >= shot && f < shot + 5 ? 0.82 : 1) }} />
      </div>
      <div style={{ position: 'absolute', inset: 0, background: '#fff', opacity: ip(f, [shot, shot + 2], [0, 0.9]) * ip(f, [shot + 2, shot + 8], [1, 0]) }} />
    </div>
  );
}

export function ResultRow({ label, status, good = true, icon }: { label: string; status: string; good?: boolean; icon?: React.ReactNode }) {
  return (
    <div style={{ ...card, display: 'flex', alignItems: 'center', gap: 14, padding: '16px 18px', border: `2px solid ${good ? C.primary : C.red}` }}>
      <div style={{ width: 46, height: 46, borderRadius: 14, background: good ? C.secondary : '#fbe9e7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        {icon ?? (good ? <Recycle size={22} color={C.primary} /> : <Trash2 size={22} color={C.red} />)}
      </div>
      <div style={{ flex: 1, fontSize: 19, fontWeight: 800 }}>{label}</div>
      <Chip bg={good ? C.secondary : '#fbe9e7'} color={good ? C.primary : C.red} style={{ fontSize: 13 }}>
        {status}
      </Chip>
    </div>
  );
}

/** Result sheet sliding up over the photo. */
export function ResultScreen({ f, item = 'bottle', rows }: { f: number; item?: string; rows: { label: string; status: string; good?: boolean }[] }) {
  return (
    <div style={{ height: '100%', background: C.bg, position: 'relative' }}>
      <div style={{ height: 330, background: 'radial-gradient(circle at 50% 45%, #6b5a48, #2a2622 80%)', display: 'flex', justifyContent: 'center', alignItems: 'flex-end', borderRadius: '0 0 30px 30px', overflow: 'hidden' }}>
        <Item name={item} h={290} style={{ marginBottom: -10 }} />
      </div>
      <div style={{ padding: '22px 20px', display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div style={{ fontSize: 28, fontWeight: 900 }}>What We Found</div>
        </div>
        {rows.map((r, i) => (
          <div key={i} style={{ opacity: ip(f, [6 + i * 6, 14 + i * 6], [0, 1]), translate: `0 ${ip(f, [6 + i * 6, 16 + i * 6], [30, 0])}px` }}>
            <ResultRow {...r} />
          </div>
        ))}
        <div style={{ ...card, display: 'flex', alignItems: 'center', gap: 12, padding: '14px 18px', opacity: ip(f, [20, 28], [0, 1]) }}>
          <ShieldCheck size={24} color={C.primary} />
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 16, fontWeight: 800 }}>Safe for collection</div>
            <div style={{ fontSize: 13, color: C.muted }}>Clean, dry & hazard-free</div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function GuideScreen({ done }: { done: number }) {
  const steps = [
    ['Empty it', 'Pour out drinks. Caps can stay on.'],
    ['Squash it', 'Flatten bottles, tubs and cups.'],
    ['Bag it together', 'Clean plastics go in one bag.'],
  ];
  return (
    <div style={{ height: '100%', background: C.bg, position: 'relative', padding: '0 20px' }}>
      <StatusBar />
      <div style={{ fontSize: 24, fontWeight: 900, marginTop: 14 }}>Preparation Guide</div>
      <Chip bg={C.secondary} color={C.primary} style={{ marginTop: 18 }}>Recyclable</Chip>
      <div style={{ fontSize: 28, fontWeight: 900, marginTop: 10 }}>How to prepare Plastic</div>
      <div style={{ display: 'flex', justifyContent: 'center', margin: '18px 0' }}>
        <Item name="bottle" h={180} />
      </div>
      {steps.map(([t, d], i) => (
        <div key={t} style={{ display: 'flex', gap: 14, marginBottom: 18 }}>
          <div style={{ width: 34, height: 34, borderRadius: 17, background: i < done ? C.primary : '#fff', border: `2px solid ${C.primary}`, color: i < done ? '#fff' : C.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800 }}>
            {i < done ? <Check size={18} /> : i + 1}
          </div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 800 }}>{t}</div>
            <div style={{ fontSize: 14, color: C.muted }}>{d}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

/** Stylised map of Ipoh-like streets drawn in SVG (no map tiles). */
export function MapArt({ w, h, children }: { w: number; h: number; children?: React.ReactNode }) {
  return (
    <div style={{ width: w, height: h, position: 'relative', background: '#eef1ea', overflow: 'hidden' }}>
      <svg width={w} height={h} viewBox="0 0 400 400" preserveAspectRatio="xMidYMid slice" style={{ position: 'absolute', inset: 0 }}>
        <path d="M-10 250 C 80 230, 120 300, 210 280 S 330 220, 420 240" stroke="#b7d4e8" strokeWidth={18} fill="none" />
        <ellipse cx={300} cy={110} rx={70} ry={45} fill="#d4e7cf" />
        <ellipse cx={80} cy={340} rx={60} ry={40} fill="#d4e7cf" />
        {[40, 110, 180, 330].map((y) => (
          <path key={y} d={`M-10 ${y} L 420 ${y + 30}`} stroke="#fff" strokeWidth={7} />
        ))}
        {[60, 150, 240, 330].map((x) => (
          <path key={x} d={`M${x} -10 L ${x - 40} 420`} stroke="#fff" strokeWidth={7} />
        ))}
        <path d="M-10 160 C 120 140, 260 200, 420 150" stroke="#f3d58a" strokeWidth={11} fill="none" />
        <path d="M200 -10 C 190 120, 230 260, 180 420" stroke="#f3d58a" strokeWidth={11} fill="none" />
      </svg>
      {children}
    </div>
  );
}

export function Pin({ x, y, f, at, count, mine = false }: { x: number; y: number; f: number; at: number; count?: number; mine?: boolean }) {
  return (
    <div style={{ position: 'absolute', left: x - 26, top: y - 62, width: 52, height: 62, scale: String(ip(f, [at, at + 10], [0, 1])), transformOrigin: '50% 100%', translate: `0 ${ip(f, [at, at + 6], [-30, 0])}px` }}>
      <svg width={52} height={62} viewBox="0 0 52 62">
        <path d="M26 61 C 26 61 50 38 50 24 A 24 24 0 0 0 2 24 C 2 38 26 61 26 61Z" fill={mine ? '#c26a10' : C.primary} stroke="#fff" strokeWidth={3} />
      </svg>
      <Recycle size={22} color="#fff" style={{ position: 'absolute', left: 15, top: 12 }} />
      {count && (
        <div style={{ position: 'absolute', right: -6, top: -6, background: C.ink, color: '#fff', borderRadius: 12, fontSize: 13, fontWeight: 800, padding: '2px 7px' }}>{count}</div>
      )}
    </div>
  );
}

export function CollectScreen({ f, cardAt }: { f: number; cardAt: number }) {
  return (
    <div style={{ height: '100%', background: C.bg, position: 'relative' }}>
      <StatusBar />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 22px 14px' }}>
        <div style={{ fontSize: 30, fontWeight: 900 }}>Collect</div>
        <Chip bg={C.secondary} color={C.primary}>
          <span style={{ width: 8, height: 8, borderRadius: 4, background: C.primary, opacity: 0.5 + 0.5 * Math.sin(f / 4) }} /> Live
        </Chip>
      </div>
      <div style={{ margin: '0 14px', borderRadius: 26, overflow: 'hidden', border: `1px solid ${C.border}`, position: 'relative' }}>
        <MapArt w={362} h={620}>
          <Pin x={110} y={210} f={f} at={4} count={2} />
          <Pin x={250} y={330} f={f} at={10} />
          <Pin x={150} y={450} f={f} at={16} />
          <Pin x={290} y={150} f={f} at={22} />
        </MapArt>
        <div style={{ ...card, position: 'absolute', left: 14, right: 14, bottom: 14, padding: 16, translate: `0 ${ip(f, [cardAt, cardAt + 12], [220, 0])}px` }}>
          <div style={{ fontSize: 20, fontWeight: 900 }}>Kinta</div>
          <div style={{ fontSize: 15, fontWeight: 700, marginTop: 4 }}>10 x plastic, 4 x metal</div>
          <div style={{ fontSize: 13, color: C.muted, marginTop: 2 }}>Tomorrow, 9am – 12pm · area only</div>
          <div style={{ marginTop: 12, borderRadius: 16, background: C.primary, color: '#fff', fontWeight: 800, textAlign: 'center', padding: '12px 0' }}>Claim Pickup</div>
        </div>
      </div>
    </div>
  );
}

export function ScheduleScreen({ day, time, locked }: { day: number; time: number; locked: number }) {
  return (
    <div style={{ height: '100%', background: C.bg, position: 'relative', padding: '0 16px' }}>
      <StatusBar />
      <div style={{ fontSize: 26, fontWeight: 900, margin: '10px 6px 14px' }}>Schedule Pickup</div>
      <div style={{ ...card, padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 17, marginBottom: 12 }}>
          <MapPin size={20} color={C.primary} /> Address Details
        </div>
        <div style={{ borderRadius: 18, overflow: 'hidden', position: 'relative' }}>
          <MapArt w={326} h={150}>
            <MapPin size={34} fill="#c94e3b" color="#fff" style={{ position: 'absolute', left: 146, top: 46 }} />
          </MapArt>
        </div>
        <div style={{ position: 'relative', marginTop: 12 }}>
          {['12A', 'Jalan Contoh'].map((v) => (
            <div key={v} style={{ border: `1px solid ${C.border}`, borderRadius: 14, padding: '12px 14px', fontSize: 16, marginBottom: 8, filter: `blur(${locked * 5}px)` }}>
              {v}
            </div>
          ))}
          <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: locked }}>
            <div style={{ background: C.ink, color: '#fff', borderRadius: 999, padding: '10px 16px', display: 'flex', gap: 8, alignItems: 'center', fontWeight: 700, fontSize: 14, scale: String(0.8 + 0.2 * locked) }}>
              <Lock size={16} /> Private until pickup starts
            </div>
          </div>
        </div>
      </div>
      <div style={{ ...card, padding: 16, marginTop: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontWeight: 800, fontSize: 17, marginBottom: 12 }}>
          <Calendar size={20} color={C.primary} /> Pickup Time
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {['Tomorrow', 'In 2 days', 'In 3 days'].map((d, i) => (
            <div key={d} style={{ flex: 1, textAlign: 'center', padding: '11px 0', borderRadius: 12, fontSize: 14, fontWeight: 800, border: `1.5px solid ${i === day ? C.primary : C.border}`, background: i === day ? '#e3f1ec' : '#fff', color: i === day ? C.primary : C.ink }}>
              {d}
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          {['Morning', 'Afternoon'].map((d, i) => (
            <div key={d} style={{ flex: 1, textAlign: 'center', padding: '10px 0', borderRadius: 12, fontSize: 14, fontWeight: 800, border: `1.5px solid ${i === time ? C.primary : C.border}`, background: i === time ? '#e3f1ec' : '#fff', color: i === time ? C.primary : C.ink }}>
              {d}
              <div style={{ fontSize: 11, fontWeight: 500 }}>{i ? '1pm – 4pm' : '9am – 12pm'}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ConfirmScreen({ f, stars, pressedAt }: { f: number; stars: number; pressedAt: number }) {
  const done = f >= pressedAt + 4;
  return (
    <div style={{ height: '100%', background: C.bg, position: 'relative', padding: '0 16px' }}>
      <StatusBar />
      <div style={{ fontSize: 26, fontWeight: 900, margin: '10px 6px 14px' }}>Pickup Details</div>
      <div style={{ ...card, padding: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div>
          <div style={{ fontSize: 12, color: C.muted, fontWeight: 700 }}>COLLECTOR</div>
          <div style={{ fontSize: 17, fontWeight: 800 }}>Collector · Kinta</div>
        </div>
        <Chip bg={done ? C.secondary : '#fdf3dc'} color={done ? C.primary : '#8a5a00'}>{done ? 'Completed' : 'Confirm Pickup'}</Chip>
      </div>
      <div style={{ ...card, padding: 14, marginTop: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, marginBottom: 10 }}>
          <Camera size={18} color={C.primary} /> Proof Photo
        </div>
        <div style={{ height: 250, borderRadius: 18, background: 'linear-gradient(160deg,#d9c8ae,#b49c7c)', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, overflow: 'hidden', scale: String(ip(f, [0, 14], [1.08, 1])) }}>
          <Item name="bottle" h={190} />
          <Item name="can" h={150} />
          <Item name="cup" h={160} />
        </div>
      </div>
      <div style={{ ...card, padding: 18, marginTop: 12, textAlign: 'center' }}>
        <div style={{ fontWeight: 800, fontSize: 17 }}>Rate the collection</div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginTop: 10 }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Star key={i} size={38} color={i < stars ? '#f5a524' : '#c9d3cf'} fill={i < stars ? '#f5a524' : 'none'} style={{ scale: String(i < stars ? 1 : 0.92) }} />
          ))}
        </div>
        <div style={{ marginTop: 14, borderRadius: 16, background: done ? C.primaryDark : C.primary, color: '#fff', fontWeight: 800, padding: '13px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, scale: String(f >= pressedAt && f < pressedAt + 5 ? 0.96 : 1) }}>
          <Check size={18} /> {done ? 'Collected. Thank you!' : 'Confirm Collection'}
        </div>
      </div>
    </div>
  );
}

export function OfflineResultScreen({ f }: { f: number }) {
  return (
    <div style={{ height: '100%', background: C.bg, position: 'relative' }}>
      <div style={{ position: 'absolute', top: 12, right: 22, zIndex: 6, opacity: ip(f, [6, 14], [0, 1]) }}>
        <WifiOff size={16} color="#fff" />
      </div>
      <ResultScreen f={f} item="chips" rows={[{ label: 'General waste', status: 'Not recyclable', good: false }]} />
      <div style={{ position: 'absolute', left: 20, right: 20, bottom: 140, ...card, padding: 14, fontSize: 14, color: C.muted, opacity: ip(f, [30, 40], [0, 1]) }}>
        Snack wrappers go in the general waste bin.
      </div>
      <ChevronRight style={{ display: 'none' }} />
    </div>
  );
}
