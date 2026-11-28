'use client';

import { HelpCircle, X } from 'lucide-react';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { contactsFor, recyclerNotes } from '@/content/recyclers';
import { useLang } from '@/i18n/client';
import { DASHBOARD } from '@/content/dashboard';
import { setupGsap } from '@/lib/motion';

const BOT = 72;
const PAD = 10;
const FLY_MS = 750;
const SCROLL_MS = 450;
const THINK_MS = 1100;
const TOP_GAP = 130; // clears the sticky header and filter bar

/** The small "?" button on a card. */
export function HelpButton({ label, onClick, dark = false }: { label: string; onClick: () => void; dark?: boolean }) {
  const t = DASHBOARD[useLang()];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={t.guide.help(label)}
      title={t.guide.helpTitle}
      className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${dark ? 'text-white/70 hover:bg-white/15 hover:text-white' : 'text-muted-foreground hover:bg-secondary hover:text-primary'}`}
    >
      <HelpCircle size={18} />
    </button>
  );
}

interface Rect {
  top: number;
  left: number;
  width: number;
  height: number;
}

type Phase = 'flying' | 'thinking' | 'talking';

/**
 * SnapBot flies to the card, the rest of the page dims (still visible through the dark layer), a typing indicator
 * shows for a moment, then the explanation is typed into a square speech bubble.
 */
export function CardGuide({ target, text, district, onClose }: { target: string; text: string; district: string; onClose: () => void }) {
  const t = DASHBOARD[useLang()];
  const withContacts = target === 'unclaimed';
  const [rect, setRect] = useState<Rect | null>(null);
  const [armed, setArmed] = useState(false);
  const [phase, setPhase] = useState<Phase>('flying');
  const [shown, setShown] = useState(0);
  const [row, setRow] = useState({ w: 340, h: 160 });
  const rowRef = useRef<HTMLDivElement>(null);
  const reduce = useRef(false);
  const landed = useRef(false);

  const measure = useCallback(() => {
    const el = document.querySelector<HTMLElement>(`[data-help="${target}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [target]);

  // Bring the card into view, then keep the spotlight glued to it while the page scrolls or resizes.
  useEffect(() => {
    reduce.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const el = document.querySelector<HTMLElement>(`[data-help="${target}"]`);
    if (!el) {
      onClose();
      return;
    }
    const top = el.getBoundingClientRect().top + window.scrollY - TOP_GAP;
    window.scrollTo({ top: Math.max(0, top), behavior: reduce.current ? 'auto' : 'smooth' });
    measure();
    const on = () => measure();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
      window.removeEventListener('keydown', key);
    };
  }, [target, measure, onClose]);

  // One GSAP timeline: wait for the scroll, fly (the landing spot is tweened below), think, then type.
  useEffect(() => {
    const gsap = setupGsap();
    const r = reduce.current;
    const sec = (ms: number) => (r ? 0 : ms / 1000);
    const typed = { n: 0 };
    setArmed(false);
    setPhase('flying');
    setShown(0);
    landed.current = false;
    const tl = gsap
      .timeline()
      .call(() => setArmed(true), [], sec(SCROLL_MS))
      .call(() => setPhase('thinking'), [], `+=${sec(FLY_MS)}`)
      .call(() => setPhase('talking'), [], `+=${sec(THINK_MS)}`)
      .to(typed, { n: text.length, duration: sec((text.length / 125) * 1000), ease: 'none', onUpdate: () => setShown(Math.round(typed.n)) })
      .call(() => setShown(text.length));
    return () => {
      tl.kill();
    };
  }, [target, text]);

  useLayoutEffect(() => {
    const el = rowRef.current;
    if (el) setRow((p) => (p.w === el.offsetWidth && p.h === el.offsetHeight ? p : { w: el.offsetWidth, h: el.offsetHeight }));
  });

  const vw = typeof window === 'undefined' ? 1200 : window.innerWidth;
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight;

  // Where the bot (and its bubble) lands: below the card, else above it, else over the bottom of the screen.
  let pos = { left: vw - 16 - BOT, top: vh - 16 - BOT };
  if (rect && armed) {
    const left = Math.min(Math.max(16, rect.left), Math.max(16, vw - row.w - 16));
    const below = rect.top + rect.height + PAD + 14;
    const above = rect.top - PAD - 14 - row.h;
    if (below + row.h <= vh - 8) pos = { left, top: below };
    else if (above >= 8) pos = { left, top: above };
    else pos = { left, top: Math.max(8, vh - row.h - 16) };
  }

  // The bot flies to its landing spot once; after that it stays glued to the card while the page scrolls.
  useLayoutEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const gsap = setupGsap();
    if (!armed || reduce.current || landed.current) {
      gsap.killTweensOf(el);
      gsap.set(el, { left: pos.left, top: pos.top });
      return;
    }
    gsap.to(el, {
      left: pos.left,
      top: pos.top,
      duration: FLY_MS / 1000,
      ease: 'power3.inOut',
      overwrite: true,
      onComplete: () => {
        landed.current = true;
      },
    });
  }, [armed, pos.left, pos.top]);

  const bubbleVisible = phase !== 'flying';

  return (
    <div className="fixed inset-0 z-50" role="dialog" aria-label={t.guide.dialog}>
      {/* Dark but see-through layer; a click anywhere on it closes the guide. */}
      <div className="absolute inset-0" onClick={onClose} />
      {rect && (
        <div
          aria-hidden
          className="pointer-events-none absolute rounded-[2.1rem] ring-2 ring-white/70"
          style={{
            top: rect.top - PAD,
            left: rect.left - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: '0 0 0 100vmax rgba(10, 28, 33, 0.62)',
          }}
        />
      )}

      <div
        ref={rowRef}
        className="absolute flex items-end gap-2"
        style={{ width: `min(26rem, ${vw - 32}px)` }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/snapbot-icon.svg" alt="" width={BOT} height={BOT} className={`shrink-0 ${phase === 'talking' ? '' : 'animate-float'}`} />
        <div
          className={`relative min-w-0 flex-1 rounded-md bg-white p-4 text-sm shadow-xl transition-opacity duration-200 ${bubbleVisible ? 'opacity-100' : 'opacity-0'}`}
        >
          <span aria-hidden className="absolute -left-1.5 bottom-6 h-3 w-3 rotate-45 bg-white" />
          <button type="button" onClick={onClose} aria-label={t.guide.close} className="absolute right-1.5 top-1.5 rounded-full p-1 text-muted-foreground hover:bg-secondary">
            <X size={14} />
          </button>
          {/* The full text is always laid out (invisible) so the bubble never changes size while typing. */}
          <div className="grid pr-4">
            <p className="invisible col-start-1 row-start-1" aria-hidden>{text}</p>
            {phase === 'thinking' ? (
              <p className="col-start-1 row-start-1 flex items-center gap-1.5 text-muted-foreground" aria-label={t.guide.thinking}>
                {[0, 1, 2].map((i) => (
                  <span key={i} className="h-2 w-2 animate-bounce rounded-full bg-primary/70" style={{ animationDelay: `${i * 140}ms` }} />
                ))}
                <span className="ml-1 text-xs">{t.guide.thinking}</span>
              </p>
            ) : (
              <p className="col-start-1 row-start-1" aria-hidden>
                {text.slice(0, shown)}
                {phase === 'talking' && shown < text.length && <span className="ml-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-primary" />}
              </p>
            )}
          </div>
          <p className="sr-only" role="status">{phase === 'talking' ? text : ''}</p>
          {/* Laid out from the start (like the text) so the bubble keeps its size; shown once SnapBot has finished. */}
          {withContacts && <Contacts district={district} visible={phase === 'talking' && shown >= text.length} />}
        </div>
      </div>
    </div>
  );
}

/** What can be done about requests that were not collected, with recyclers to call. */
function Contacts({ district, visible }: { district: string; visible: boolean }) {
  const lang = useLang();
  const t = DASHBOARD[lang];
  const notes = recyclerNotes(lang);
  const contacts = contactsFor(district);
  return (
    <div className={`mt-3 max-h-[38vh] overflow-y-auto border-t border-border pt-3 ${visible ? 'visible' : 'invisible'}`}>
      <p className="font-bold text-ink">{t.guide.whatYouCanDo}</p>
      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink/80">
        {notes.actions.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
      <p className="mt-3 font-bold text-ink">{contacts.length === 1 ? t.guide.whereOne(contacts[0].districtName) : t.guide.whereAll}</p>
      <ul className="mt-1 space-y-2">
        {contacts.map((c) => (
          <li key={c.district} className="rounded-md bg-secondary/60 p-2 text-xs">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {c.districtName} · {c.kind === 'recycler' ? t.guide.recycler : t.guide.office}
            </span>
            <a href={c.url} target="_blank" rel="noopener noreferrer" className="font-bold text-primary underline">
              {c.name}
            </a>
            {c.address && <span className="block text-ink/80">{c.address}</span>}
            {c.accepts && <span className="block text-ink/80">{t.guide.accepts}: {c.accepts}</span>}
            {c.phone && (
              <a href={`tel:${c.tel}`} className="block font-medium text-primary hover:underline">
                {c.phone}
              </a>
            )}
            <span className="block text-[11px] text-muted-foreground">
              {t.guide.source}: {c.source.toLowerCase()}.{c.kind === 'office' ? ` ${notes.office}` : ''}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-[11px] text-muted-foreground">{notes.note}</p>
    </div>
  );
}
