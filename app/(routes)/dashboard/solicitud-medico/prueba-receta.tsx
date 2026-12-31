"use client";

import { useState } from "react";
import { VistaHoja } from "@/app/(routes)/dashboard/asistente/consulta/components/hoja";
import type { Consulta } from "@/app/(routes)/dashboard/asistente/consulta/tipos";

/**
 * Mientras se verifica su cédula: una receta de EJEMPLO con sus datos, para que vea cómo queda.
 * Vive solo en su pantalla: no guarda nada, no imprime y no pide nada a Strapi.
 */
export default function PruebaReceta({ medico }: { medico: { nombre: string; cedula: string; especialidad: string | null } }) {
  const [diagnostico, setDiagnostico] = useState("Cefalea tensional");
  const [medicamento, setMedicamento] = useState("Paracetamol 500 mg");
  const [como, setComo] = useState("1 tableta cada 8 horas por 3 días");
  const consulta = {
    folio: "EJEMPLO",
    pacienteNombre: "Paciente de Ejemplo",
    pacienteEdad: "34 años",
    diagnostico,
    membrete: { nombre: medico.nombre, cedula: medico.cedula, especialidad: medico.especialidad ?? undefined },
    receta: medicamento.trim() ? [{ nombre: medicamento, frecuencia: como, cantidad: 1 }] : [],
  } as unknown as Consulta;
  const campo = "h-11 w-full rounded-xl border border-slate-300 px-3 text-[16px] text-[#102443] outline-none focus:border-[#2459E8]";
  return (
    <details className="rounded-2xl ring-1 ring-slate-200">
      <summary className="flex min-h-12 cursor-pointer items-center px-4 text-[15px] font-semibold text-[#2459E8]">Mientras tanto, prueba tu receta</summary>
      <div className="space-y-2 px-3 pb-3">
        <input aria-label="Diagnóstico" value={diagnostico} onChange={(e) => setDiagnostico(e.target.value)} maxLength={80} className={campo} />
        <input aria-label="Medicamento" value={medicamento} onChange={(e) => setMedicamento(e.target.value)} maxLength={60} className={campo} />
        <input aria-label="Cómo se toma" value={como} onChange={(e) => setComo(e.target.value)} maxLength={80} className={campo} />
        <div className="relative">
          <VistaHoja consulta={consulta} contenido={{ tipo: "receta" }} />
          {/* Su cédula aún no está verificada: ni en una captura debe pasar por receta real. */}
          <span aria-hidden className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="-rotate-[30deg] text-5xl font-black tracking-widest text-red-600/25">EJEMPLO</span>
          </span>
        </div>
        <p className="text-center text-xs text-slate-500">Es un ejemplo: no se guarda ni se puede usar con pacientes.</p>
      </div>
    </details>
  );
}
