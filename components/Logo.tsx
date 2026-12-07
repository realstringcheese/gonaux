export function Logo({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="gonaux logo">
      <rect width="36" height="36" rx="10" fill="#131318" />
      <rect x="0.5" y="0.5" width="35" height="35" rx="9.5" stroke="white" strokeOpacity="0.14" />
      {/* Outer colorful arc */}
      <path
        d="M18 6.5A11.5 11.5 0 0 1 29.5 18"
        stroke="#fb7185"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M29.5 18A11.5 11.5 0 0 1 18 29.5"
        stroke="#38bdf8"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      <path
        d="M18 29.5A11.5 11.5 0 0 1 7.8 12.6"
        stroke="#bef264"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
      {/* Diagonal slash & center spindle */}
      <path d="M12.5 23.5L23.5 12.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="18" cy="18" r="2.6" fill="#ffffff" />
    </svg>
  );
}