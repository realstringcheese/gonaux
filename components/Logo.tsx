export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-label="gonaux logo">
      <defs>
        <linearGradient id="gonauxLeak" x1="6" y1="3" x2="30" y2="34" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#fb7185" />
          <stop offset="38%" stopColor="#c084fc" />
          <stop offset="72%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#bef264" />
        </linearGradient>
      </defs>

      {/* Melting / Leaking File Silhouette */}
      <path
        d="M7 4.5C7 3.67 7.67 3 8.5 3H21L29 11V23C29 24.8 26.8 24.8 26.3 26.8C25.9 28.4 26.1 30.2 24.3 30.2C22.5 30.2 22.7 28 22.1 26.4C21.5 24.9 19.2 24.8 18.2 26C17.2 27.1 16.5 28.4 14.8 28.4C13.1 28.4 12.9 26.3 11.7 25.4C10.4 24.4 7 25.1 7 22.6V4.5Z"
        fill="#121216"
        stroke="url(#gonauxLeak)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />

      {/* Detached Leak Droplet */}
      <circle cx="24.3" cy="33.5" r="1.4" fill="#38bdf8" />

      {/* Folded File Corner */}
      <path
        d="M21 3V9.5C21 10.33 21.67 11 22.5 11H29"
        stroke="url(#gonauxLeak)"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Interior Soundwave Bars */}
      <path
        d="M12.5 19.5V15.5M16 21V13M19.5 19.5V14.5M23 18.5V16"
        stroke="#ffffff"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}