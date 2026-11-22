/** SnapBot's mark: the same icon as the app and the website, used wherever the assistant speaks in the admin. */
export function SnapBotMark({ size = 16 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/snapbot-icon.svg" alt="SnapBot" width={size} height={size} className="shrink-0" />;
}
