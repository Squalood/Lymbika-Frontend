"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpRight, CheckCircle2, ClipboardList, FileText, Hourglass, Loader2, MessageCircle, RotateCcw, Sparkles, UserRound } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { accionPendiente, incorporarEstudio, verCasoTrabajo } from "@/app/data/actions/agente-actions";
import type { CasoTrabajo, PendienteTrabajo } from "@/types/agente";
import { ARRIBA, ESTADO, fechaCorta, fechaHora, nuevaOpKey } from "./estado-pendiente";
import CoordinarCaso from "./coordinar-caso";

type Perfil = "medico" | "direccion" | "equipo";
type Fallo = { texto: string; reintentar: (() => void) | null };

const CAMPO = "w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-[15px] focus:border-navy focus:outline-none focus:ring-2 focus:ring-navy/20";
const BOTON = "inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 text-[15px] font-semibold shadow-sm transition active:scale-[0.98] disabled:opacity-60";
const PRIMARIO = `${BOTON} bg-navy text-white hover:bg-navy/90`;
const SECUNDARIO = `${BOTON} bg-white text-slate-800 ring-1 ring-slate-300 hover:bg-slate-50 shadow-none`;

/**
 * Área de trabajo: primero el paciente y la acción principal; después el
 * contexto clínico u operativo; abajo la actividad reciente. Toda acción lleva
 * su opKey: si falla, el pendiente sigue abierto y «Reintentar» manda la misma.
 */
export default function CasoTrabajoVista({
  casoId,
  pendienteId,
  perfil,
  coordinar,
  onCoordinar,
  onElegir,
  onCambio,
  onPedirAyuda,
}: {
  casoId: string;
  pendienteId: string | null;
  perfil: Perfil;
  coordinar: boolean;
  onCoordinar: (abrir: boolean) => void;
  onElegir: (pendienteId: string) => void;
  onCambio: () => void;
  onPedirAyuda?: (caso: { documentId: string; paciente: string }, pendiente: PendienteTrabajo | null) => void;
}) {
  const [datos, setDatos] = useState<CasoTrabajo | null>(null);
  const [cargando, setCargando] = useState(true);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vivo = true;
    setCargando(true);
    verCasoTrabajo(casoId)
      .then((d) => vivo && setDatos(d))
      .catch(() => vivo && setDatos(null))
      .finally(() => vivo && setCargando(false));
    return () => {
      vivo = false;
    };
  }, [casoId, version]);

  const recargar = () => {
    setVersion((v) => v + 1);
    onCambio();
  };

  if (cargando && !datos) {
    return (
      <div className="grid min-h-64 place-items-center rounded-3xl bg-white ring-1 ring-slate-200" aria-busy>
        <Loader2 className="h-6 w-6 animate-spin text-navy/60" aria-label="Cargando el caso" />
      </div>
    );
  }
  if (!datos) {
    return (
      <div className="rounded-3xl bg-white p-6 text-center ring-1 ring-slate-200">
        <p className="font-semibold text-slate-900">No pude abrir este caso.</p>
        <button type="button" onClick={() => setVersion((v) => v + 1)} className={cn(SECUNDARIO, "mt-3")}>
          <RotateCcw className="h-4 w-4" aria-hidden /> Reintentar
        </button>
      </div>
    );
  }

  const { caso } = datos;
  const paciente = caso.paciente ?? "Paciente";
  const pendiente = datos.pendientes.find((p) => p.id === pendienteId) ?? datos.pendientes[0] ?? null;
  const otros = datos.pendientes.filter((p) => p.id !== pendiente?.id);
  const distintivo = [caso.procedimiento, caso.consultorio, caso.fechaCirugia ? `cirugía ${fechaCorta(caso.fechaCirugia)}` : null].filter(Boolean).join(" · ");

  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200" aria-label={`Caso de ${paciente}`}>
      {/* Paciente */}
      <header className="flex flex-wrap items-start gap-3 border-b border-slate-100 px-4 py-4 sm:flex-nowrap sm:px-6">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-navy/[0.07] text-navy" aria-hidden>
          <UserRound className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-bold leading-tight text-slate-900">{paciente}</h2>
          <p className="mt-0.5 text-sm text-slate-500">{[distintivo, caso.etapa].filter(Boolean).join(" · ")}</p>
        </div>
        <div className="flex w-full shrink-0 items-center gap-1 pl-14 sm:w-auto sm:pl-0">
          {onPedirAyuda && (
            <button
              type="button"
              onClick={() => onPedirAyuda({ documentId: caso.documentId, paciente }, pendiente)}
              className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-navy ring-1 ring-navy/20 hover:bg-navy/[0.05]"
            >
              <Sparkles className="h-4 w-4" aria-hidden /> Pedir ayuda
            </button>
          )}
          <Link href={`/dashboard/operations/${caso.documentId}`} className="grid h-10 w-10 place-items-center rounded-full text-slate-500 hover:bg-slate-100" aria-label={`Abrir el expediente de ${paciente}`}>
            <ArrowUpRight className="h-5 w-5" aria-hidden />
          </Link>
        </div>
      </header>

      <div className="space-y-6 px-4 py-5 sm:px-6">
        {coordinar && perfil === "medico" ? (
          <CoordinarCaso
            caso={caso.documentId}
            paciente={paciente}
            onCancelar={() => onCoordinar(false)}
            onListo={() => {
              onCoordinar(false);
              recargar();
            }}
          />
        ) : pendiente ? (
          <AccionPrincipal key={pendiente.id} pendiente={pendiente} perfil={perfil} datos={datos} onHecho={recargar} />
        ) : (
          <div className="rounded-2xl bg-slate-50 p-4 text-[15px] text-slate-600">
            <p className="font-semibold text-slate-900">Sin pendientes abiertos en este caso.</p>
            {perfil === "medico" && (
              <button type="button" onClick={() => onCoordinar(true)} className={cn(PRIMARIO, "mt-3 w-full sm:w-auto")}>
                <ClipboardList className="h-4 w-4" aria-hidden /> Coordinar este caso
              </button>
            )}
          </div>
        )}

        {otros.length > 0 && (
          <section aria-label="Otros pendientes del caso">
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">También en este caso</h3>
            <ul className="space-y-1.5">
              {otros.map((p) => (
                <li key={p.id}>
                  <button type="button" onClick={() => onElegir(p.id)} className="flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left ring-1 ring-slate-200 hover:bg-slate-50">
                    <span className={cn("h-2 w-2 shrink-0 rounded-full", ESTADO[p.estado].punto)} aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-[15px] font-medium text-slate-800">{p.accion}</span>
                    <span className="shrink-0 text-xs text-slate-500">{p.responsable ? p.responsable.nombre.split(" ")[0] : `Por asignar · ${p.area}`}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
        {perfil === "medico" && pendiente && !coordinar && (
          <button type="button" onClick={() => onCoordinar(true)} className="text-sm font-semibold text-navy underline-offset-4 hover:underline">
            Pedir algo más al equipo
          </button>
        )}

        <Contexto datos={datos} />
        <Actividad datos={datos} />
      </div>
    </article>
  );
}

function Contexto({ datos }: { datos: CasoTrabajo }) {
  const { caso, estudios } = datos;
  const filas = [
    caso.siguientePaso ? { k: "Siguiente paso", v: caso.siguientePaso } : null,
    caso.coordinador ? { k: "Lo coordina", v: caso.coordinador } : null,
    caso.hospital ? { k: "Hospital", v: caso.hospital } : null,
    caso.ultimoContacto ? { k: "Último contacto", v: `${fechaHora(caso.ultimoContacto.fecha)} · ${caso.ultimoContacto.texto}` } : { k: "Último contacto", v: "Sin contacto registrado" },
  ].filter(Boolean) as Array<{ k: string; v: string }>;
  return (
    <section aria-label="Contexto del caso" className="space-y-3">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Contexto</h3>
      <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
        {filas.map((f) => (
          <div key={f.k} className="min-w-0">
            <dt className="text-xs text-slate-500">{f.k}</dt>
            <dd className="text-[15px] text-slate-900">{f.v}</dd>
          </div>
        ))}
      </dl>
      {estudios.length > 0 && (
        <ul className="space-y-2">
          {estudios.map((e) => (
            <li key={e.documentId} className="flex items-start gap-3 rounded-2xl bg-slate-50 p-3">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden />
              <div className="min-w-0 flex-1 text-sm">
                <p className="font-semibold text-slate-900">
                  {e.tipo} <span className="font-normal text-slate-500">· {ETIQUETA_ESTUDIO[e.estado] ?? e.estado}</span>
                </p>
                {e.motivoRevision && <p className="text-slate-600">Motivo de la revisión: {e.motivoRevision}</p>}
                {e.nota && <p className="text-slate-600">Nota: {e.nota}</p>}
                {e.documento && (
                  <a href={e.documento.url} target="_blank" rel="noreferrer" className="font-semibold text-navy underline-offset-4 hover:underline">
                    Ver estudio
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const ETIQUETA_ESTUDIO: Record<string, string> = {
  solicitado: "por recuperar",
  agendado: "agendado",
  realizado: "realizado",
  resultado_recibido: "incorporado",
};

function Actividad({ datos }: { datos: CasoTrabajo }) {
  if (!datos.actividad.length) return null;
  return (
    <section aria-label="Actividad reciente">
      <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">Actividad reciente</h3>
      <ol className="space-y-3 border-l border-slate-200 pl-4">
        {datos.actividad.slice(0, 8).map((a, i) => (
          <li key={i} className="relative text-sm">
            <span className="absolute -left-[21px] top-1.5 h-2 w-2 rounded-full bg-slate-300" aria-hidden />
            <p className="text-slate-800">{a.texto}</p>
            <p className="text-xs text-slate-500">
              {fechaHora(a.fecha)}
              {a.autor ? ` · ${a.autor}` : ""}
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ── La acción principal del pendiente ──────────────────────────────────────

function AccionPrincipal({ pendiente: p, perfil, datos, onHecho }: { pendiente: PendienteTrabajo; perfil: Perfil; datos: CasoTrabajo; onHecho: () => void }) {
  const estilo = ESTADO[p.estado];
  const quien = p.responsable ? (p.aceptacion === "pendiente_aceptacion" ? `Asignado a ${p.responsable.nombre} · falta que lo tome` : `Lo tiene ${p.responsable.nombre}`) : `Por asignar · ${p.area}`;
  return (
    <section aria-label="Acción principal" className={cn("rounded-2xl border-l-4 bg-white p-4 ring-1 ring-slate-200 sm:p-5", estilo.borde)}>
      <div className="flex flex-wrap items-center gap-2">
        <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1", estilo.chip)}>
          <span className={cn("h-1.5 w-1.5 rounded-full", estilo.punto)} aria-hidden />
          {estilo.etiqueta}
        </span>
        {p.diasAtraso > 0 && <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-bold text-white">{p.diasAtraso === 1 ? "1 día de atraso" : `${p.diasAtraso} días de atraso`}</span>}
        {p.prioridad === "urgente" && <span className="rounded-full bg-rose-50 px-2 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">Urgente</span>}
      </div>
      <h3 className="mt-2 text-lg font-bold leading-snug text-slate-900 sm:text-xl">{p.accion}</h3>
      <p className="mt-1 text-[15px] text-slate-600">{p.motivoHoy}</p>
      {p.detalle && <DetalleConEnlace detalle={p.detalle} />}
      <p className="mt-2 text-sm text-slate-500">{quien}</p>
      {p.esperaA.length > 0 && (
        <ul className="mt-2 space-y-1">
          {p.esperaA.map((e, i) => (
            <li key={i} className="flex items-center gap-1.5 text-sm text-amber-900">
              <Hourglass className="h-3.5 w-3.5" aria-hidden /> Esperando a <b>{e.persona}</b>: {e.accion}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-4">
        <Formulario p={p} perfil={perfil} datos={datos} onHecho={onHecho} />
      </div>
    </section>
  );
}

/** Ejecuta una acción con opKey estable; si falla, la deja lista para reintentar. */
function useAccion(onHecho: () => void) {
  const [fallo, setFallo] = useState<Fallo | null>(null);
  const [pendiente, iniciar] = useTransition();
  function correr<T>(fn: () => Promise<{ ok: true; data: T } | { ok: false; error: string; reintentable: boolean }>, exito: (d: T) => void | string) {
    setFallo(null);
    iniciar(async () => {
      let r: Awaited<ReturnType<typeof fn>>;
      try {
        r = await fn();
      } catch {
        r = { ok: false, error: "No hubo conexión con el servidor. Tu pendiente sigue abierto.", reintentable: true };
      }
      if (!r.ok) {
        setFallo({ texto: r.error, reintentar: r.reintentable ? () => correr(fn, exito) : null });
        return;
      }
      const msj = exito(r.data);
      if (msj) toast.success(msj, ARRIBA);
      onHecho();
    });
  }
  return { fallo, ocupado: pendiente, correr };
}

function AvisoFallo({ fallo }: { fallo: Fallo | null }) {
  if (!fallo) return null;
  return (
    <div role="alert" className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-rose-50 p-3 text-sm text-rose-800 ring-1 ring-rose-200">
      <span className="flex-1">{fallo.texto} El pendiente sigue abierto.</span>
      {fallo.reintentar && (
        <button type="button" onClick={fallo.reintentar} className="inline-flex min-h-10 items-center gap-1 rounded-full bg-white px-3 font-semibold ring-1 ring-rose-300">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reintentar
        </button>
      )}
    </div>
  );
}

/** Contenedor del botón principal: en el teléfono queda fijo abajo, al alcance del pulgar. */
function Pulgar({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-lg:fixed max-lg:inset-x-0 max-lg:bottom-0 max-lg:z-30 max-lg:border-t max-lg:border-slate-200 max-lg:bg-white/95 max-lg:px-3 max-lg:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-lg:pt-3 max-lg:backdrop-blur flex flex-col gap-2 sm:flex-row lg:flex-wrap [&>*]:max-lg:w-full">
      {children}
    </div>
  );
}

function Formulario({ p, perfil, datos, onHecho }: { p: PendienteTrabajo; perfil: Perfil; datos: CasoTrabajo; onHecho: () => void }) {
  const tipo = p.accionPrincipal.tipo;
  if (tipo === "tomar") return <Tomar p={p} onHecho={onHecho} perfil={perfil} />;
  if (tipo === "preparar_mensaje") return <Borrador p={p} onHecho={onHecho} />;
  if (tipo === "incorporar_estudio") return <Incorporar p={p} datos={datos} onHecho={onHecho} />;
  if (tipo === "registrar_indicacion") return <Indicacion p={p} datos={datos} onHecho={onHecho} />;
  return <Resolver p={p} decision={tipo === "registrar_decision"} onHecho={onHecho} />;
}

function Tomar({ p, perfil, onHecho }: { p: PendienteTrabajo; perfil: Perfil; onHecho: () => void }) {
  const { fallo, ocupado, correr } = useAccion(onHecho);
  if (perfil === "medico") return <p className="text-sm text-slate-500">El equipo lo tomará en cuanto lo vea.</p>;
  return (
    <>
      <Pulgar>
        <button type="button" disabled={ocupado} onClick={() => correr(() => accionPendiente(p.id, "tomar", { opKey: `mt:tomar:${p.id}` }), () => "Es tuyo. Ya aparece en tu trabajo de hoy.")} className={PRIMARIO}>
          {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}
          {p.accionPrincipal.etiqueta}
        </button>
      </Pulgar>
      <AvisoFallo fallo={fallo} />
    </>
  );
}

function Borrador({ p, onHecho }: { p: PendienteTrabajo; onHecho: () => void }) {
  const [b, setB] = useState<{ texto: string; estado: string; enlace: string | null } | null>(null);
  const [texto, setTexto] = useState("");
  const { fallo, ocupado, correr } = useAccion(() => {});
  const enviado = useAccion(onHecho);

  // Con borrador ya guardado, se trae tal cual (repetir no escribe nada).
  useEffect(() => {
    if (p.borrador?.estado === "listo") preparar();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir este pendiente
  }, [p.id]);

  function preparar(editado?: string) {
    correr(
      () => accionPendiente(p.id, "borrador", { opKey: `mt:borrador:${p.id}`, ...(editado ? { texto: editado } : {}) }),
      (d) => {
        setB({ texto: d.texto ?? "", estado: d.estado ?? "listo", enlace: d.enlace ?? null });
        setTexto(d.texto ?? "");
        return editado ? "Borrador actualizado." : undefined;
      }
    );
  }

  if (!b) {
    return (
      <>
        <p className="mb-3 text-sm text-slate-600">Lymbika prepara el mensaje con lo que ya sabe del caso. Tú lo revisas y lo envías.</p>
        <Pulgar>
          <button type="button" onClick={() => preparar()} disabled={ocupado} className={PRIMARIO}>
            {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Sparkles className="h-4 w-4" aria-hidden />}
            {p.accionPrincipal.etiqueta}
          </button>
        </Pulgar>
        <AvisoFallo fallo={fallo} />
      </>
    );
  }

  const cambiado = texto.trim() !== b.texto.trim();
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 ring-1 ring-emerald-200">
          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Borrador listo
        </span>
        <span className="text-xs text-slate-500">El envío automático aún no está conectado</span>
      </div>
      <textarea value={texto} onChange={(e) => setTexto(e.target.value.slice(0, 1500))} rows={6} className={CAMPO} aria-label="Mensaje para el paciente" />
      {cambiado && (
        <button type="button" onClick={() => preparar(texto.trim())} disabled={ocupado} className={SECUNDARIO}>
          Guardar cambios
        </button>
      )}
      <Pulgar>
        {b.enlace && !cambiado && (
          <a href={b.enlace} target="_blank" rel="noreferrer" className={`${BOTON} bg-emerald-600 text-white hover:bg-emerald-700`}>
            <MessageCircle className="h-4 w-4" aria-hidden /> Abrir WhatsApp
          </a>
        )}
        <button
          type="button"
          disabled={enviado.ocupado || cambiado}
          onClick={() => enviado.correr(() => accionPendiente(p.id, "enviado", { opKey: `mt:enviado:${p.id}` }), () => "Registrado. Queda en espera de respuesta.")}
          className={b.enlace && !cambiado ? SECUNDARIO : PRIMARIO}
        >
          {enviado.ocupado && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          Ya lo envié
        </button>
      </Pulgar>
      {!b.enlace && <p className="text-sm text-amber-800">El caso no tiene un teléfono válido: copia el mensaje y envíalo por el canal que uses.</p>}
      <AvisoFallo fallo={fallo ?? enviado.fallo} />
    </div>
  );
}

function Incorporar({ p, datos, onHecho }: { p: PendienteTrabajo; datos: CasoTrabajo; onHecho: () => void }) {
  const [documento, setDocumento] = useState<string>("");
  const [nota, setNota] = useState("");
  const [motivo, setMotivo] = useState(p.detalle?.replace(/^.*?pidió:\s*/, "") ?? "");
  const [opKey] = useState(() => nuevaOpKey("incorporar"));
  const { fallo, ocupado, correr } = useAccion(onHecho);
  const estudio = p.estudio;
  if (!estudio) return <Resolver p={p} decision={false} onHecho={onHecho} />;
  return (
    <div className="space-y-3">
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Archivo del estudio</span>
        <select value={documento} onChange={(e) => setDocumento(e.target.value)} className={cn(CAMPO, "mt-1 h-12")}>
          <option value="">{datos.documentos.length ? "Elige el archivo ya subido al caso" : "Aún no hay archivos en el caso"}</option>
          {datos.documentos.map((d) => (
            <option key={d.id} value={d.id}>
              {d.nombre}
            </option>
          ))}
        </select>
        <span className="mt-1 block text-xs text-slate-500">Súbelo desde el expediente si todavía no está.</span>
      </label>
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Motivo de la revisión (lo verá el especialista)</span>
        <input value={motivo} onChange={(e) => setMotivo(e.target.value.slice(0, 300))} className={cn(CAMPO, "mt-1 h-12")} />
      </label>
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Nota (opcional)</span>
        <textarea value={nota} onChange={(e) => setNota(e.target.value.slice(0, 600))} rows={2} className={cn(CAMPO, "mt-1")} />
      </label>
      <Pulgar>
        <button
          type="button"
          disabled={ocupado || !motivo.trim()}
          onClick={() =>
            correr(
              () => incorporarEstudio(estudio.documentId, { opKey, nota: nota.trim(), motivoRevision: motivo.trim(), documentoId: documento ? Number(documento) : null }),
              (d) => (d.medicoConCuenta ? "Estudio incorporado. El especialista ya lo tiene para revisión." : "Estudio incorporado. Dirección médica lo revisará (el médico no tiene cuenta).")
            )
          }
          className={PRIMARIO}
        >
          {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <FileText className="h-4 w-4" aria-hidden />}
          Incorporar estudio
        </button>
      </Pulgar>
      <AvisoFallo fallo={fallo} />
    </div>
  );
}

const SIGUIENTES = [
  { v: "agenda", t: "Agendar cita o valoración" },
  { v: "cotizacion", t: "Preparar cotización" },
  { v: "cirugia", t: "Coordinar la cirugía" },
  { v: "estudio", t: "Pedir otro estudio" },
  { v: "seguimiento", t: "Dar seguimiento al paciente" },
  { v: "ninguno", t: "Nada por ahora" },
];

function Indicacion({ p, datos, onHecho }: { p: PendienteTrabajo; datos: CasoTrabajo; onHecho: () => void }) {
  const [indicacion, setIndicacion] = useState("");
  const [siguiente, setSiguiente] = useState("agenda");
  const [detalle, setDetalle] = useState("");
  const [opKey] = useState(() => nuevaOpKey("indicacion"));
  const { fallo, ocupado, correr } = useAccion(onHecho);
  const estudio = datos.estudios.find((e) => e.documentId === p.estudio?.documentId) ?? null;
  return (
    <div className="space-y-4">
      {/* El estudio, su nota y el motivo, en la misma vista. */}
      <div className="rounded-2xl bg-sky-50/70 p-4 ring-1 ring-sky-200">
        <p className="flex items-center gap-2 text-[15px] font-semibold text-slate-900">
          <FileText className="h-4 w-4 text-sky-700" aria-hidden /> {p.estudio?.tipo ?? "Estudio"}
        </p>
        {(estudio?.motivoRevision ?? p.estudio?.motivoRevision) && <p className="mt-1 text-sm text-slate-700">Motivo de la revisión: {estudio?.motivoRevision ?? p.estudio?.motivoRevision}</p>}
        {(estudio?.nota ?? p.estudio?.nota) && <p className="mt-1 text-sm text-slate-700">Nota del equipo: {estudio?.nota ?? p.estudio?.nota}</p>}
        {estudio?.documento ? (
          <a href={estudio.documento.url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-navy underline-offset-4 hover:underline">
            Abrir {estudio.documento.nombre} <ArrowUpRight className="h-3.5 w-3.5" aria-hidden />
          </a>
        ) : (
          <p className="mt-2 text-sm text-slate-500">El equipo no adjuntó archivo; revisa el expediente.</p>
        )}
      </div>
      <label className="block">
        <span className="text-sm font-medium text-slate-700">Tu indicación</span>
        <textarea value={indicacion} onChange={(e) => setIndicacion(e.target.value.slice(0, 1000))} rows={3} className={cn(CAMPO, "mt-1")} placeholder="Escríbela tal como quieres que el equipo la siga" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="text-sm font-medium text-slate-700">Siguiente paso para el equipo</span>
          <select value={siguiente} onChange={(e) => setSiguiente(e.target.value)} className={cn(CAMPO, "mt-1 h-12")}>
            {SIGUIENTES.map((s) => (
              <option key={s.v} value={s.v}>
                {s.t}
              </option>
            ))}
          </select>
        </label>
        {siguiente !== "ninguno" && (
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Detalle</span>
            <input value={detalle} onChange={(e) => setDetalle(e.target.value.slice(0, 200))} className={cn(CAMPO, "mt-1 h-12")} placeholder="p. ej. valoración preoperatoria" />
          </label>
        )}
      </div>
      <Pulgar>
        <button
          type="button"
          disabled={ocupado || !indicacion.trim()}
          onClick={() =>
            correr(
              () => accionPendiente(p.id, "indicacion", { opKey, indicacion: indicacion.trim(), siguiente, detalle: detalle.trim() }),
              (d) => (d.siguiente ? "Indicación registrada. El equipo ya tiene el siguiente paso." : "Indicación registrada.")
            )
          }
          className={PRIMARIO}
        >
          {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}
          Registrar indicación
        </button>
      </Pulgar>
      <AvisoFallo fallo={fallo} />
    </div>
  );
}

function Resolver({ p, decision, onHecho }: { p: PendienteTrabajo; decision: boolean; onHecho: () => void }) {
  const [evidencia, setEvidencia] = useState("");
  const [opKey] = useState(() => nuevaOpKey("resolver"));
  const { fallo, ocupado, correr } = useAccion(onHecho);
  const enviado = p.borrador?.estado === "enviado";
  return (
    <div className="space-y-3">
      {enviado && (
        <p className="flex items-center gap-1.5 text-sm text-amber-900">
          <Hourglass className="h-4 w-4" aria-hidden /> Mensaje enviado el {fechaHora(p.borrador?.enviadoEn)}. Cuando responda, regístralo aquí.
        </p>
      )}
      <label className="block">
        <span className="text-sm font-medium text-slate-700">{decision ? "Decisión" : enviado ? "¿Qué respondió?" : "¿Qué quedó? (opcional)"}</span>
        <textarea value={evidencia} onChange={(e) => setEvidencia(e.target.value.slice(0, 500))} rows={2} className={cn(CAMPO, "mt-1")} />
      </label>
      <Pulgar>
        <button
          type="button"
          disabled={ocupado || (decision && !evidencia.trim())}
          onClick={() => correr(() => accionPendiente(p.id, "resolver", { opKey, evidencia: evidencia.trim() }), () => (decision ? "Decisión registrada." : "Hecho. El caso avanzó."))}
          className={PRIMARIO}
        >
          {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <CheckCircle2 className="h-4 w-4" aria-hidden />}
          {decision ? "Registrar decisión" : enviado ? "Registrar respuesta y cerrar" : p.accionPrincipal.etiqueta}
        </button>
      </Pulgar>
      <AvisoFallo fallo={fallo} />
    </div>
  );
}

/** Pendiente sin paciente (rutinas del día, tareas internas): la acción y su cierre, sin contexto clínico. */
export function TareaSinCaso({ pendiente: p, onCambio, onPedirAyuda }: { pendiente: PendienteTrabajo; onCambio: () => void; onPedirAyuda?: (caso: null, pendiente: PendienteTrabajo) => void }) {
  return (
    <article className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200" aria-label="Tarea del día">
      <header className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-6">
        <h2 className="text-base font-semibold text-slate-500">Tarea del día · sin paciente</h2>
        {onPedirAyuda && (
          <button type="button" onClick={() => onPedirAyuda(null, p)} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-sm font-semibold text-navy ring-1 ring-navy/20 hover:bg-navy/[0.05]">
            <Sparkles className="h-4 w-4" aria-hidden /> Pedir ayuda
          </button>
        )}
      </header>
      <div className="px-4 py-5 sm:px-6">
        <section aria-label="Acción principal" className={cn("rounded-2xl border-l-4 bg-white p-4 ring-1 ring-slate-200 sm:p-5", ESTADO[p.estado].borde)}>
          <h3 className="text-lg font-bold leading-snug text-slate-900 sm:text-xl">{p.accion}</h3>
          <p className="mt-1 text-[15px] text-slate-600">{p.motivoHoy}</p>
          {p.detalle && <DetalleConEnlace detalle={p.detalle} />}
          <div className="mt-4">
            <Resolver p={p} decision={p.accionPrincipal.tipo === "registrar_decision"} onHecho={onCambio} />
          </div>
        </section>
      </div>
    </article>
  );
}

/**
 * Algunas tareas traen la pantalla donde se resuelven («Abrir: /dashboard/…», p. ej. revisar un
 * paquete de cirugía): esa parte se vuelve botón y no se muestra como texto.
 */
const RUTA_EN_DETALLE = /\s*Abrir: (\/dashboard\/asistente\/[a-z0-9/-]+)\s*/i;
function DetalleConEnlace({ detalle }: { detalle: string }) {
  const m = detalle.match(RUTA_EN_DETALLE);
  const texto = m ? detalle.replace(RUTA_EN_DETALLE, " ").trim() : detalle;
  return (
    <>
      {texto && <p className="mt-2 rounded-xl bg-slate-50 px-3 py-2 text-sm text-slate-700">{texto}</p>}
      {m && (
        <Link href={m[1]} className="mt-2 inline-flex h-10 items-center gap-1.5 rounded-full bg-navy px-4 text-sm font-semibold text-white hover:bg-navy/90">
          Abrir para resolver <ArrowUpRight className="h-4 w-4" aria-hidden />
        </Link>
      )}
    </>
  );
}
