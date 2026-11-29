"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Loader2, Pencil, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { EstadoPropuesta, PropuestaParaUI } from "@/types/agente";
import EditarPropuesta from "./editar-propuesta";
import { ETIQUETA_CAMPO, formatoValor, vigencia } from "./formato-cambio";

const ETIQUETA_ESTADO: Record<EstadoPropuesta, { texto: string; clase: string }> = {
  pendiente: { texto: "Pendiente de aprobar", clase: "bg-amber-100 text-amber-900" },
  aplicando: { texto: "Aplicando…", clase: "bg-blue-100 text-blue-900" },
  aplicada: { texto: "Aplicada", clase: "bg-emerald-100 text-emerald-900" },
  rechazada: { texto: "Rechazada", clase: "bg-gray-200 text-gray-700" },
  reemplazada: { texto: "Reemplazada", clase: "bg-gray-200 text-gray-700" },
  error: { texto: "No se aplicó", clase: "bg-red-100 text-red-900" },
};

/** Tras el primer clic en Aprobar, cuánto espera la confirmación. */
const CONFIRMAR_MS = 5000;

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
  const [confirmando, setConfirmando] = useState(false);
  const [editando, setEditando] = useState(false);
  const [ahora, setAhora] = useState(() => Date.now());

  // Refresca la vigencia cada minuto.
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 60_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    if (!confirmando) return;
    const t = setTimeout(() => setConfirmando(false), CONFIRMAR_MS);
    return () => clearTimeout(t);
  }, [confirmando]);

  const caducada = new Date(propuesta.expira).getTime() <= ahora;
  // Tras un error transitorio se puede reintentar: el servicio no duplica
  // (opKey por propuesta) y responde `duplicado` si ya se había aplicado.
  const accionable =
    (estado === "pendiente" || (estado === "error" && reintentable)) && !caducada;
  const etiqueta = ETIQUETA_ESTADO[estado];

  function aprobar() {
    if (!confirmando) {
      setConfirmando(true);
      return;
    }
    setConfirmando(false);
    onAprobar();
  }

  return (
    <section
      aria-label={`Propuesta ${propuesta.propuestaId}`}
      className="space-y-3 rounded-xl border bg-background p-4 shadow-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold">Propuesta de cambio</span>
          <Link
            href={`/dashboard/operations/${propuesta.casoDocumentId}`}
            className="text-sm text-primary underline-offset-4 hover:underline"
          >
            {propuesta.folio ?? "Ver caso"}
          </Link>
        </div>
        <div className="flex items-center gap-2">
          {accionable && (
            <span className="text-xs text-muted-foreground">{vigencia(propuesta.expira, ahora)}</span>
          )}
          <Badge variant="secondary" className={etiqueta.clase}>
            {caducada && estado === "pendiente" ? "Caducada" : etiqueta.texto}
          </Badge>
        </div>
      </header>

      {propuesta.nota && (
        <p className="whitespace-pre-wrap rounded-md bg-muted/50 p-2 text-sm text-muted-foreground">
          {propuesta.nota}
        </p>
      )}

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted-foreground">
              <th className="py-1 pr-3 font-medium">Campo</th>
              <th className="py-1 pr-3 font-medium">Actual</th>
              <th className="py-1 font-medium">Propuesto</th>
            </tr>
          </thead>
          <tbody>
            {propuesta.cambios.map((c) => (
              <tr key={c.campo} className="border-t align-top">
                <td className="py-1.5 pr-3 font-medium">{ETIQUETA_CAMPO[c.campo]}</td>
                <td className="py-1.5 pr-3 text-muted-foreground line-through decoration-muted-foreground/50">
                  {formatoValor(c.campo, c.actual)}
                </td>
                <td className="py-1.5">
                  <span className="inline-flex items-start gap-1 font-medium">
                    <ArrowRight className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" aria-hidden />
                    <span className="whitespace-pre-wrap">{formatoValor(c.campo, c.propuesto)}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {error && estado === "error" && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}

      {editando && accionable ? (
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
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={onRechazar}>
              <X className="mr-1 h-4 w-4" aria-hidden />
              Rechazar
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setEditando(true)}
              disabled={ocupado}
              title={ocupado ? "Espera a que responda el asistente" : undefined}
            >
              <Pencil className="mr-1 h-4 w-4" aria-hidden />
              Editar
            </Button>
            <Button
              type="button"
              size="sm"
              onClick={aprobar}
              className={confirmando ? "bg-emerald-600 hover:bg-emerald-700" : undefined}
            >
              <Check className="mr-1 h-4 w-4" aria-hidden />
              {confirmando ? "Confirmar: aplicar al caso" : "Aprobar"}
            </Button>
          </div>
        )
      )}

      {estado === "aplicando" && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
          Aplicando cambios al caso…
        </p>
      )}
    </section>
  );
}
