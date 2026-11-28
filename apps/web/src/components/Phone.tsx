/**
 * A phone frame around a screen of the SnapPick app. The screen is rendered from apps/video (composition
 * `phone-home`), so it holds only sample values and no personal details.
 */
export function Phone({ src, alt, className = '', width = 300 }: { src: string; alt: string; className?: string; width?: number }) {
  return (
    <div className={`relative mx-auto rounded-[2.6rem] bg-ink p-2.5 shadow-2xl ring-1 ring-black/10 ${className}`} style={{ width }}>
      <div className="relative overflow-hidden rounded-[2.1rem]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt={alt} width={780} height={1688} className="block h-auto w-full" fetchPriority="high" />
      </div>
    </div>
  );
}
