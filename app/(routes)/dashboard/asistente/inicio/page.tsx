import type { Metadata } from "next";
import { hoyEnJuarez } from "@/lib/case/operations";
import { casosDelMedico, leerPrimeraVez, listarConsultas, resumenPractica } from "../consulta/acciones";
import { leerClinica } from "../medico/servicios-acciones";
import { datosDelMedico, redLymbika, saludo } from "../medico/datos-medico";
import InicioMedico from "../medico/inicio-medico";
import { perfilMedico } from "../medico/perfil-medico";
import { cirugiasDelMedico } from "../medico/cirugias-medico";
import { miPerfil, misPaquetes } from "../paquetes/acciones";
import { leerAvisos } from "../medico/avisos-acciones";

export const metadata: Metadata = { title: "Inicio | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Inicio del médico (Lymbika OS): su carátula. Junta lo que ya existe: sus datos y práctica, sus
 * consultas, sus casos con el equipo, sus cirugías con paquete, su mes y su red.
 *
 * Primera vez (27-dic-2026): el avance sale de su cuenta (cédula; servicios, honorarios o un precio
 * en revisión; su consulta de EJEMPLO; si la saltó). Sale sola solo a quien aún no tiene consultas;
 * `?como=1` («¿Cómo funciona?») la abre siempre. La consulta de EJEMPLO no cuenta en Inicio.
 */
export default async function InicioPage({ searchParams }: { searchParams: Promise<{ como?: string }> }) {
  const hoy = hoyEnJuarez();
  const [{ como }, m, lista, casos, red, perfil, resumen, clinica, primeraVez, avisos] = await Promise.all([
    searchParams,
    datosDelMedico(),
    listarConsultas(),
    casosDelMedico(),
    redLymbika(),
    miPerfil(),
    resumenPractica(),
    leerClinica(),
    leerPrimeraVez(),
    leerAvisos(),
  ]);
  const c = clinica.ok ? clinica.data : null;
  const pv = primeraVez.ok ? primeraVez.data : null;
  const farmacia = m.datos?.farmacias.find((f) => f.documentId === m.datos?.farmaciaPorOmision) ?? null;
  const tipo = perfilMedico(perfil.ok ? perfil.data.perfil : null, m.especialidad);
  const [cirugias, paquetes] = await Promise.all([
    casos.ok ? cirugiasDelMedico(casos.data, hoy) : [],
    tipo === "cirujano" ? misPaquetes() : null,
  ]);
  // El cirujano cobra por cirugía: el paso 2 cuenta con sus honorarios, no con el precio de consulta.
  const conHonorarios = Boolean(paquetes?.ok && paquetes.data.some((p) => (p.honorarios ?? 0) > 0));
  return (
    <InicioMedico
      key={como === "1" ? `como-${Date.now()}` : "inicio"}
      saludo={saludo()}
      nombre={m.nombre}
      foto={m.foto}
      perfil={tipo}
      porCita={m.porCita}
      hoy={hoy}
      consultas={lista.ok ? lista.data.filter((x) => !x.esEjemplo) : []}
      dia={m.practica?.dia ?? null}
      citasPorCita={m.practica?.porCita ?? null}
      casos={casos.ok ? casos.data : []}
      errorCasos={casos.ok ? null : casos.error}
      cirugias={cirugias}
      mes={resumen.ok ? resumen.data.actual : null}
      red={red}
      farmacia={farmacia ? { id: farmacia.documentId, nombre: farmacia.nombre } : null}
      especialidad={m.especialidad}
      pasos={{
        datos: Boolean(m.datos?.membrete.cedula?.trim()),
        servicios: tipo === "cirujano" ? conHonorarios : Boolean(c && (c.precioConsulta != null || c.tarifas.some((t) => t.precio != null) || c.solicitudes.length > 0)),
        ejemplo: Boolean(pv?.ejemplo?.probado),
      }}
      // Si no se pudo leer, no se insiste: mejor no mostrarla sola que mostrarla a quien ya la saltó.
      primeraVezSaltada={pv ? pv.saltada : true}
      comoFunciona={como === "1"}
      avisos={avisos.ok ? avisos.data : null}
    />
  );
}
