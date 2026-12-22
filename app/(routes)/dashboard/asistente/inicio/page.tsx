import type { Metadata } from "next";
import { hoyEnJuarez } from "@/lib/case/operations";
import { casosDelMedico, listarConsultas } from "../consulta/acciones";
import { datosDelMedico, redLymbika, saludo } from "../medico/datos-medico";
import InicioMedico from "../medico/inicio-medico";

export const metadata: Metadata = { title: "Inicio | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Inicio del médico (Lymbika OS): qué necesita resolver, su día, lo que pide su atención, lo que Lymbika resuelve por él y su red. */
export default async function InicioPage() {
  const [m, lista, casos, red] = await Promise.all([datosDelMedico(), listarConsultas(), casosDelMedico(), redLymbika()]);
  const farmacia = m.datos?.farmacias.find((f) => f.documentId === m.datos?.farmaciaPorOmision) ?? null;
  return (
    <InicioMedico
      saludo={saludo()}
      nombre={m.nombre}
      porCita={m.porCita}
      hoy={hoyEnJuarez()}
      consultas={lista.ok ? lista.data : []}
      dia={m.practica?.dia ?? null}
      citasPorCita={m.practica?.porCita ?? null}
      casos={casos.ok ? casos.data : []}
      errorCasos={casos.ok ? null : casos.error}
      red={red}
      farmacia={farmacia ? { id: farmacia.documentId, nombre: farmacia.nombre } : null}
      especialidad={m.especialidad}
    />
  );
}
