import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, ClipboardList, FileSignature, Globe, Stethoscope, Tags } from "lucide-react";
import { listarConsultas, resumenPractica } from "../consulta/acciones";
import { propuestasDelDia } from "../consulta/propuestas";
import ResumenPracticaVista from "../consulta/components/resumen-practica";
import { datosDelMedico } from "../medico/datos-medico";
import { miPerfil } from "../paquetes/acciones";

export const metadata: Metadata = { title: "Mi práctica | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Mi práctica (Lymbika OS): sustituye la membresía de pacientes que veía el médico. Cómo va su
 * práctica con cifras reales, ideas para crecer sacadas de sus datos y su clínica digital
 * (perfil público, datos de recetas, servicios, horario y tarifas).
 */
export default async function MiPracticaPage() {
  const [m, resumen, lista, perfil] = await Promise.all([datosDelMedico(), resumenPractica(), listarConsultas(), miPerfil()]);
  // Paquetes completos: solo el perfil cirujano (sale de su especialidad; dirección puede corregirlo).
  const cirujano = perfil.ok && perfil.data.perfil === "cirujano";
  const r = resumen.ok ? resumen.data : null;
  const pagina = m.slug ? `/doctor/${m.slug}` : null;
  const crecer = propuestasDelDia(r, lista.ok ? lista.data : [], pagina).filter((p) => p.clase === "comercial");
  const mb = m.datos?.membrete ?? {};
  const iniciales = m.nombre.replace(/^Dra?\.\s*/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  const fila = "flex items-center gap-3 px-4 py-3.5 hover:bg-slate-50";

  return (
    <div className="mx-auto max-w-3xl space-y-7">
      <header className="flex items-center gap-4 px-1">
        {m.foto ? (
          // eslint-disable-next-line @next/next/no-img-element -- foto del perfil público
          <img src={m.foto} alt="" className="h-16 w-16 rounded-full object-cover ring-4 ring-white" />
        ) : (
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-[#102443] text-xl font-bold text-white">{iniciales}</span>
        )}
        <div className="min-w-0">
          <h1 className="truncate text-[1.6rem] font-semibold tracking-tight text-[#102443] sm:text-[1.9rem]">{m.nombre}</h1>
          <p className="truncate text-sm text-slate-500">{[m.especialidad, m.porCita ? "Consulta por cita" : null].filter(Boolean).join(" · ") || "Médico de la red Lymbika"}</p>
        </div>
      </header>

      <section aria-labelledby="como-vas">
        <h2 id="como-vas" className="mb-2 px-1 text-[13px] font-semibold text-slate-500">Cómo va tu práctica</h2>
        <ResumenPracticaVista resumen={r} />
      </section>

      {crecer.length > 0 && (
        <section aria-labelledby="crecer">
          <h2 id="crecer" className="mb-2 px-1 text-[13px] font-semibold text-slate-500">Para crecer</h2>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {crecer.map((p) => (
              <li key={p.titulo}>
                <Link href={p.accion.tipo === "enlace" ? p.accion.href : "/dashboard/asistente/agenda"} className={fila}>
                  <span className="min-w-0 flex-1">
                    <b className="block text-sm text-[#102443]">{p.titulo}</b>
                    <span className="block text-xs text-slate-500">{p.detalle}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="clinica">
        <h2 id="clinica" className="mb-2 px-1 text-[13px] font-semibold text-slate-500">Tu clínica digital</h2>
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <li>
            <Link href="/for-doctors" className={fila}>
              <Tags className="size-5 text-primary" aria-hidden />
              <span className="flex-1 font-semibold">Membresías para médicos</span>
              <ChevronRight className="size-4 text-slate-400" aria-hidden />
            </Link>
          </li>
          {pagina && (
            <li>
              <Link href={pagina} className={fila}>
                <Globe className="h-5 w-5 shrink-0 text-[#2459E8]" />
                <span className="min-w-0 flex-1">
                  <b className="block text-sm text-[#102443]">Tu perfil público</b>
                  <span className="block truncate text-xs text-slate-500">lymbika.com{pagina}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>
            </li>
          )}
          <li>
            <Link href="/dashboard/asistente/mis-datos" className={fila}>
              <FileSignature className="h-5 w-5 shrink-0 text-[#2459E8]" />
              <span className="min-w-0 flex-1">
                <b className="block text-sm text-[#102443]">Datos para recetas y documentos</b>
                <span className="block truncate text-xs text-slate-500">{[mb.cedula ? `Céd. ${mb.cedula}` : null, mb.direccion, mb.telefono].filter(Boolean).join(" · ") || "Completa tu cédula, dirección y teléfono"}</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </Link>
          </li>
          <li>
            <Link href="/dashboard/asistente/agenda" className={fila}>
              <Stethoscope className="h-5 w-5 shrink-0 text-[#2459E8]" />
              <span className="min-w-0 flex-1">
                <b className="block text-sm text-[#102443]">{m.porCita ? "Tus valoraciones y cirugías" : "Tu práctica y tu registro"}</b>
                <span className="block text-xs text-slate-500">En Agenda</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </Link>
          </li>
          <li>
            <Link href="/dashboard/asistente/mi-practica/servicios" className={fila}>
              <Tags className="h-5 w-5 shrink-0 text-[#2459E8]" />
              <span className="min-w-0 flex-1">
                <b className="block text-sm text-[#102443]">Servicios, horario y tarifas</b>
                <span className="block truncate text-xs text-slate-500">Lo que ven tus pacientes: sobre ti, días, servicios y precios</span>
              </span>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </Link>
          </li>
          {cirujano && (
            <li>
              <Link href="/dashboard/asistente/paquetes" className={fila}>
                <ClipboardList className="h-5 w-5 shrink-0 text-[#2459E8]" />
                <span className="min-w-0 flex-1">
                  <b className="block text-sm text-[#102443]">Paquetes de cirugía</b>
                  <span className="block truncate text-xs text-slate-500">Hospitales, lo que siempre pides, honorarios y equipo</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
              </Link>
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
