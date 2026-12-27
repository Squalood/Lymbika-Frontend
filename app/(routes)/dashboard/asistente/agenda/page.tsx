import type { Metadata } from "next";
import Link from "next/link";
import ConsultaPorCita from "../consulta/components/consulta-por-cita";
import ModoPractica from "../consulta/components/modo-practica";
import { listarCitas } from "../citas/acciones";
import ListaCitas from "../citas/lista-citas";
import { datosDelMedico } from "../medico/datos-medico";
import { hoyEnJuarez } from "@/lib/case/operations";
import { casosDelMedico } from "../consulta/acciones";
import { cirugiasDelMedico } from "../medico/cirugias-medico";
import { LoQueViene } from "../medico/seguimiento-medico";

export const metadata: Metadata = { title: "Agenda | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Agenda del médico (Lymbika OS): aquí vive lo que antes ocupaba la parte de arriba del
 * consultorio. El médico «al momento» abre y cierra su práctica; el «por cita» ve sus
 * valoraciones y su camino a la cirugía. El consultorio queda solo para atender.
 */
export default async function AgendaPage() {
  const hoy = hoyEnJuarez();
  const [m, citas, casos] = await Promise.all([datosDelMedico(), listarCitas({ vista: "agenda" }), casosDelMedico()]);
  const cirugias = casos.ok ? await cirugiasDelMedico(casos.data, hoy) : [];
  if (!m.practicaOk || !m.datos) {
    return (
      <div className="mx-auto max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <p className="font-bold text-[#102443]">Tu agenda aparece al ligar tu usuario a tu ficha de doctor</p>
        <p className="mt-1 text-sm text-slate-500">Pídelo a tu coordinador de Lymbika.</p>
        <Link href="/dashboard/asistente/inicio" className="mt-3 inline-block text-sm font-semibold text-[#2459E8]">Volver a Inicio</Link>
      </div>
    );
  }
  const lugar = m.datos.farmacias.find((f) => f.documentId === m.datos!.farmaciaPorOmision)?.nombre ?? (m.especialidad || "Tu consultorio");
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="px-1 text-[1.6rem] font-semibold tracking-tight text-[#102443] sm:text-[1.9rem]">Agenda</h1>
      {/* Lo que viene (27-dic-2026): citas, cirugías y revisiones juntas, de hoy en adelante. */}
      <LoQueViene citas={[...(m.practica?.dia?.citas ?? []), ...(m.practica?.porCita?.proximas ?? [])]} cirugias={cirugias} casos={casos.ok ? casos.data : []} hoy={hoy} porCita={m.porCita} />
      {m.porCita && m.practica?.porCita ? (
        <ConsultaPorCita
          nombre={m.nombre}
          foto={m.foto}
          lugar={[m.especialidad, m.datos.membrete.direccion].filter(Boolean).join(" · ") || lugar}
          slug={m.slug}
          abiertaInicial={m.practica.abierta}
          porCita={m.practica.porCita}
        />
      ) : (
        <ModoPractica inicial={m.practica} nombre={m.nombre} foto={m.foto} enPagina={m.enPagina} lugar={lugar} />
      )}
      {/* Las del agendador de su perfil público; solo si tiene agenda en línea o alguna cita. */}
      {citas.ok && (citas.citas.length > 0 || citas.meta.doctores.length > 0) && (
        <section aria-labelledby="citas-pagina" className="space-y-3 pt-2">
          <h2 id="citas-pagina" className="px-1 text-xl font-semibold text-[#102443]">Citas de tu página</h2>
          {citas.citas.length ? (
            <ListaCitas iniciales={citas.citas} medico />
          ) : (
            <p className="rounded-2xl bg-white p-5 text-sm text-slate-600 ring-1 ring-[#DCE6FA]">Sin citas próximas. Aquí salen cuando un paciente aparta en tu perfil.</p>
          )}
        </section>
      )}
      {!citas.ok && <p role="alert" className="px-1 text-sm text-slate-600">No pudimos cargar las citas de tu página. {citas.error}</p>}
    </div>
  );
}
