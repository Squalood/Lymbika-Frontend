"use client";

import { useEffect, useMemo, useState } from "react";
import { ClipboardList, Inbox, LayoutList, Stethoscope, UserPlus } from "lucide-react";
import { cn } from "@/lib/utils";
import { recargarMiTrabajo } from "@/app/data/actions/agente-actions";
import type { CasoMedico, MiTrabajo, PendienteTrabajo } from "@/types/agente";
import { ESTADO } from "./estado-pendiente";
import CasoTrabajoVista, { TareaSinCaso } from "./caso-trabajo";
import RegistrarContacto from "./registrar-contacto";
import CierreContactos from "./cierre-contactos";
import { recargarResumenContactos } from "@/app/data/actions/contactos-actions";
import type { ResumenContactos } from "@/app/data/services/case-admin-service";

type Pestana = "trabajo" | "nuevos" | "escalados" | "casos";
type Seleccion = { caso: string | null; pendiente: string | null } | null;

function saludo() {
  const h = Number(new Intl.DateTimeFormat("es-MX", { hour: "numeric", hourCycle: "h23", timeZone: "America/Ciudad_Juarez" }).format(new Date()));
  return h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches";
}

// Primero lo que es de un paciente y se puede hacer ya; las rutinas sin paciente, después.
const primeroAccionable = (lista: PendienteTrabajo[]) => lista.find((p) => p.caso && p.estado !== "en_espera") ?? lista.find((p) => p.estado !== "en_espera") ?? lista[0] ?? null;

/**
 * «Mi trabajo»: lo que le toca a quien entra, por qué está hoy y la acción
 * lista. Escritorio: cola compacta a la izquierda y área de trabajo amplia.
 * Teléfono: abre el primer pendiente accionable; los demás, a un toque.
 */
export default function MiTrabajoVista({
  inicial,
  casoInicial,
  coordinarInicial,
  onPedirAyuda,
  onPorHacer,
  onPendientes,
  onVerBandeja,
  onAtenderMensaje,
  arriba,
}: {
  inicial: MiTrabajo | null;
  casoInicial: string | null;
  coordinarInicial: boolean;
  /** Abre el asistente con el pendiente. Sin él (página «Mis pacientes» del doctor) no se ofrece. */
  onPedirAyuda?: (caso: { documentId: string; paciente: string } | null, pendiente: PendienteTrabajo | null) => void;
  /** Cuántos pendientes quedan por hacer (para el número de la pestaña «Mi trabajo»). */
  onPendientes?: (pendientes: PendienteTrabajo[]) => void;
  onPorHacer?: (n: number) => void;
  onVerBandeja: (() => void) | null;
  /** Abre «Atender mensaje de WhatsApp» del asistente (desde Registrar contacto). */
  onAtenderMensaje?: () => void;
  /** Contenido propio del médico bajo el encabezado (seguimiento y cirugías en «Mis pacientes»). */
  arriba?: React.ReactNode;
}) {
  const [datos, setDatos] = useState<MiTrabajo | null>(inicial);
  const perfil = datos?.perfil ?? "equipo";
  const [pestana, setPestana] = useState<Pestana>(() => (perfil === "medico" && !inicial?.pendientes.length ? "casos" : "trabajo"));
  const [coordinar, setCoordinar] = useState(coordinarInicial);
  const [sel, setSel] = useState<Seleccion>(() => {
    if (casoInicial) return { caso: casoInicial, pendiente: null };
    const p = inicial ? primeroAccionable(inicial.pendientes) : null;
    if (p) return { caso: p.caso?.documentId ?? null, pendiente: p.id };
    const c = inicial?.misCasos?.[0];
    return c ? { caso: c.documentId, pendiente: null } : null;
  });

  // Captura rápida y cierre de contactos (Fase 1): solo para el equipo, no en «Mis pacientes» del doctor.
  const conCaptura = Boolean(onPedirAyuda) && perfil !== "medico";
  const [capturando, setCapturando] = useState(false);
  const [resumen, setResumen] = useState<ResumenContactos | null>(null);
  const [versionResumen, setVersionResumen] = useState(0);
  useEffect(() => {
    if (!conCaptura) return;
    recargarResumenContactos().then(setResumen).catch(() => null);
  }, [conCaptura, versionResumen]);

  async function recargar() {
    const d = await recargarMiTrabajo().catch(() => null);
    if (d) setDatos(d);
  }

  useEffect(() => {
    if (datos) onPendientes?.(datos.pendientes);
    if (datos) onPorHacer?.(perfil === "medico" ? datos.pendientes.length : datos.pendientes.filter((p) => p.estado !== "en_espera").length);
  }, [datos, perfil, onPorHacer, onPendientes]);

  const pestanas = useMemo(() => {
    if (!datos) return [];
    const l: Array<{ id: Pestana; etiqueta: string; n: number; icono: typeof Inbox }> = [{ id: "trabajo", etiqueta: onPedirAyuda ? "Mi trabajo" : "Por revisar", n: datos.pendientes.length, icono: Inbox }];
    if (datos.misCasos) l.push({ id: "casos", etiqueta: "Mis casos", n: datos.misCasos.length, icono: Stethoscope });
    if (datos.escalados) l.push({ id: "escalados", etiqueta: "Escalados", n: datos.escalados.length, icono: ClipboardList });
    if (datos.nuevosEspecialistas) l.push({ id: "nuevos", etiqueta: "Nuevos de especialistas", n: datos.nuevosEspecialistas.length, icono: Stethoscope });
    return l;
  }, [datos, onPedirAyuda]);

  if (!datos) {
    return (
      <div className="rounded-3xl bg-white p-6 ring-1 ring-slate-200">
        <p className="font-semibold text-slate-900">No pude cargar tu trabajo.</p>
        <button type="button" onClick={recargar} className="mt-3 h-11 rounded-full px-5 font-semibold text-navy ring-1 ring-navy/30">
          Reintentar
        </button>
      </div>
    );
  }

  const lista: PendienteTrabajo[] = pestana === "nuevos" ? datos.nuevosEspecialistas ?? [] : pestana === "escalados" ? datos.escalados ?? [] : datos.pendientes;
  const nombre = datos.persona.nombre.split(" ").find((x) => !/^(dra?|dr)\.?$/i.test(x)) ?? datos.persona.nombre;
  const paraHoy = datos.pendientes.filter((p) => p.estado !== "en_espera").length;
  const elegir = (caso: string | null, pendiente: string | null) => {
    setCoordinar(false);
    setSel({ caso, pendiente });
  };

  return (
    <div className="space-y-4">
      {/* Encabezado: quién eres y cuánto hay hoy. */}
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-slate-500">
            {saludo()}, {nombre}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">{onPedirAyuda ? "Mi trabajo" : "Mis pacientes"}</h1>
          <p className="mt-0.5 text-[15px] text-slate-600">
            {perfil === "medico"
              ? datos.pendientes.length
                ? `${datos.pendientes.length === 1 ? "Tienes 1 cosa" : `Tienes ${datos.pendientes.length} cosas`} por revisar.`
                : "Nada por revisar. Tus casos siguen avanzando."
              : paraHoy
                ? `${paraHoy === 1 ? "1 pendiente" : `${paraHoy} pendientes`} para resolver hoy.`
                : "Todo al día."}
          </p>
        </div>
        <div className="flex gap-2">
          {conCaptura && !capturando && (
            <button type="button" onClick={() => setCapturando(true)} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-[#1f4fd8] px-4 text-sm font-semibold text-white shadow-[0_10px_24px_-14px_rgba(31,79,216,0.9)] hover:brightness-110">
              <UserPlus className="h-4 w-4" aria-hidden /> Registrar contacto
            </button>
          )}
          {onVerBandeja && (
            <button type="button" onClick={onVerBandeja} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-slate-700 ring-1 ring-slate-300 hover:bg-white">
              <LayoutList className="h-4 w-4" aria-hidden /> Bandeja del equipo
            </button>
          )}
        </div>
      </header>
      {arriba}

      {conCaptura && capturando && (
        <RegistrarContacto
          onCerrar={() => setCapturando(false)}
          onAbrirCaso={(documentId) => {
            setCapturando(false);
            elegir(documentId, null);
          }}
          onAtenderMensaje={
            onAtenderMensaje &&
            (() => {
              setCapturando(false);
              onAtenderMensaje();
            })
          }
          onGuardado={() => {
            setVersionResumen((v) => v + 1);
            recargar();
          }}
        />
      )}
      {conCaptura && !capturando && resumen && <CierreContactos key={JSON.stringify(resumen)} inicial={resumen} onVerBandeja={onVerBandeja} />}

      {pestanas.length > 1 && (
        <nav aria-label="Listas" className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1">
          {pestanas.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setPestana(t.id)}
              aria-current={pestana === t.id ? "page" : undefined}
              className={cn(
                "inline-flex h-10 shrink-0 items-center gap-2 rounded-full px-4 text-sm font-semibold transition",
                pestana === t.id ? "bg-navy text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-slate-300"
              )}
            >
              <t.icono className="h-4 w-4" aria-hidden />
              {t.etiqueta}
              <span className={cn("rounded-full px-1.5 text-xs", pestana === t.id ? "bg-white/20" : "bg-slate-100 text-slate-600")}>{t.n}</span>
            </button>
          ))}
        </nav>
      )}

      <div className="grid items-start gap-4 pb-28 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)] lg:pb-4">
        {/* Cola: en escritorio lista compacta; en el teléfono, fichas que se deslizan. */}
        <nav aria-label="Pendientes" className="min-w-0">
          {pestana === "casos" ? (
            <ListaCasos casos={datos.misCasos ?? []} sel={sel} onElegir={(c) => elegir(c.documentId, c.pendientes[0]?.id ?? null)} />
          ) : lista.length ? (
            <ul className="flex snap-x gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
              {lista.map((p) => (
                <li key={p.id} className="w-[78%] shrink-0 snap-start sm:w-72 lg:w-auto">
                  <FichaPendiente p={p} activa={sel?.pendiente === p.id} onClick={() => elegir(p.caso?.documentId ?? null, p.id)} />
                </li>
              ))}
            </ul>
          ) : (
            <Vacio pestana={pestana} />
          )}
        </nav>

        <div className="min-w-0">
          {sel && !sel.caso ? (
            (() => {
              const t = [...datos.pendientes, ...(datos.nuevosEspecialistas ?? []), ...(datos.escalados ?? [])].find((x) => x.id === sel.pendiente);
              return t ? <TareaSinCaso key={t.id} pendiente={t} onCambio={recargar} onPedirAyuda={onPedirAyuda} /> : null;
            })()
          ) : sel?.caso ? (
            <CasoTrabajoVista
              key={sel.caso}
              casoId={sel.caso}
              pendienteId={sel.pendiente}
              perfil={perfil}
              coordinar={coordinar}
              onCoordinar={setCoordinar}
              onElegir={(id) => setSel({ caso: sel.caso, pendiente: id })}
              onCambio={recargar}
              onPedirAyuda={onPedirAyuda}
            />
          ) : (
            <div className="hidden rounded-3xl border-2 border-dashed border-slate-200 p-10 text-center text-slate-500 lg:block">Elige un pendiente para trabajarlo aquí.</div>
          )}
        </div>
      </div>
    </div>
  );
}

function FichaPendiente({ p, activa, onClick }: { p: PendienteTrabajo; activa: boolean; onClick: () => void }) {
  const e = ESTADO[p.estado];
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={activa ? "true" : undefined}
      className={cn(
        "block h-full w-full rounded-2xl border-l-4 bg-white px-3.5 py-3 text-left shadow-sm ring-1 transition",
        e.borde,
        activa ? "ring-2 ring-navy" : "ring-slate-200 hover:ring-slate-300"
      )}
    >
      {p.caso ? <p className="truncate text-[15px] font-bold text-slate-900">{p.paciente ?? "Paciente"}</p> : <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Tarea del día</p>}
      <p className="line-clamp-2 text-[15px] leading-snug text-slate-800">{p.accion}</p>
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-semibold ring-1", e.chip)}>
          <span className={cn("h-1.5 w-1.5 rounded-full", e.punto)} aria-hidden />
          {e.etiqueta}
        </span>
        {p.diasAtraso > 0 && <span className="font-bold text-rose-600">{p.diasAtraso === 1 ? "1 día tarde" : `${p.diasAtraso} días tarde`}</span>}
      </div>
      <p className="mt-1 truncate text-xs text-slate-500">
        {p.motivoHoy}
        {p.distintivo ? ` · ${p.distintivo}` : ""}
      </p>
    </button>
  );
}

function ListaCasos({ casos, sel, onElegir }: { casos: CasoMedico[]; sel: Seleccion; onElegir: (c: CasoMedico) => void }) {
  if (!casos.length) return <Vacio pestana="casos" />;
  return (
    <ul className="flex snap-x gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
      {casos.map((c) => {
        const activa = sel?.caso === c.documentId;
        return (
          <li key={c.documentId} className="w-[78%] shrink-0 snap-start sm:w-72 lg:w-auto">
            <button
              type="button"
              onClick={() => onElegir(c)}
              aria-current={activa ? "true" : undefined}
              className={cn("block h-full w-full rounded-2xl bg-white px-3.5 py-3 text-left shadow-sm ring-1 transition", activa ? "ring-2 ring-navy" : "ring-slate-200 hover:ring-slate-300")}
            >
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-[15px] font-bold text-slate-900">{c.paciente ?? "Paciente"}</p>
                {c.estudioDisponible && <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ring-1", ESTADO.estudio_disponible.chip)}>Estudio disponible</span>}
              </div>
              <p className="truncate text-xs text-slate-500">{[c.procedimiento, c.etapa].filter(Boolean).join(" · ")}</p>
              {c.pendientes.length ? (
                <ul className="mt-1.5 space-y-0.5">
                  {c.pendientes.slice(0, 3).map((p) => (
                    <li key={p.id} className="flex items-center gap-1.5 text-sm text-slate-700">
                      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", ESTADO[p.estado].punto)} aria-hidden />
                      <span className="min-w-0 flex-1 truncate">{p.accion}</span>
                      <span className="shrink-0 text-xs text-slate-500">{p.tomado ? p.quien.split(" ")[0] : "por tomar"}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-1.5 text-sm text-slate-600">{c.siguientePaso ? `Siguiente: ${c.siguientePaso}` : "Sin pendientes con el equipo"}</p>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function Vacio({ pestana }: { pestana: Pestana }) {
  const texto =
    pestana === "nuevos"
      ? "No hay casos nuevos de los consultorios por tomar."
      : pestana === "escalados"
        ? "Nadie está esperando una decisión tuya."
        : pestana === "casos"
          ? "Aún no tienes casos abiertos."
          : "No tienes pendientes abiertos. Buen trabajo.";
  return <p className="rounded-2xl bg-white p-5 text-center text-[15px] text-slate-600 ring-1 ring-slate-200">{texto}</p>;
}
