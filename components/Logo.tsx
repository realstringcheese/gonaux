export function Logo({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-label="gonaux logo">
      <rect width="32" height="32" rx="8" fill="#24242c" />
      <rect x="0.5" y="0.5" width="31" height="31" rx="7.5" stroke="white" strokeOpacity="0.1" />
      {/* Angled 3.5mm Aux Plug */}
      <path
        d="M8.5 23.5L13 19M11.5 17.5L14.5 20.5L19.5 15.5L16.5 12.5L11.5 17.5Z"
        stroke="#f4f4f5"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M18 14L20.8 11.2"
        stroke="#f59e0b"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Sound Ripple Arcs */}
      <path
        d="M21 7.5C23.5 8.5 24.5 10.5 24.5 12.5"
        stroke="#f59e0b"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
      <path
        d="M23 5C26.2 6.5 27.5 9.3 27.5 12.5"
        stroke="#8b5cf6"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeOpacity="0.85"
      />
    </svg>
  );
}