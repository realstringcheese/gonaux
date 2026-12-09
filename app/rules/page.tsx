export default function RulesPage() {
  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-4">
        <span className="text-xs font-semibold uppercase tracking-wide text-rose-400">
          Community Guidelines
        </span>
        <h1 className="text-2xl font-bold text-white mt-0.5">Rules &amp; DMCA</h1>
      </div>

      <div className="surface-card p-6 space-y-4 text-sm text-zinc-300 leading-relaxed">
        <h2 className="text-base font-bold text-white">Community Rules</h2>
        <ul className="space-y-2 list-disc pl-5 text-xs sm:text-sm">
          <li>Respect everyone in Community Chat and comments—zero hate speech, doxxing, or spam.</li>
          <li>Only upload original beats or tracks you have permission to share in Self-Promo.</li>
          <li>Do not impersonate artists, admins, or other community members.</li>
          <li>Keep fan folder links clean and accurately labeled (no malware or fake links).</li>
        </ul>
      </div>

      <div className="surface-card p-6 space-y-3 text-sm text-zinc-300 leading-relaxed">
        <h2 className="text-base font-bold text-white">DMCA &amp; Copyright Policy</h2>
        <p className="text-xs sm:text-sm text-zinc-400">
          gonaux is a community hub for music discussion, polls, and original creator audio. External
          folder links are shared for archival/educational reference; no copyrighted commercial
          recordings are hosted directly on our servers.
        </p>
        <p className="text-xs sm:text-sm text-zinc-400">
          If you are a copyright owner or authorized agent and believe a user-submitted link or
          upload infringes your work, contact an administrator on the site or email{" "}
          <span className="text-white font-semibold">gonaux.official@gmail.com</span> and it will be
          removed promptly.
        </p>
      </div>
    </div>
  );
}