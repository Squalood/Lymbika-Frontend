"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { Play } from "lucide-react";
import type { Video } from "@/components/video-carousel";

const VideoCarousel = dynamic(() => import("@/components/video-carousel"), { ssr: false });

/** Los reproductores de YouTube y TikTok se montan hasta que el paciente los pide. */
export default function VideosEspecialistas({ titulo, videos }: { titulo: string; videos: Video[] }) {
  const [abierto, setAbierto] = useState(false);
  if (abierto) return <VideoCarousel videos={videos} />;
  return (
    <button type="button" onClick={() => setAbierto(true)} className="mt-6 flex min-h-14 w-full items-center gap-3 rounded-2xl border px-4 text-left font-semibold text-navy hover:border-primary sm:w-auto">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white"><Play className="h-4 w-4 fill-current" aria-hidden /></span>
      {titulo} · {videos.length} videos
    </button>
  );
}
