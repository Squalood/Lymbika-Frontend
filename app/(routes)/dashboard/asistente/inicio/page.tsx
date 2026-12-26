import type { Metadata } from "next";
import { hoyEnJuarez } from "@/lib/case/operations";
import { casosDelMedico, listarConsultas } from "../consulta/acciones";
import { datosDelMedico, saludo } from "../medico/datos-medico";
import { leerClinica } from "../medico/servicios-acciones";
import InicioMedico from "../medico/inicio-medico";

export const metadata: Metadata = { title: "Inicio | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Inicio del médico: tres acciones, «Lo que sigue» y la primera vez. Los pasos de la primera
 * vez salen de su cuenta: cédula en sus datos de receta y servicios u honorarios capturados.
 */
export default async function InicioPage({ searchParams }: { searchParams: Promise<{ como?: string }> }) {
  const [{ como }, m, lista, casos, clinica] = await Promise.all([searchParams, datosDelMedico(), listarConsultas(), casosDelMedico(), leerClinica()]);
  const c = clinica.ok ? clinica.data : null;
  return (
    <InicioMedico
      key={como === "1" ? "como" : "inicio"}
      saludo={saludo()}
      nombre={m.nombre}
      porCita={m.porCita}
      hoy={hoyEnJuarez()}
      consultas={lista.ok ? lista.data : []}
      dia={m.practica?.dia ?? null}
      citasPorCita={m.practica?.porCita ?? null}
      casos={casos.ok ? casos.data : []}
      errorCasos={casos.ok ? null : casos.error}
      especialidad={m.especialidad}
      pasos={{
        datos: Boolean(m.datos?.membrete.cedula?.trim()),
        servicios: Boolean(c && (c.precioConsulta != null || c.tarifas.some((t) => t.precio != null) || c.solicitudes.length > 0)),
        ejemplo: null,
      }}
      cuenta={m.slug ?? m.nombre}
      comoFunciona={como === "1"}
    />
  );
}
