"use client";

import { useEffect, useState } from "react";
import { Timer } from "lucide-react";

/** Cronómetro discreto: cuánto lleva la consulta. */
export default function Cronometro({ desde }: { desde: number }) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setAhora(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const s = Math.max(0, Math.floor((ahora - desde) / 1000));
  return (
    <span className="inline-flex items-center gap-1 text-[13px] tabular-nums text-slate-500" aria-label={`Lleva ${Math.floor(s / 60)} minutos`}>
      <Timer className="h-3.5 w-3.5" aria-hidden /> {Math.floor(s / 60)}:{String(s % 60).padStart(2, "0")}
    </span>
  );
}
