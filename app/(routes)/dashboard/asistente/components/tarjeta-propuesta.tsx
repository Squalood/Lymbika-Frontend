"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, Pencil, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { EstadoPropuesta, PropuestaParaUI } from "@/types/agente";
import EditarPropuesta from "./editar-propuesta";
import { etiquetaCampo, formatoValor, vigencia } from "./formato-cambio";
import { hrefCaso } from "./texto-seguro";

const ETIQUETA_ESTADO: Record<EstadoPropuesta, { texto: string; clase: string }> = {
  pendiente: { texto: "Por aprobar", clase: "bg-amber-100 text-amber-900" },
  aplicando: { texto: "Aplicando…", clase: "bg-blue-100 text-blue-900" },
  aplicada: { texto: "Aplicada", clase: "bg-emerald-100 text-emerald-900" },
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
 * Tarjeta simple: folio grande, una línea por cambio ("Estado: Paciente
 * decidiendo → Programado"), Aprobar grande y Editar/Rechazar secundarios.
 * Solo las propuestas de caso se editan; las de estudio, tarea o alta se
 * rechazan y se piden de nuevo.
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
  const enlace = propuesta.casoDocumentId ? hrefCaso(propuesta.folio, propuesta.casoDocumentId) : null;

  return (
    <section
      aria-label={`${propuesta.titulo} ${propuesta.folio ?? ""}`}
      className={cn(
        "space-y-3 rounded-2xl border bg-background p-4 shadow-sm",
        estado === "aplicada" && "border-emerald-300",
        accionable && "border-amber-300"
      )}
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">{propuesta.titulo}</p>
          {enlace ? (
            <Link href={enlace} className="text-xl font-bold text-primary underline-offset-4 hover:underline">
              {propuesta.folio ?? "Ver caso"}
            </Link>
          ) : (
            <p className="text-xl font-bold">{propuesta.folio ?? "Caso nuevo"}</p>
          )}
        </div>
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", etiqueta.clase)}>
          {caducada && estado === "pendiente" ? "Caducada" : etiqueta.texto}
        </span>
      </header>

      <ul className="space-y-1.5 text-[15px] leading-snug">
        {propuesta.cambios.map((c) => (
          <li key={c.campo} className="break-words">
            <span className="font-medium">{etiquetaCampo(c.campo)}:</span>{" "}
            {!vacio(c.actual) && (
              <>
                <span className="text-muted-foreground">{formatoValor(c.campo, c.actual)}</span>
                <span className="mx-1 text-primary" aria-label="cambia a">
                  →
                </span>
              </>
            )}
            <span className="font-semibold">{formatoValor(c.campo, c.propuesto)}</span>
          </li>
        ))}
      </ul>

      {error && estado === "error" && (
        <p role="alert" className="text-sm text-red-700">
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
            <Button type="button" size="lg" onClick={onAprobar} className="h-12 w-full text-base sm:w-auto sm:min-w-44">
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
                <Button type="button" variant="ghost" size="sm" onClick={onRechazar}>
                  <X className="mr-1 h-4 w-4" aria-hidden />
                  Rechazar
                </Button>
              </div>
            </div>
          </div>
        )
      )}

      {estado === "aplicando" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Aplicando…
        </p>
      )}
    </section>
  );
}
