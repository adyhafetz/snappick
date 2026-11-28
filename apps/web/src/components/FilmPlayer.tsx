'use client';

import { useRef, useState } from 'react';
import { Play } from 'lucide-react';
import { useLang } from '@/i18n/client';

const T = {
  en: { watch: 'Watch the film', play: 'Play' },
  ms: { watch: 'Tonton video', play: 'Mainkan' },
};

/**
 * The SnapPick film (38 s, with voice-over, in English). Nothing downloads until the visitor presses play: only the poster and
 * the video's metadata load with the page. Then it plays with sound and the browser's own controls.
 */
export function FilmPlayer({ src, poster, title }: { src: string; poster: string; title: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const t = T[useLang()];

  const start = () => {
    setStarted(true);
    void video.current?.play().catch(() => undefined);
  };

  return (
    <div className="relative overflow-hidden rounded-[2rem] bg-ink shadow-2xl ring-1 ring-black/10">
      <video
        ref={video}
        className="block aspect-video h-auto w-full"
        width={1920}
        height={1080}
        poster={poster}
        controls={started}
        playsInline
        preload="metadata"
        aria-label={title}
        onEnded={() => setStarted(false)}
      >
        <source src={src} type="video/mp4" />
      </video>
      {!started && (
        <button
          type="button"
          onClick={start}
          aria-label={`${t.play}: ${title}`}
          className="press group absolute inset-0 flex items-end justify-end p-3 sm:justify-center sm:p-0 sm:pb-10"
        >
          <span className="flex items-center gap-2 rounded-full bg-primary p-3 text-sm font-medium text-white shadow-lg group-hover:bg-primary-dark sm:gap-3 sm:px-7 sm:py-4 sm:text-lg">
            <Play size={22} fill="currentColor" />
            <span className="hidden sm:inline">{t.watch}</span> <span className="hidden text-white/70 sm:inline">0:38</span>
          </span>
        </button>
      )}
    </div>
  );
}
