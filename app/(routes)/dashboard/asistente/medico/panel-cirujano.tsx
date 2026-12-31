import Link from "next/link";
import { ChevronRight, Hospital, Package, Scissors } from "lucide-react";
import { COLOR } from "./marca";
import { proximaCirugia, rutaCirugia, type CirugiaMedico } from "./cirugias-medico";

/**
 * Inicio del cirujano (28-dic-2026, Dr. Parra: el Dr. Guinto veía el Inicio del general con un
 * botón distinto). En la primera pantalla de 390 px, sin bajar: su próxima cirugía (paciente,
 * hospital, fecha, qué falta y quién lo tiene), «Preparar cirugía» y «Armar paquete», y lo que
 * espera su decisión. Desde el 30-dic-2026 va debajo de su siguiente consulta y la caja («la
 * consulta es la base, la cirugía es herramienta», Dr. Parra). Sin cirugías: cómo armar el primer paquete en un toque. Todo sale de lo que
 * ya trae Inicio (casos y vistas del paquete); nada nuevo de Strapi.
 */

export const RUTA_PREPARAR = "/dashboard/asistente/paquetes/preparar";
export const RUTA_PAQUETES = "/dashboard/asistente/paquetes";

const FECHA = new Intl.DateTimeFormat("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
const fecha = (d: string) => FECHA.format(new Date(`${d}T12:00:00Z`)).replace(/\./g, "");

export type Decision = { texto: string; href: string };

/** Lo que espera su decisión, leído de sus cirugías (sin IA). */
export function decisionesDeCirugias(cirugias: CirugiaMedico[]): Decision[] {
  const d: Decision[] = [];
  for (const c of cirugias) {
    if (c.porConfirmar) d.push({ texto: `¿Se realizó la cirugía de ${c.paciente}?`, href: rutaCirugia(c.caso) });
    else if (c.preparada && !c.autorizada && c.momento !== "posoperatorio") d.push({ texto: `Autorizar la cirugía de ${c.paciente}`, href: rutaCirugia(c.caso) });
  }
  return d;
}

export default function PanelCirujano({ cirugias, hoy, avisos }: { cirugias: CirugiaMedico[]; hoy: string; avisos: number }) {
  const proxima = proximaCirugia(cirugias, hoy);
  const decisiones = decisionesDeCirugias(cirugias);
  const boton = "inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-3 text-[15px] font-semibold transition active:scale-[0.98]";

  return (
    <section aria-label="Tus cirugías" className="space-y-3">
      {proxima ? (
        <Link href={rutaCirugia(proxima.caso)} className="block rounded-[1.4rem] bg-white p-4 ring-1 ring-slate-200/70 transition hover:ring-[#2459E8]/40">
          <span className="flex items-center justify-between text-[12px] font-semibold uppercase tracking-wide text-[#2459E8]">
            Tu próxima cirugía
            <ChevronRight className="h-4 w-4 text-slate-300" />
          </span>
          <span className="mt-1 block truncate text-[18px] font-semibold text-[#102443]">{proxima.paciente}</span>
          <span className="mt-0.5 flex items-center gap-1.5 truncate text-[14px] text-slate-600">
            <Hospital className="h-4 w-4 shrink-0 text-slate-400" />
            <span className="truncate">{[proxima.hospital ?? "Hospital por confirmar", proxima.fecha ? `${fecha(proxima.fecha)}${proxima.confirmada ? "" : " · por confirmar"}` : "sin fecha"].join(" · ")}</span>
          </span>
          {proxima.procedimiento && <span className="block truncate text-[13px] text-slate-500">{proxima.procedimiento}</span>}
          <span className="mt-3 block rounded-xl bg-[#F3F6FD] px-3 py-2 text-[14px] text-[#102443]">
            {proxima.faltan.length ? (
              <>
                <span className="font-semibold">Falta: </span>
                {proxima.faltan[0].nombre}
                <span className="text-slate-500"> · {proxima.faltan[0].quien ? `lo tiene ${proxima.faltan[0].quien}` : "sin responsable aún"}</span>
                {proxima.faltan.length > 1 && <span className="text-slate-500"> · y {proxima.faltan.length - 1} más</span>}
              </>
            ) : proxima.autorizada ? (
              "Autorizada: no falta nada"
            ) : proxima.preparada ? (
              "Todo listo: falta tu autorización"
            ) : (
              "En preparación"
            )}
          </span>
        </Link>
      ) : (
        <div className="rounded-[1.4rem] bg-white p-4 ring-1 ring-slate-200/70">
          <span className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#E9F0FF] text-[#2459E8]">
              <Package className="h-5 w-5" />
            </span>
            <span className="min-w-0">
              <span className="block text-[16px] font-semibold text-[#102443]">Arma tu primer paquete</span>
              <span className="block text-[13px] text-slate-500">Tu cirugía, tus hospitales y tus honorarios. Lymbika pone lo demás.</span>
            </span>
          </span>
        </div>
      )}

      <div className="flex gap-2">
        <Link href={RUTA_PREPARAR} className={`${boton} text-white`} style={{ background: COLOR.profundo }}>
          <Scissors className="h-5 w-5" /> Preparar cirugía
        </Link>
        <Link href={RUTA_PAQUETES} className={`${boton} ${proxima ? "bg-white text-[#102443] ring-1 ring-slate-200" : "text-white"}`} style={proxima ? undefined : { background: COLOR.azul }}>
          <Package className="h-5 w-5" /> Armar paquete
        </Link>
      </div>

      {(decisiones.length > 0 || avisos > 0) && (
        <div className="overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-slate-200/70">
          <p className="px-4 pt-3 text-[12px] font-semibold uppercase tracking-wide text-slate-500">Espera tu decisión</p>
          <ul className="divide-y divide-slate-100">
            {decisiones.slice(0, 2).map((x) => (
              <li key={x.texto}>
                <Link href={x.href} className="flex min-h-12 items-center gap-3 px-4 py-2.5 text-[15px] text-[#102443] hover:bg-slate-50">
                  <span aria-hidden className="h-2 w-2 shrink-0 rounded-full bg-[#c8f031] ring-2 ring-[#102443]/80" />
                  <span className="min-w-0 flex-1 truncate">{x.texto}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
                </Link>
              </li>
            ))}
            {(decisiones.length > 2 || avisos > 0) && (
              <li>
                <a href="#asistente" className="flex min-h-12 items-center px-4 py-2.5 text-[14px] font-semibold text-[#2459E8]">
                  {[decisiones.length > 2 ? `${decisiones.length - 2} más de tus cirugías` : null, avisos > 0 ? `${avisos} ${avisos === 1 ? "aviso" : "avisos"} de tu asistente` : null].filter(Boolean).join(" · ")}
                </a>
              </li>
            )}
          </ul>
        </div>
      )}
    </section>
  );
}
