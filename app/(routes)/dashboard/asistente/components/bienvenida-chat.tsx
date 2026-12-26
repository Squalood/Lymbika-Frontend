import { Camera, FileText, Paperclip } from "lucide-react";
import { cn } from "@/lib/utils";
import { type Accion } from "./acciones-rapidas";

/**
 * Chat vacío, «¿Cómo te asisto hoy?» (dic-2026, Dr. Parra: «el oscuro no me
 * gusta, más animoso; título cálido; varias opciones; subir documentos»).
 * Fondo claro, seis opciones grandes con su color y la tarjeta para subir una
 * foto o PDF. Los colores salen de la marca (azul, verdeazul y lima) más
 * naranja, verde y violeta para distinguir las opciones; el texto siempre va
 * en navy sobre blanco para que se lea.
 */

const FICHAS = [
  "bg-[#2F6BFF] text-white",
  "bg-[#25D366] text-white",
  "bg-[#5FB0C9] text-white",
  "bg-[#D7F53B] text-navy",
  "bg-[#FF8A3D] text-white",
  "bg-[#7A5CFA] text-white",
];

function saludo(): string {
  const h = Number(new Intl.DateTimeFormat("es-MX", { hour: "numeric", hour12: false, timeZone: "America/Ciudad_Juarez" }).format(new Date()));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

export default function BienvenidaChat({
  nombre,
  opciones,
  deshabilitado,
  onAccion,
  onDocumento,
  amplio = false,
  prioridad,
}: {
  nombre: string | null;
  /** Las seis opciones grandes (`opcionesInicio`). */
  opciones: Accion[];
  deshabilitado: boolean;
  onAccion: (a: Accion) => void;
  /** Abre «Subir documento» (foto o PDF al caso). */
  onDocumento: () => void;
  /** Pantalla completa (Lymbika IA): más aire y opciones en tres columnas. */
  amplio?: boolean;
  prioridad?: React.ReactNode;
}) {
  return (
    <div className={cn("mx-auto w-full max-w-3xl px-1 pb-2", amplio && !prioridad ? "pt-[5vh]" : "pt-2", "motion-safe:animate-in motion-safe:fade-in-0")}>
      <span className="inline-flex rounded-full bg-[#E6EEFF] px-3 py-1 text-[13px] font-bold text-[#1F4FD1]">
        {saludo()}
        {nombre ? `, ${nombre}` : ""}
      </span>
      {prioridad ?? <>
      <h3 className={cn("mt-2 font-extrabold tracking-tight text-navy", amplio ? "text-3xl sm:text-4xl" : "text-[28px] leading-tight")}>¿Cómo te asisto hoy?</h3>
      <p className="mt-1 max-w-xl text-[15px] leading-snug text-slate-600">Elige una opción o escríbeme como a un compañero. Nada se guarda hasta que tú lo apruebas.</p>
      </>}

      <div className={cn("mt-5 grid grid-cols-2 gap-2.5", amplio && "sm:grid-cols-3")}>
        {opciones.slice(0, 6).map((a, i) => (
          <button
            key={a.etiqueta}
            type="button"
            onClick={() => onAccion(a)}
            disabled={deshabilitado && !a.plantilla}
            style={{ animationDelay: `${80 + i * 50}ms` }}
            className="flex min-h-[84px] flex-col items-start gap-2 rounded-[18px] bg-white p-3 text-left shadow-sm ring-1 ring-[#E3EAF7] transition hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] active:scale-[0.98] disabled:opacity-50 motion-safe:animate-in motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-2 motion-safe:fill-mode-both"
          >
            <span className={cn("grid h-9 w-9 place-items-center rounded-xl", FICHAS[i % FICHAS.length])} aria-hidden>
              <a.icono className="h-[19px] w-[19px]" />
            </span>
            <span className="text-[15px] font-bold leading-tight text-navy">{a.etiqueta}</span>
            <span className="text-[12.5px] leading-snug text-slate-600">{a.descripcion}</span>
          </button>
        ))}
      </div>

      <div className="mt-3 rounded-[20px] border-2 border-dashed border-[#9DB8FF] bg-white p-4">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-[#E6EEFF] text-[#2F6BFF]" aria-hidden>
            <FileText className="h-5 w-5" />
          </span>
          <div>
            <p className="text-base font-bold text-navy">Sube un documento</p>
            <p className="text-[13.5px] leading-snug text-slate-600">Foto o PDF de una receta, estudio, comprobante o documento: lo guardo en el caso del paciente.</p>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={onDocumento} className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#2F6BFF] text-[15px] font-bold text-white transition hover:bg-[#245AE0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF] focus-visible:ring-offset-2">
            <Camera className="h-[18px] w-[18px]" aria-hidden /> Tomar foto
          </button>
          <button type="button" onClick={onDocumento} className="flex h-11 items-center justify-center gap-2 rounded-2xl bg-[#EEF3FF] text-[15px] font-bold text-[#1F4FD1] transition hover:bg-[#E0E9FF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]">
            <Paperclip className="h-[18px] w-[18px]" aria-hidden /> Elegir archivo
          </button>
        </div>
      </div>
    </div>
  );
}
