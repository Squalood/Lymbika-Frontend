"use client";

import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { CANAL, ESTADO_COORDINADOR, ETAPAS } from "@/lib/case/labels";
import { inputLocalAIso, isoAInputLocal } from "@/lib/case/operations";
import { CAMPOS_PROPUESTA, type CampoPropuesta, type PropuestaParaUI } from "@/types/agente";
import type { CaseCanal } from "@/types/case";
import { ETIQUETA_CAMPO } from "./formato-cambio";
import { pacienteDeFolio } from "./sin-folio";

/**
 * Editar no cambia la propuesta: su token va firmado y cualquier cambio lo
 * invalida. Arma un mensaje para que el asistente genere una propuesta nueva
 * con estos valores, que el usuario tendrá que aprobar otra vez. Así siguen
 * aplicando la lista blanca de campos, la verificación de versión del caso y
 * el registro en la bitácora.
 *
 * El mensaje se ve en la burbuja del usuario: identifica el caso por paciente
 * y tipo de propuesta, sin folio ni id P-…; el modelo la reconoce por el
 * historial de la conversación (es la última propuesta de ese caso).
 */

const selectClass =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const DIA = /^\d{4}-\d{2}-\d{2}$/;

/** Valor de la propuesta → valor del input. */
function aInput(campo: CampoPropuesta, valor: unknown): string | boolean {
  if (campo === "surgeryDateConfirmed") return valor === true;
  if (valor === null || valor === undefined) return "";
  if (campo === "surgeryDate" && typeof valor === "string") {
    return DIA.test(valor) ? `${valor}T12:00` : isoAInputLocal(valor);
  }
  if (campo === "nextActionOwner" && typeof valor === "object" && "nombre" in valor) {
    return String((valor as { nombre: unknown }).nombre);
  }
  return String(valor);
}

/** Valor del input → valor que se le pide al asistente (null = dejar vacío). */
function aValor(campo: CampoPropuesta, valor: string | boolean): string | boolean | null {
  if (campo === "surgeryDateConfirmed") return valor === true;
  const texto = String(valor).trim();
  if (!texto) return null;
  if (campo === "surgeryDate") return inputLocalAIso(texto);
  return texto;
}

/** Solo las propuestas de caso se editan; sus campos son los de la lista blanca. */
export function camposDeCaso(propuesta: PropuestaParaUI): CampoPropuesta[] {
  return propuesta.cambios
    .map((c) => c.campo)
    .filter((c): c is CampoPropuesta => (CAMPOS_PROPUESTA as readonly string[]).includes(c));
}

export function mensajeDeEdicion(
  propuesta: PropuestaParaUI,
  valores: Partial<Record<CampoPropuesta, string | boolean | null>>,
  comentario: string
): string {
  const paciente = propuesta.folio ? pacienteDeFolio(propuesta.folio) : null;
  const deQuien = paciente ? ` de ${paciente}` : " de este caso";
  const lineas = camposDeCaso(propuesta).map((campo) => {
    const v = valores[campo];
    const texto = v === null || v === undefined ? "vacío (null)" : JSON.stringify(v);
    return `- ${campo} (${ETIQUETA_CAMPO[campo]}): ${texto}`;
  });
  return [
    `Corrige la última propuesta «${propuesta.titulo}»${deQuien}: no la apliques.`,
    `Genera una propuesta nueva para ese caso con exactamente estos valores:`,
    ...lineas,
    comentario.trim() ? `Comentario: ${comentario.trim()}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

type Props = {
  propuesta: PropuestaParaUI;
  deshabilitado?: boolean;
  onEnviar: (mensaje: string) => void;
  onCancelar: () => void;
};

export default function EditarPropuesta({ propuesta, deshabilitado, onEnviar, onCancelar }: Props) {
  const idBase = useId();
  const campos = camposDeCaso(propuesta);
  const [valores, setValores] = useState<Partial<Record<CampoPropuesta, string | boolean>>>(() =>
    Object.fromEntries(
      propuesta.cambios
        .filter((c) => (campos as string[]).includes(c.campo))
        .map((c) => [c.campo, aInput(c.campo as CampoPropuesta, c.propuesto)])
    )
  );
  const [comentario, setComentario] = useState("");

  const poner = (campo: CampoPropuesta, valor: string | boolean) =>
    setValores((v) => ({ ...v, [campo]: valor }));

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const finales = Object.fromEntries(
      campos.map((campo) => [campo, aValor(campo, valores[campo] ?? "")])
    ) as Partial<Record<CampoPropuesta, string | boolean | null>>;
    onEnviar(mensajeDeEdicion(propuesta, finales, comentario));
  }

  function control(campo: CampoPropuesta) {
    const id = `${idBase}-${campo}`;
    const valor = valores[campo];
    switch (campo) {
      case "estado":
        return (
          <select id={id} className={selectClass} value={String(valor ?? "")} onChange={(e) => poner(campo, e.target.value)}>
            {ETAPAS.map((etapa) => (
              <optgroup key={etapa.clave} label={etapa.label}>
                {etapa.estados.map((estado) => (
                  <option key={estado} value={estado}>
                    {ESTADO_COORDINADOR[estado]}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        );
      case "channel":
        return (
          <select id={id} className={selectClass} value={String(valor ?? "")} onChange={(e) => poner(campo, e.target.value)}>
            <option value="">Sin registrar</option>
            {(Object.keys(CANAL) as CaseCanal[]).map((canal) => (
              <option key={canal} value={canal}>
                {CANAL[canal]}
              </option>
            ))}
          </select>
        );
      case "nextActionDue":
      case "nextReviewDate":
        return <Input id={id} type="date" value={String(valor ?? "")} onChange={(e) => poner(campo, e.target.value)} />;
      case "surgeryDate":
        return (
          <Input id={id} type="datetime-local" value={String(valor ?? "")} onChange={(e) => poner(campo, e.target.value)} />
        );
      case "surgeryDateConfirmed":
        return (
          <label htmlFor={id} className="flex h-10 items-center gap-2 text-sm">
            <input id={id} type="checkbox" className="h-4 w-4" checked={valor === true} onChange={(e) => poner(campo, e.target.checked)} />
            Confirmada
          </label>
        );
      case "nextActionOwner":
        return (
          <Input
            id={id}
            value={String(valor ?? "")}
            maxLength={80}
            placeholder="Nombre de la persona del equipo"
            onChange={(e) => poner(campo, e.target.value)}
          />
        );
      default:
        return (
          <Textarea
            id={id}
            value={String(valor ?? "")}
            maxLength={500}
            rows={2}
            onChange={(e) => poner(campo, e.target.value)}
          />
        );
    }
  }

  return (
    <form onSubmit={enviar} className="space-y-3 rounded-lg border bg-muted/40 p-3">
      <p className="text-xs text-muted-foreground">
        Se pedirá al asistente una propuesta nueva con estos valores. Tendrás que aprobarla otra
        vez; esta quedará como reemplazada.
      </p>
      {campos.map((campo) => (
        <div key={campo} className="space-y-1">
          <label htmlFor={`${idBase}-${campo}`} className="text-sm font-medium">
            {ETIQUETA_CAMPO[campo]}
          </label>
          {control(campo)}
        </div>
      ))}
      <div className="space-y-1">
        <label htmlFor={`${idBase}-comentario`} className="text-sm font-medium">
          Comentario para el asistente <span className="font-normal text-muted-foreground">(opcional)</span>
        </label>
        <Textarea
          id={`${idBase}-comentario`}
          value={comentario}
          maxLength={500}
          rows={2}
          onChange={(e) => setComentario(e.target.value)}
        />
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancelar} disabled={deshabilitado}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={deshabilitado}>
          Pedir propuesta corregida
        </Button>
      </div>
    </form>
  );
}
