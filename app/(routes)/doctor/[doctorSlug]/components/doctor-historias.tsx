"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { Historia } from "@/lib/doctor-perfil";
import BotonCita, { type DatosCita } from "./boton-cita";
import { BOTON_LIMA } from "./estilos";

type Posicion = { historia: number; cuadro: number };

/** Historias del médico: círculos que abren un visor con cuadros de foto, video o texto. */
export default function DoctorHistorias({ historias, cita }: { historias: Historia[]; cita: DatosCita }) {
  const [pos, setPos] = useState<Posicion | null>(null);
  if (historias.length === 0) return null;

  return (
    <section aria-label="Historias" className="pt-6">
      <ul className="flex gap-4 overflow-x-auto px-5 pb-1 [scrollbar-width:none] sm:gap-6 sm:px-0">
        {historias.map((h, i) => (
          <li key={h.id} className="shrink-0">
            <button
              type="button"
              className="flex w-20 flex-col items-center gap-1.5 text-navy"
              onClick={() => setPos({ historia: i, cuadro: 0 })}
            >
              <span className="block rounded-full bg-gradient-to-tr from-[#0f9d8a] via-[#1553c0] to-[#c8f031] p-[3px]">
                <span className="relative block h-[4.25rem] w-[4.25rem] overflow-hidden rounded-full border-2 border-white bg-slate-100">
                  {h.miniatura && <Image src={h.miniatura} alt="" fill sizes="128px" className="object-cover" />}
                </span>
              </span>
              <span className="text-xs font-semibold">{h.titulo}</span>
            </button>
          </li>
        ))}
      </ul>
      {pos && <Visor historias={historias} cita={cita} pos={pos} setPos={setPos} />}
    </section>
  );
}

function Visor({
  historias,
  cita,
  pos,
  setPos,
}: {
  historias: Historia[];
  cita: DatosCita;
  pos: Posicion;
  setPos: (p: Posicion | null) => void;
}) {
  const [pausa, setPausa] = useState(false);
  const h = historias[pos.historia];
  const c = h.cuadros[pos.cuadro];

  // Los botones flotantes (WhatsApp) van por encima de todo; con esta clase se esconden.
  useEffect(() => {
    document.body.classList.add("booking-open");
    return () => document.body.classList.remove("booking-open");
  }, []);

  const siguiente = () => {
    if (pos.cuadro < h.cuadros.length - 1) setPos({ ...pos, cuadro: pos.cuadro + 1 });
    else if (pos.historia < historias.length - 1) setPos({ historia: pos.historia + 1, cuadro: 0 });
    else setPos(null);
  };
  const anterior = () => {
    if (pos.cuadro > 0) setPos({ ...pos, cuadro: pos.cuadro - 1 });
    else if (pos.historia > 0) setPos({ historia: pos.historia - 1, cuadro: 0 });
  };

  return (
    <DialogPrimitive.Root open onOpenChange={(abierto) => !abierto && setPos(null)}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-navy/95" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="fixed inset-0 z-50 mx-auto flex max-w-[440px] flex-col text-white outline-none"
          onKeyDown={(e) => {
            if (e.key === "ArrowRight") siguiente();
            if (e.key === "ArrowLeft") anterior();
          }}
        >
          {/* El avance lo marca el fin de la animación, no un temporizador: con movimiento
              reducido no hay animación y el paciente avanza a su ritmo. */}
          <style>{`
            @keyframes avance-historia{from{width:0}to{width:100%}}
            .avance-historia{animation:avance-historia 5s linear forwards}
            @media (prefers-reduced-motion:reduce){.avance-historia{animation:none;width:100%}}
          `}</style>
          <DialogPrimitive.Title className="sr-only">Historia: {h.titulo}</DialogPrimitive.Title>

          <div className="relative flex-1 overflow-hidden bg-navy">
            {c.video ? (
              <CuadroVideo key={`${pos.historia}-${pos.cuadro}`} src={c.video} poster={c.poster} alTerminar={siguiente} />
            ) : c.imagen ? (
              <Image src={c.imagen} alt="" fill sizes="440px" className="object-cover" />
            ) : null}
            {c.texto &&
              (c.video || c.imagen ? (
                <p className="absolute inset-x-0 bottom-0 bg-navy/80 px-5 py-5 text-lg font-semibold">{c.texto}</p>
              ) : (
                <p className="absolute inset-0 flex items-center bg-gradient-to-br from-[#0d3d9e] via-[#1553c0] to-[#0f7590] p-9 text-3xl font-extrabold leading-tight">
                  {c.texto}
                </p>
              ))}

            <div className="absolute inset-x-3 top-3 z-10 flex gap-1" aria-hidden>
              {h.cuadros.map((cuadro, i) => (
                <span key={`${pos.historia}-${i}`} className="h-1 flex-1 overflow-hidden rounded-full bg-white/35">
                  {(i < pos.cuadro || (i === pos.cuadro && cuadro.video)) && <span className="block h-full bg-white" />}
                  {i === pos.cuadro && !cuadro.video && (
                    <span
                      className="avance-historia block h-full bg-white"
                      style={{ animationPlayState: pausa ? "paused" : "running" }}
                      onAnimationEnd={siguiente}
                    />
                  )}
                </span>
              ))}
            </div>
            <p className="absolute left-4 top-7 z-10 rounded-full bg-navy/60 px-3 py-1 text-sm font-semibold">{h.titulo}</p>
            <button type="button" aria-label="Anterior" className="absolute bottom-20 left-0 top-20 w-1/3" onClick={anterior} />
            <button type="button" aria-label="Siguiente" className="absolute bottom-20 right-0 top-20 w-1/3" onClick={siguiente} />
            <DialogPrimitive.Close
              aria-label="Cerrar historia"
              className="absolute right-3 top-6 z-10 rounded-full bg-navy/60 p-2 hover:bg-navy"
            >
              <X className="h-6 w-6" aria-hidden />
            </DialogPrimitive.Close>
          </div>

          <div className="bg-navy p-4">
            <BotonCita cita={cita} motivo={h.motivo} className={`w-full ${BOTON_LIMA}`} onAbrir={() => setPausa(true)}>
              {h.boton}
            </BotonCita>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/** Arranca sin sonido (los navegadores bloquean el autoplay con audio) y ofrece activarlo. */
function CuadroVideo({ src, poster, alTerminar }: { src: string; poster?: string; alTerminar: () => void }) {
  const [silencio, setSilencio] = useState(true);
  return (
    <>
      <video
        src={src}
        poster={poster}
        autoPlay
        muted={silencio}
        playsInline
        className="absolute inset-0 h-full w-full object-cover"
        onEnded={alTerminar}
      />
      {silencio && (
        <button
          type="button"
          className="absolute bottom-4 left-4 z-10 rounded-full bg-navy/75 px-4 py-2 text-sm font-semibold"
          onClick={() => setSilencio(false)}
        >
          Activar sonido
        </button>
      )}
    </>
  );
}
