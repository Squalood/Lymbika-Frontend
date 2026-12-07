"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarCheck, Check, CheckCircle2, FilePen, FlaskConical, ListChecks, Loader2, Pencil, UserPlus, X, XCircle, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { EstadoPropuesta, PropuestaParaUI, TipoPropuesta } from "@/types/agente";
import EditarPropuesta from "./editar-propuesta";
import { etiquetaCampo, formatoValor, vigencia } from "./formato-cambio";
import { hrefCaso } from "./texto-seguro";
import { pacienteDeFolio } from "./sin-folio";

/** Un color e icono por tipo: se distinguen de un vistazo. */
const ESTILO_TIPO: Record<TipoPropuesta, { icono: LucideIcon; franja: string; circulo: string; chip: string; valor: string; boton: string }> = {
  caso: {
    icono: FilePen,
    franja: "border-l-blue-500",
    circulo: "bg-blue-100 text-blue-700",
    chip: "bg-blue-50 text-blue-800 ring-blue-200",
    valor: "text-blue-800",
    boton: "bg-blue-600 hover:bg-blue-700",
  },
  estudio: {
    icono: FlaskConical,
    franja: "border-l-sky-500",
    circulo: "bg-sky-100 text-sky-800",
    chip: "bg-sky-50 text-sky-900 ring-sky-200",
    valor: "text-sky-800",
    boton: "bg-sky-700 hover:bg-sky-800",
  },
  tarea: {
    icono: ListChecks,
    franja: "border-l-indigo-500",
    circulo: "bg-indigo-100 text-indigo-700",
    chip: "bg-indigo-50 text-indigo-800 ring-indigo-200",
    valor: "text-indigo-800",
    boton: "bg-indigo-600 hover:bg-indigo-700",
  },
  cita: {
    icono: CalendarCheck,
    franja: "border-l-sky-500",
    circulo: "bg-sky-100 text-sky-700",
    chip: "bg-sky-50 text-sky-800 ring-sky-200",
    valor: "text-sky-800",
    boton: "bg-sky-600 hover:bg-sky-700",
  },
  crear_caso: {
    icono: UserPlus,
    franja: "border-l-sky-500",
    circulo: "bg-sky-100 text-sky-700",
    chip: "bg-sky-50 text-sky-800 ring-sky-200",
    valor: "text-sky-800",
    boton: "bg-sky-700 hover:bg-sky-800",
  },
};

const ETIQUETA_ESTADO: Record<EstadoPropuesta, { texto: string; clase: string }> = {
  pendiente: { texto: "Por aprobar", clase: "bg-amber-100 text-amber-900" },
  aplicando: { texto: "Aplicando…", clase: "bg-blue-100 text-blue-900" },
  aplicada: { texto: "Aplicada", clase: "bg-blue-100 text-blue-900" },
  rechazada: { texto: "Rechazada", clase: "bg-gray-200 text-gray-700" },
  reemplazada: { texto: "Reemplazada", clase: "bg-gray-200 text-gray-700" },
  error: { texto: "No se aplicó", clase: "bg-red-100 text-red-900" },
};

type Props = {
  propuesta: PropuestaParaUI;
  estado: EstadoPropuesta;
  error?: string;
  /** Tras un error, si tiene sentido reintentar (502, red). No tras 403/409/410. */
  reintentable?: boolean;
  /** El chat está esperando al asistente: no se pueden pedir ediciones. */
  ocupado: boolean;
  onAprobar: () => void;
  onRechazar: () => void;
  onEditar: (mensaje: string) => void;
};

const vacio = (v: unknown) => v === null || v === undefined || v === "";

/**
 * Tarjeta simple: paciente grande (nunca el folio, que es interno), una línea por cambio ("Estado: Paciente
 * decidiendo → Programado"), Aprobar grande y Editar/Rechazar secundarios.
 * Color e icono por tipo, en azules de Lymbika (caso azul, estudio cian, tarea índigo, cita celeste, alta verde azulado).
 * Solo las propuestas de caso se editan; las demás se rechazan y se piden de nuevo.
 */
export default function TarjetaPropuesta({
  propuesta,
  estado,
  error,
  reintentable = false,
  ocupado,
  onAprobar,
  onRechazar,
  onEditar,
}: Props) {
  const [editando, setEditando] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  const caducada = new Date(propuesta.expira).getTime() <= ahora;
  // Tras un error transitorio se puede reintentar: el servicio no duplica.
  const accionable = (estado === "pendiente" || (estado === "error" && reintentable)) && !caducada;
  const etiqueta = ETIQUETA_ESTADO[estado];
  const estilo = ESTILO_TIPO[propuesta.tipo] ?? ESTILO_TIPO.caso;
  const Icono = estilo.icono;
  const enlace = propuesta.casoDocumentId ? hrefCaso(propuesta.folio, propuesta.casoDocumentId) : null;
  // La propuesta no trae el nombre: se usa el que ya vino en el panel o la bandeja.
  const paciente = propuesta.folio ? pacienteDeFolio(propuesta.folio) : null;
  const terminada = estado === "aplicada" || estado === "rechazada" || estado === "reemplazada";

  return (
    <section
      aria-label={paciente ? `${propuesta.titulo} · ${paciente}` : propuesta.titulo}
      className={cn(
        "space-y-3 rounded-2xl border border-l-4 bg-background p-4 shadow-sm transition-all duration-300 animate-in fade-in-0 slide-in-from-bottom-2",
        estilo.franja,
        accionable && "shadow-md",
        terminada && "opacity-75",
        estado === "aplicada" && "border-l-blue-500 bg-blue-50/40"
      )}
    >
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <span className={cn("mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full", estilo.circulo)}>
            <Icono className="h-5 w-5" aria-hidden />
          </span>
          <div className="min-w-0">
            <span className={cn("inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide ring-1", estilo.chip)}>
              {propuesta.titulo}
            </span>
            {enlace ? (
              <Link href={enlace} className="block text-xl font-bold text-foreground underline-offset-4 hover:text-primary hover:underline">
                {paciente ?? "Ver caso"}
              </Link>
            ) : (
              <p className="text-xl font-bold">{paciente ?? "Caso nuevo"}</p>
            )}
          </div>
        </div>
        <span className={cn("flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium", etiqueta.clase)}>
          {estado === "aplicada" && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden />}
          {estado === "error" && <XCircle className="h-3.5 w-3.5" aria-hidden />}
          {caducada && estado === "pendiente" ? "Caducada" : etiqueta.texto}
        </span>
      </header>

      <ul className="space-y-1.5 rounded-xl bg-muted/40 p-3 text-[15px] leading-snug">
        {propuesta.cambios.map((c) => (
          <li key={c.campo} className="break-words">
            <span className="font-medium text-muted-foreground">{etiquetaCampo(c.campo)}:</span>{" "}
            {!vacio(c.actual) && (
              <>
                <span className="text-muted-foreground line-through decoration-muted-foreground/40">{formatoValor(c.campo, c.actual)}</span>
                <span className="mx-1 font-bold text-muted-foreground" aria-label="cambia a">
                  →
                </span>
              </>
            )}
            <span className={cn("font-semibold", estilo.valor)}>{formatoValor(c.campo, c.propuesto)}</span>
          </li>
        ))}
      </ul>

      {error && estado === "error" && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {editando && accionable && propuesta.tipo === "caso" ? (
        <EditarPropuesta
          propuesta={propuesta}
          deshabilitado={ocupado}
          onCancelar={() => setEditando(false)}
          onEnviar={(mensaje) => {
            setEditando(false);
            onEditar(mensaje);
          }}
        />
      ) : (
        accionable && (
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Button
              type="button"
              size="lg"
              onClick={onAprobar}
              className={cn("h-12 w-full text-base text-white shadow-sm transition-transform active:scale-[0.98] sm:w-auto sm:min-w-44", estilo.boton)}
            >
              <Check className="mr-2 h-5 w-5" aria-hidden />
              Aprobar
            </Button>
            <div className="flex items-center justify-between gap-2 sm:justify-end">
              <span className="text-xs text-muted-foreground">{vigencia(propuesta.expira, ahora)}</span>
              <div className="flex gap-1">
                {propuesta.tipo === "caso" && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditando(true)}
                    disabled={ocupado}
                    title={ocupado ? "Espera a que responda el asistente" : undefined}
                  >
                    <Pencil className="mr-1 h-4 w-4" aria-hidden />
                    Editar
                  </Button>
                )}
                <Button type="button" variant="ghost" size="sm" onClick={onRechazar} className="text-red-700 hover:bg-red-50 hover:text-red-800">
                  <X className="mr-1 h-4 w-4" aria-hidden />
                  Rechazar
                </Button>
              </div>
            </div>
          </div>
        )
      )}

      {estado === "aplicando" && (
        <p className="flex items-center gap-2 text-sm text-blue-800">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Aplicando…
        </p>
      )}
    </section>
  );
}
