import { Suspense } from "react";
import type { Metadata } from "next";
import { hoyEnJuarez } from "@/lib/case/operations";
import { leerInicio, type ParteInicio } from "../consulta/acciones";
import { datosDelMedico, redLymbika, saludo } from "../medico/datos-medico";
import InicioMedico, { type RestoInicio } from "../medico/inicio-medico";
import CaratulaServidor from "../medico/cuenta/caratula-servidor";
import EsperaCaratula from "../medico/cuenta/espera";
import { perfilMedico } from "../medico/perfil-medico";
import { cirugiasDeVistas } from "../medico/cirugias-medico";
import type { DatosConsultorio, ResumenConsulta, ResumenPractica, PrimeraVezCuenta } from "../consulta/tipos";
import type { SituacionCaso } from "../medico/resuelve-lymbika";
import type { AvisosMedico } from "../medico/avisos-tipos";
import type { VistaCaso, Ficha } from "../paquetes/tipos";
import type { Clinica as ClinicaMedico } from "../medico/servicios-acciones";

export const metadata: Metadata = { title: "Inicio | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const parte = <T,>(x: ParteInicio<unknown> | undefined): { ok: true; data: T } | { ok: false; error: string } =>
  x && x.ok ? { ok: true, data: x.data as T } : { ok: false, error: x && !x.ok ? x.error : "No se pudo leer." };

/**
 * Inicio del médico (Lymbika OS). Velocidad (28-dic-2026, Dr. Parra: «lenta»): antes eran ~11
 * peticiones a Strapi más una por caso (26 por carga). Ahora lo de arriba sale de UNA lectura
 * (`/consultas/doctor/inicio?partes=hoy`) y se pinta de inmediato; lo de abajo (su mes, la primera
 * vez) llega con otra lectura en paralelo que no detiene la pantalla.
 *
 * Primera vez (27-dic-2026): sale sola solo a quien aún no tiene consultas; `?como=1` la abre siempre.
 */
export default async function InicioPage({ searchParams }: { searchParams: Promise<{ como?: string }> }) {
  const hoy = hoyEnJuarez();
  // Lo de abajo empieza ya, pero nadie lo espera: llega por streaming.
  const restoLeido = leerInicio("resto");
  const [{ como }, leido, red] = await Promise.all([searchParams, leerInicio("hoy"), redLymbika()]);
  const p = leido.ok ? leido.data : {};
  const datos = parte<DatosConsultorio>(p.membrete);
  const m = await datosDelMedico({ datos, practica: parte(p.practica) });
  const lista = parte<ResumenConsulta[]>(p.consultas);
  const casos = parte<SituacionCaso[]>(p.casos);
  const perfil = parte<{ perfil: Parameters<typeof perfilMedico>[0]; especialidad?: string | null }>(p.perfil);
  const avisos = parte<AvisosMedico>(p.avisos);
  const vistas = parte<Array<{ caso: string; vista: VistaCaso | null }>>(p.cirugias);
  const farmacia = m.datos?.farmacias.find((f) => f.documentId === m.datos?.farmaciaPorOmision) ?? null;
  const tipo = perfilMedico(perfil.ok ? perfil.data.perfil : null, m.especialidad);
  const cirugias = casos.ok && vistas.ok ? cirugiasDeVistas(casos.data, vistas.data, hoy) : [];

  const resto: Promise<RestoInicio> = restoLeido.then((r) => {
    const q = r.ok ? r.data : {};
    const c = parte<ClinicaMedico>(q.clinica);
    const pv = parte<PrimeraVezCuenta>(q.primeraVez);
    const paquetes = parte<Ficha[]>(q.paquetes);
    const resumen = parte<ResumenPractica>(q.resumen);
    const conHonorarios = Boolean(paquetes.ok && paquetes.data.some((x) => (x.honorarios ?? 0) > 0));
    return {
      mes: resumen.ok ? resumen.data.actual : null,
      pasos: {
        datos: Boolean(m.datos?.membrete.cedula?.trim()),
        servicios: tipo === "cirujano" ? conHonorarios : Boolean(c.ok && (c.data.precioConsulta != null || c.data.tarifas.some((t) => t.precio != null) || c.data.solicitudes.length > 0)),
        ejemplo: Boolean(pv.ok && pv.data.ejemplo?.probado),
      },
      // Si no se pudo leer, no se insiste: mejor no mostrarla sola que mostrarla a quien ya la saltó.
      primeraVezSaltada: pv.ok ? pv.data.saltada : true,
    };
  });

  return (
    <InicioMedico
      key={como === "1" ? `como-${Date.now()}` : "inicio"}
      // Solo cuando Strapi confirmó que es general: si falló la lectura, no se le cambia la pantalla a un cirujano.
      caratula={
        tipo === "general" && perfil.ok ? (
          <Suspense fallback={<EsperaCaratula />}>
            <CaratulaServidor nombre={m.nombre} slug={m.slug} practicaAbierta={Boolean(m.practica?.abierta)} />
          </Suspense>
        ) : null
      }
      saludo={saludo()}
      nombre={m.nombre}
      foto={m.foto}
      perfil={tipo}
      errorPerfil={perfil.ok ? null : perfil.error}
      porCita={m.porCita}
      hoy={hoy}
      consultas={lista.ok ? lista.data.filter((x) => !x.esEjemplo) : []}
      dia={m.practica?.dia ?? null}
      citasPorCita={m.practica?.porCita ?? null}
      casos={casos.ok ? casos.data : []}
      errorCasos={casos.ok ? null : casos.error}
      cirugias={cirugias}
      resto={resto}
      red={red}
      farmacia={farmacia ? { id: farmacia.documentId, nombre: farmacia.nombre } : null}
      // La especialidad con la que Strapi decidió su perfil (sus datos de receta a veces solo dicen la cédula).
      especialidad={(perfil.ok && perfil.data.especialidad) || m.especialidad}
      comoFunciona={como === "1"}
      avisos={avisos.ok ? avisos.data : null}
    />
  );
}
