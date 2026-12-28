"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { medir } from "@/lib/embudo";

/** Enlace al directorio; conserva la medición `acceso` · `especialistas` que ya tenía la home. */
export default function EnlaceDirectorio() {
  return (
    <Link href="/doctor-catalog" onClick={() => medir({ tipo: "acceso", destino: "especialistas" })} className="flex min-h-11 shrink-0 items-center gap-1 text-sm font-semibold text-primary hover:underline sm:text-base">
      Directorio <ArrowRight className="h-4 w-4" aria-hidden />
    </Link>
  );
}
