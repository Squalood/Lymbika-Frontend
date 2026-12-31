"use client";

import { useState } from "react";
import { Archive, CalendarCheck, CalendarDays, ClipboardList, Compass, GraduationCap, HandCoins, History, PhoneForwarded, Stethoscope, Timer, UserCheck, Users, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { ConfiguracionOperacion, CorreoRutinas, DatosAprendizajes, DatosContexto, DatosSemana, RutinasCargadas } from "@/types/configuracion";
import SeccionAgendas from "./seccion-agendas";
import SeccionDoctores from "./seccion-doctores";
import SolicitudesMedico from "./solicitudes-medico";
import SeccionAsistentes from "./seccion-asistentes";
import SeccionEquipo from "./seccion-equipo";
import SeccionFunciones from "./seccion-funciones";
import SeccionRutinas from "./seccion-rutinas";
import SeccionTriage from "./seccion-triage";
import SeccionCitas from "./seccion-citas";
import SeccionAprendizajes from "./seccion-aprendizajes";
import SeccionContexto from "./seccion-contexto";
import SeccionSemana from "./seccion-semana";
import SeccionArchivar from "./seccion-archivar";
import SeccionAcuerdos from "./seccion-acuerdos";
import { fechaHoraJuarez } from "./campos";

type Pestana = "contexto" | "semana" | "equipo" | "doctores" | "funciones" | "agendas" | "citas" | "triage" | "rutinas" | "aprendizajes" | "archivar" | "bitacora" | "acuerdos";

const PESTANAS: Array<{ id: Pestana; etiqueta: string; icono: LucideIcon }> = [
  // Qué construye la empresa y por qué: lo leen el asistente y el planeador.
  { id: "contexto", etiqueta: "Contexto de empresa", icono: Compass },
  // Reparto del lunes y propuestas del viernes (planeador).
  { id: "semana", etiqueta: "Semana", icono: CalendarCheck },
  { id: "equipo", etiqueta: "Equipo", icono: Users },
  // Liga la cuenta del doctor a su ficha: sin eso el sistema no lo reconoce como doctor.
  { id: "doctores", etiqueta: "Doctores", icono: UserCheck },
  // Cuota de Lymbika por consulta/procedimiento de cada médico administrado (utilidad y liquidación).
  { id: "acuerdos", etiqueta: "Acuerdos con médicos", icono: HandCoins },
  // Documento de rutinas individuales; "Rutinas" (abajo) es el correo de las rutinas automáticas.
  { id: "funciones", etiqueta: "Funciones y horarios", icono: ClipboardList },
  { id: "agendas", etiqueta: "Contacto de agenda", icono: CalendarDays },
  { id: "citas", etiqueta: "Citas de especialidad", icono: Stethoscope },
  { id: "triage", etiqueta: "Triage", icono: PhoneForwarded },
  { id: "rutinas", etiqueta: "Rutinas", icono: Timer },
  // Memoria con aprobación del asistente: lo que propone al ser corregido.
  { id: "aprendizajes", etiqueta: "Aprendizajes", icono: GraduationCap },
  // Limpieza: cancela (con motivo, reversible) las tareas abiertas anteriores a una fecha.
  { id: "archivar", etiqueta: "Archivar tareas", icono: Archive },
  { id: "bitacora", etiqueta: "Bitácora", icono: History },
];

const esDocumento = (v: unknown): v is RutinasCargadas =>
  Boolean(v) && typeof v === "object" && Array.isArray((v as { personas?: unknown }).personas);

/**
 * El documento de rutinas cargado. La clave `rutinas` ya era la del correo de
 * las rutinas automáticas, así que se acepta en una clave propia o, si Strapi
 * lo mandara ahí, se reconoce por traer `personas`.
 */
function documentoCargado(d: ConfiguracionOperacion): RutinasCargadas | null {
  for (const v of [d.rutinasIndividuales, d.funciones, d.rutinas as unknown]) if (esDocumento(v)) return v;
  return null;
}

/** El interruptor del correo, solo si llegó con su forma (no confundirlo con el documento). */
function correoDeRutinas(d: ConfiguracionOperacion): CorreoRutinas | null {
  const r = d.rutinas as unknown;
  return r && typeof r === "object" && typeof (r as CorreoRutinas).correoRutinas === "boolean" ? (r as CorreoRutinas) : null;
}

/**
 * Pestañas de /dashboard/configuracion. Cada sección guarda por su cuenta
 * (Server Action) y refresca la página para releer de Strapi: no hay estado
 * local que se desincronice del admin.
 */
export default function Configuracion({
  datos,
  aprendizajes = null,
  contexto = null,
  semana = null,
}: {
  datos: ConfiguracionOperacion;
  aprendizajes?: DatosAprendizajes | null;
  contexto?: DatosContexto | null;
  semana?: DatosSemana | null;
}) {
  const [pestana, setPestana] = useState<Pestana>("equipo");
  const correo = correoDeRutinas(datos);

  return (
    <div className="space-y-4">
      {/* En el teléfono las pestañas se deslizan en una fila (sin scroll horizontal de la página). */}
      <div role="tablist" aria-label="Secciones" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {PESTANAS.map(({ id, etiqueta, icono: Icono }) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`tab-${id}`}
            aria-selected={pestana === id}
            aria-controls={`panel-${id}`}
            onClick={() => setPestana(id)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              pestana === id ? "border-primary bg-primary text-primary-foreground" : "border-slate-200 bg-background text-slate-800 hover:bg-blue-50"
            )}
          >
            <Icono className="h-4 w-4" aria-hidden />
            {etiqueta}
          </button>
        ))}
      </div>

      <section role="tabpanel" id={`panel-${pestana}`} aria-labelledby={`tab-${pestana}`} className="rounded-2xl border bg-background p-3 sm:p-5">
        {pestana === "equipo" && <SeccionEquipo equipo={datos.equipo} roles={datos.roles} />}
        {pestana === "doctores" && (
          <div className="space-y-8">
            <SolicitudesMedico solicitudes={datos.solicitudesMedico ?? []} />
            <SeccionDoctores cuentas={datos.cuentasDoctor ?? []} doctores={datos.doctores} roles={datos.roles} rolDoctor={datos.rolDoctor ?? null} />
            <SeccionAsistentes asistentes={datos.asistentes ?? []} doctores={datos.doctores} roles={datos.roles} />
          </div>
        )}
        {pestana === "funciones" && <SeccionFunciones cargado={documentoCargado(datos)} tiposRegistro={datos.tiposRegistro ?? []} equipo={datos.equipo} />}
        {pestana === "agendas" && <SeccionAgendas agendas={datos.agendas} doctores={datos.doctores} />}
        {pestana === "citas" && <SeccionCitas citas={datos.citas ?? null} equipo={datos.equipo} />}
        {pestana === "triage" && <SeccionTriage triage={datos.triage} equipo={datos.equipo} />}
        {pestana === "rutinas" &&
          (correo ? <SeccionRutinas rutinas={correo} /> : <p className="text-sm text-muted-foreground">No llegó la configuración del correo de las rutinas.</p>)}
        {/* key: con otra versión vigente (p. ej. al aceptar una propuesta) el editor arranca de ella, no del texto anterior. */}
        {pestana === "contexto" && <SeccionContexto key={contexto?.actual?.version ?? 0} datos={contexto} />}
        {pestana === "semana" && <SeccionSemana datos={semana} />}
        {pestana === "aprendizajes" && <SeccionAprendizajes datos={aprendizajes} />}
        {pestana === "archivar" && <SeccionArchivar />}
        {pestana === "acuerdos" && <SeccionAcuerdos />}
        {pestana === "bitacora" && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">Últimos cambios de configuración, con quién los hizo. Se guardan en la bitácora de Strapi.</p>
            {datos.bitacora.length === 0 ? (
              <p className="text-sm text-muted-foreground">Todavía no hay cambios registrados desde esta página.</p>
            ) : (
              <ol className="divide-y rounded-xl border">
                {datos.bitacora.map((b, i) => (
                  <li key={i} className="space-y-0.5 p-3 text-sm">
                    <p className="break-words">{b.texto}</p>
                    <p className="text-xs text-muted-foreground">
                      {fechaHoraJuarez(b.fecha)} · {b.autor ?? "sin autor"}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
