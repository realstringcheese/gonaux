"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { FeedStream } from "../../components/FeedStream";

function FeedContent() {
  const params = useSearchParams();
  const filterParam = params.get("filter");
  const composeParam = params.get("compose") === "1";
  const postParam = params.get("post");

  const validFilter =
    filterParam === "poll" ||
    filterParam === "music" ||
    filterParam === "image" ||
    filterParam === "question" ||
    filterParam === "discussion"
      ? filterParam
      : "all";

  return (
    <FeedStream
      initialFilter={validFilter}
      initialCompose={composeParam}
      highlightPostId={postParam}
    />
  );
}

export default function FeedPage() {
  return (
    <Suspense fallback={<div className="py-12 text-center font-mono text-xs text-zinc-500">Loading feed...</div>}>
      <FeedContent />
    </Suspense>
  );
}