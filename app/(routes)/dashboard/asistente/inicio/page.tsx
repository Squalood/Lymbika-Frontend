import type { Metadata } from "next";
import { hoyEnJuarez } from "@/lib/case/operations";
import { casosDelMedico, leerPrimeraVez, listarConsultas } from "../consulta/acciones";
import { datosDelMedico, saludo } from "../medico/datos-medico";
import { leerClinica } from "../medico/servicios-acciones";
import InicioMedico from "../medico/inicio-medico";

export const metadata: Metadata = { title: "Inicio | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Inicio del médico: tres acciones, «Lo que sigue» y la primera vez. Todo el avance de la primera
 * vez sale de su cuenta: cédula, servicios u honorarios, su consulta de EJEMPLO y si la saltó.
 * La consulta de EJEMPLO no entra a «Lo que sigue» ni a la lista de pacientes.
 */
export default async function InicioPage({ searchParams }: { searchParams: Promise<{ como?: string }> }) {
  const [{ como }, m, lista, casos, clinica, primeraVez] = await Promise.all([searchParams, datosDelMedico(), listarConsultas(), casosDelMedico(), leerClinica(), leerPrimeraVez()]);
  const c = clinica.ok ? clinica.data : null;
  const pv = primeraVez.ok ? primeraVez.data : null;
  return (
    <InicioMedico
      key={como === "1" ? "como" : "inicio"}
      saludo={saludo()}
      nombre={m.nombre}
      porCita={m.porCita}
      hoy={hoyEnJuarez()}
      consultas={lista.ok ? lista.data.filter((x) => !x.esEjemplo) : []}
      dia={m.practica?.dia ?? null}
      citasPorCita={m.practica?.porCita ?? null}
      casos={casos.ok ? casos.data : []}
      errorCasos={casos.ok ? null : casos.error}
      especialidad={m.especialidad}
      pasos={{
        datos: Boolean(m.datos?.membrete.cedula?.trim()),
        servicios: Boolean(c && (c.precioConsulta != null || c.tarifas.some((t) => t.precio != null) || c.solicitudes.length > 0)),
        ejemplo: Boolean(pv?.ejemplo?.probado),
      }}
      // Si no se pudo leer, no se insiste: mejor no mostrarla sola que mostrarla a quien ya la saltó.
      primeraVezSaltada={pv ? pv.saltada : true}
      comoFunciona={como === "1"}
    />
  );
}
