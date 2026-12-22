"use client";

import { useState } from "react";
import Image from "next/image";
import GalleryModal from "@/components/gallery-modal";
import DoctorVideos from "./doctor-videos";
import Seccion from "./seccion";

type Props = {
  nombre: string;
  fotos: { id: number; url: string; name?: string }[];
  videos: { id: number; videoID: string }[];
};

const VISIBLES = 8;

export default function DoctorGallery({ nombre, fotos, videos }: Props) {
  const [abierta, setAbierta] = useState<number | null>(null);
  if (fotos.length === 0 && videos.length === 0) return null;
  const ocultas = fotos.length - VISIBLES;

  return (
    <Seccion id="galeria" kicker="Galería" titulo={fotos.length > 0 ? "Fotos y videos" : "Videos"}>
      {fotos.length > 0 && (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {fotos.slice(0, VISIBLES).map((f, i) => (
            <li key={f.id}>
              <button
                type="button"
                aria-label={`Ver foto ${i + 1} de ${fotos.length}`}
                onClick={() => setAbierta(i)}
                className="group relative block aspect-square w-full overflow-hidden rounded-2xl bg-slate-100"
              >
                <Image
                  src={f.url}
                  alt={`${nombre}, foto ${i + 1}`}
                  fill
                  sizes="(min-width: 640px) 240px, 50vw"
                  className="object-cover transition duration-300 group-hover:scale-105"
                />
                {i === VISIBLES - 1 && ocultas > 0 && (
                  <span className="absolute inset-0 flex items-center justify-center bg-navy/60 text-xl font-bold text-white">
                    +{ocultas}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
      {videos.length > 0 && (
        <div className={fotos.length > 0 ? "mt-5" : ""}>
          <DoctorVideos videos={videos} doctorName={nombre} />
        </div>
      )}
      {abierta !== null && <GalleryModal images={fotos} startIndex={abierta} onClose={() => setAbierta(null)} />}
    </Seccion>
  );
}
