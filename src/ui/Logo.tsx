export function Logo({ size = 28 }: { size?: number }) {
  return (
    <span className="logo">
      <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
        <rect width="64" height="64" rx="16" fill="var(--amber)" />
        <path d="M18 34l9 9 19-22" fill="none" stroke="#1b2540" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <b>Chasely</b>
    </span>
  )
}
