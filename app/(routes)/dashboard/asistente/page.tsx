import type { Metadata } from "next";
import { Suspense, type ComponentProps } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { vistaMedico } from "./medico/vista";
import {
  cargarBandeja,
  cargarMiTrabajo,
  cargarPanelHoy,
} from "@/app/data/services/operacion-service";
import { getUserMeLoader } from "@/app/data/services/get-user-me-loader";
import { hoyEnJuarez } from "@/lib/case/operations";
import Asistente from "./components/asistente";
import CargandoMiTrabajo from "./components/cargando-mi-trabajo";
import { COOKIE_VISTA } from "./components/pestanas-principales";

export const metadata: Metadata = {
  title: "Mi trabajo | Lymbika",
  robots: { index: false, follow: false },
  alternates: { canonical: "/dashboard/asistente" },
};

// El panel "Hoy" es por usuario y cambia todo el día.
export const dynamic = "force-dynamic";

/** `?caso=<documentId>` abre ese caso; con `&coordinar=1`, el especialista entra directo a «Coordinar este caso». */
export default async function AsistentePage({
  searchParams,
}: {
  searchParams: Promise<{ caso?: string; coordinar?: string; ia?: string; empezar?: string }>;
}) {
  const q = await searchParams;
  const trabajoInicial = (await cookies()).get(COOKIE_VISTA)?.value === "trabajo";
  const caso =
    typeof q.caso === "string" && /^[a-z0-9]{20,32}$/.test(q.caso)
      ? q.caso
      : null;
  // El doctor de la red no trabaja en el asistente: a su Consultorio, o a su paciente si el enlace trae uno.
  if ((await vistaMedico()).activa) redirect(caso ? `/dashboard/asistente/pacientes?caso=${caso}${q.coordinar === "1" ? "&coordinar=1" : ""}` : "/dashboard/asistente/inicio");
  return (
    <Suspense fallback={<CargandoMiTrabajo trabajo={trabajoInicial} />}>
      <MiTrabajoConDatos
        casoInicial={caso}
        coordinarInicial={Boolean(caso && q.coordinar === "1")}
        iaInicial={q.ia === "1" || q.empezar === "1" || q.empezar === "semana"}
        empezarInicial={q.empezar === "semana" ? "semana" : q.empezar === "1" ? "dia" : null}
        trabajoInicial={trabajoInicial}
      />
    </Suspense>
  );
}

type DeLaUrl = Pick<ComponentProps<typeof Asistente>, "casoInicial" | "coordinarInicial" | "iaInicial" | "empezarInicial" | "trabajoInicial">;

/** Lo que tarda (pendientes, tareas, equipo): llega detrás del skeleton, con la barra ya en pantalla. */
async function MiTrabajoConDatos(deLaUrl: DeLaUrl) {
  const [panel, bandeja, yo, trabajo] = await Promise.all([
    cargarPanelHoy(),
    cargarBandeja().catch(() => null),
    getUserMeLoader(),
    cargarMiTrabajo(),
  ]);
  const persona = panel?.persona;
  // Botón "Facturas y pagos pendientes": solo para quien ve lo confidencial y atiende administración.
  const administracion = Boolean(
    persona?.veConfidencial && persona.areas.includes("administracion"),
  );
  // La conversación se guarda por id del usuario de la sesión (C11); sin id no se guarda.
  const usuarioId =
    yo.ok && typeof yo.data?.id === "number" ? yo.data.id : null;
  return (
    <Asistente
      hoyInicial={panel}
      bandejaInicial={bandeja}
      hoy={panel?.fecha ?? hoyEnJuarez()}
      administracion={administracion}
      usuarioId={usuarioId}
      miTrabajo={trabajo}
      {...deLaUrl}
    />
  );
}
