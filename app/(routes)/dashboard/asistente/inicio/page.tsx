import type { Metadata } from "next";
import { hoyEnJuarez } from "@/lib/case/operations";
import { casosDelMedico, listarConsultas, resumenPractica } from "../consulta/acciones";
import { datosDelMedico, redLymbika, saludo } from "../medico/datos-medico";
import InicioMedico from "../medico/inicio-medico";
import { perfilMedico } from "../medico/perfil-medico";
import { cirugiasDelMedico } from "../medico/cirugias-medico";
import { miPerfil } from "../paquetes/acciones";

export const metadata: Metadata = { title: "Inicio | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Inicio del médico (Lymbika OS): su carátula. Junta lo que ya existe: sus datos y práctica, sus
 * consultas, sus casos con el equipo, sus cirugías con paquete, su mes y su red. Nada nuevo en Strapi.
 */
export default async function InicioPage() {
  const hoy = hoyEnJuarez();
  const [m, lista, casos, red, perfil, resumen] = await Promise.all([datosDelMedico(), listarConsultas(), casosDelMedico(), redLymbika(), miPerfil(), resumenPractica()]);
  const farmacia = m.datos?.farmacias.find((f) => f.documentId === m.datos?.farmaciaPorOmision) ?? null;
  const cirugias = casos.ok ? await cirugiasDelMedico(casos.data, hoy) : [];
  return (
    <InicioMedico
      saludo={saludo()}
      nombre={m.nombre}
      foto={m.foto}
      perfil={perfilMedico(perfil.ok ? perfil.data.perfil : null, m.especialidad)}
      porCita={m.porCita}
      hoy={hoy}
      consultas={lista.ok ? lista.data : []}
      dia={m.practica?.dia ?? null}
      citasPorCita={m.practica?.porCita ?? null}
      casos={casos.ok ? casos.data : []}
      errorCasos={casos.ok ? null : casos.error}
      cirugias={cirugias}
      mes={resumen.ok ? resumen.data.actual : null}
      red={red}
      farmacia={farmacia ? { id: farmacia.documentId, nombre: farmacia.nombre } : null}
      especialidad={m.especialidad}
    />
  );
}
