/** SnapBot's mark: the SnapPick leaf, used wherever the assistant speaks in the admin. */
export function SnapBotMark({ size = 16 }: { size?: number }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo.svg" alt="SnapBot" width={size} height={size} className="shrink-0" />;
}
