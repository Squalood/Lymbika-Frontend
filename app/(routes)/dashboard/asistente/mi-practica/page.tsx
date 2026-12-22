import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, FileSignature, Globe, Stethoscope } from "lucide-react";
import { listarConsultas, resumenPractica } from "../consulta/acciones";
import { propuestasDelDia } from "../consulta/propuestas";
import ResumenPracticaVista from "../consulta/components/resumen-practica";
import { datosDelMedico } from "../medico/datos-medico";

export const metadata: Metadata = { title: "Mi práctica | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Mi práctica (Lymbika OS): sustituye la membresía de pacientes que veía el médico. Cómo va su
 * práctica con cifras reales, ideas para crecer sacadas de sus datos y su clínica digital
 * (perfil público, datos de recetas y documentos). Lo que aún no se puede editar aquí lo dice.
 */
export default async function MiPracticaPage() {
  const [m, resumen, lista] = await Promise.all([datosDelMedico(), resumenPractica(), listarConsultas()]);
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
          <h1 className="truncate text-2xl font-extrabold tracking-tight text-[#102443]">{m.nombre}</h1>
          <p className="truncate text-sm text-slate-500">{[m.especialidad, m.porCita ? "Consulta por cita" : null].filter(Boolean).join(" · ") || "Médico de la red Lymbika"}</p>
        </div>
      </header>

      <section aria-labelledby="como-vas">
        <h2 id="como-vas" className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Cómo va tu práctica</h2>
        <ResumenPracticaVista resumen={r} />
      </section>

      {crecer.length > 0 && (
        <section aria-labelledby="crecer">
          <h2 id="crecer" className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Para crecer</h2>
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
        <h2 id="clinica" className="mb-2 px-1 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">Tu clínica digital</h2>
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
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
            <Link href="/dashboard/asistente/consulta?membrete=1" className={fila}>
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
          <li className="px-4 py-3.5">
            <b className="block text-sm text-[#102443]">Servicios, procedimientos y tarifas</b>
            <span className="block text-xs text-slate-500">Hoy los publica tu coordinador de Lymbika en tu perfil y en las páginas de la red. Editarlos desde aquí es lo siguiente que conectamos.</span>
          </li>
        </ul>
      </section>
    </div>
  );
}
