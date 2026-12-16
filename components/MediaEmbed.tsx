export function MediaEmbed({ url }: { url?: string | null }) {
  if (!url) return null;
  const clean = url.trim();

  // Spotify
  if (clean.includes("open.spotify.com")) {
    const normalized = clean
      .replace(/open\.spotify\.com\/intl-[a-z-]+\//i, "open.spotify.com/")
      .replace("open.spotify.com/", "open.spotify.com/embed/")
      .split("?")[0];

    return (
      <iframe
        src={normalized}
        width="100%"
        height="152"
        allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
        loading="lazy"
        className="border border-[#f2ede4]/10 bg-black"
      />
    );
  }

  // YouTube
  const ytMatch = clean.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytMatch) {
    return (
      <div className="aspect-video w-full overflow-hidden border border-[#f2ede4]/10 bg-black">
        <iframe
          src={`https://www.youtube.com/embed/${ytMatch[1]}`}
          title="YouTube player"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
      </div>
    );
  }

  // SoundCloud
  if (clean.includes("soundcloud.com")) {
    return (
      <iframe
        width="100%"
        height="130"
        scrolling="no"
        allow="autoplay"
        src={`https://w.soundcloud.com/player/?url=${encodeURIComponent(
          clean
        )}&color=%23f2ede4&auto_play=false&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false`}
        className="border border-[#f2ede4]/10"
      />
    );
  }

  if (!clean.startsWith("https://") && !clean.startsWith("http://")) {
    return null;
  }

  return (
    <a
      href={clean}
      target="_blank"
      rel="noreferrer"
      className="inline-block text-xs text-sky-400 underline break-all"
    >
      {clean}
    </a>
  );
}