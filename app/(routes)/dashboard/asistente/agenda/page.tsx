import type { Metadata } from "next";
import Link from "next/link";
import ConsultaPorCita from "../consulta/components/consulta-por-cita";
import ModoPractica from "../consulta/components/modo-practica";
import { datosDelMedico } from "../medico/datos-medico";

export const metadata: Metadata = { title: "Agenda | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Agenda del médico (Lymbika OS): aquí vive lo que antes ocupaba la parte de arriba del
 * consultorio. El médico «al momento» abre y cierra su práctica; el «por cita» ve sus
 * valoraciones y su camino a la cirugía. El consultorio queda solo para atender.
 */
export default async function AgendaPage() {
  const m = await datosDelMedico();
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
    </div>
  );
}
