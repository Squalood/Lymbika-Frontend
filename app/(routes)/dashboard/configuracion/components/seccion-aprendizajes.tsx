"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Code2, Loader2, Pencil, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { guardarAprendizaje } from "@/app/data/actions/configuracion-actions";
import type { Aprendizaje, DatosAprendizajes } from "@/types/configuracion";
import { AREAS_EQUIPO, ETIQUETA_AREA, ETIQUETA_ORIGEN_APRENDIZAJE, ETIQUETA_TEMA_APRENDIZAJE } from "../esquemas";
import { Campo, SelectNativo, fechaHoraJuarez } from "./campos";

const ALCANCE: Record<string, string> = { equipo: "Todo el equipo", persona: "Una persona", area: "Un área" };

function alcanceDe(a: Aprendizaje) {
  if (a.alcance === "persona") return a.persona ? `Solo ${a.persona.nombre}` : "Una persona";
  if (a.alcance === "area") return a.area ? `Área: ${ETIQUETA_AREA[a.area] ?? a.area}` : "Un área";
  return ALCANCE.equipo;
}

/**
 * Aprendizajes del asistente (memoria con aprobación). El asistente los
 * propone cuando alguien del equipo lo corrige, rechaza o edita una
 * propuesta, sugiere algo o no supo responder; no cambian nada hasta que
 * dirección los aprueba aquí. Aprobados, el asistente los aplica según su
 * alcance (máximo 40 activos, los más recientes). Strapi valida que no
 * traigan datos de pacientes y deja cada cambio en la bitácora.
 */
export default function SeccionAprendizajes({ datos }: { datos: DatosAprendizajes | null }) {
  const router = useRouter();
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [editando, setEditando] = useState<string | null>(null);
  const [verRetirados, setVerRetirados] = useState(false);
  const [, startTransition] = useTransition();

  if (!datos) return <p className="text-sm text-muted-foreground">No pude cargar los aprendizajes. Si el backend aún no tiene esta función, se activa al desplegarlo.</p>;

  const propuestas = datos.lista.filter((a) => a.estado === "propuesta");
  const aprobados = datos.lista.filter((a) => a.estado === "aprobada");
  const retirados = datos.lista.filter((a) => a.estado === "retirada");
  const porId = new Map(datos.lista.map((a) => [a.documentId, a]));

  function guardar(a: Pick<Aprendizaje, "documentId">, cambios: Record<string, unknown>, exito: string) {
    setOcupado(a.documentId);
    startTransition(async () => {
      const r = await guardarAprendizaje(a.documentId, cambios).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      setOcupado(null);
      if (!r.ok) return void toast.error(r.error);
      toast.success(exito);
      setEditando(null);
      router.refresh();
    });
  }
  const aprobar = (a: Pick<Aprendizaje, "documentId">) => guardar(a, { estado: "aprobada" }, "Aprobado: el asistente ya lo aplica.");
  /** Aprobar de un clic lo que el resumen del viernes resuelve con una regla (uno tras otro, un solo aviso). */
  function aprobarVarios(ids: string[]) {
    setOcupado("varios");
    startTransition(async () => {
      let bien = 0;
      for (const id of ids) {
        const r = await guardarAprendizaje(id, { estado: "aprobada" }).catch(() => ({ ok: false as const, error: "" }));
        if (r.ok) bien++;
      }
      setOcupado(null);
      if (bien === ids.length) toast.success(`Aprobados ${bien}: el asistente ya los aplica.`);
      else toast.error(`Se aprobaron ${bien} de ${ids.length}. Revisa los que quedaron por aprobar.`);
      router.refresh();
    });
  }
  const retirar = (a: Aprendizaje) => guardar(a, { estado: "retirada" }, "Retirado: el asistente deja de aplicarlo.");

  const tarjeta = (a: Aprendizaje) => (
    <li key={a.documentId} className="space-y-2 p-3 text-sm">
      {editando === a.documentId ? (
        <Edicion a={a} ocupado={ocupado === a.documentId} onCancelar={() => setEditando(null)} onGuardar={(c) => guardar(a, c, "Guardado.")} />
      ) : (
        <>
          <p className="whitespace-pre-wrap break-words font-medium text-slate-900">{a.texto}</p>
          <div className="flex flex-wrap gap-1.5 text-xs">
            <Chip>{ETIQUETA_ORIGEN_APRENDIZAJE[a.origen] ?? a.origen}</Chip>
            <Chip>{ETIQUETA_TEMA_APRENDIZAJE[a.tema] ?? a.tema}</Chip>
            <Chip>{alcanceDe(a)}</Chip>
            {a.requiereCodigo && (
              <Chip className="border-amber-200 bg-amber-50 text-amber-900">
                <Code2 className="mr-1 inline h-3 w-3" aria-hidden />
                Necesita código
              </Chip>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {a.estado === "aprobada"
              ? `Aprobó ${a.aprobadoPor ?? "dirección"} · ${fechaHoraJuarez(a.aprobadoEn)}`
              : `Propuso ${a.propuestoPor ?? "el asistente"} · ${fechaHoraJuarez(a.creadoEn)}`}
          </p>
          {a.requiereCodigo && a.estado === "propuesta" && (
            <p className="text-xs text-amber-900">Una regla no lo resuelve del todo: también hay que pedirlo como mejora del sistema.</p>
          )}
          <div className="flex flex-wrap gap-2">
            {a.estado !== "aprobada" && (
              <Button size="sm" onClick={() => aprobar(a)} disabled={ocupado === a.documentId}>
                {ocupado === a.documentId ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : a.estado === "retirada" ? <Undo2 className="mr-1 h-4 w-4" aria-hidden /> : <Check className="mr-1 h-4 w-4" aria-hidden />}
                {a.estado === "retirada" ? "Volver a aprobar" : "Aprobar"}
              </Button>
            )}
            <Button size="sm" variant="outline" onClick={() => setEditando(a.documentId)} disabled={ocupado === a.documentId}>
              <Pencil className="mr-1 h-4 w-4" aria-hidden />
              Editar
            </Button>
            {a.estado !== "retirada" && (
              <Button size="sm" variant="ghost" onClick={() => retirar(a)} disabled={ocupado === a.documentId}>
                <X className="mr-1 h-4 w-4" aria-hidden />
                Retirar
              </Button>
            )}
          </div>
        </>
      )}
    </li>
  );

  const lleno = datos.aprobados >= datos.maximo;
  const r = datos.resumen;
  const pendientesDelResumen = r ? r.aprobarConUnClic.filter((x) => porId.get(x.documentId)?.estado === "propuesta") : [];

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        El asistente propone una regla cuando alguien lo corrige, rechaza o edita una propuesta, o cuando no supo responder. No cambia nada hasta que la apruebas; aprobada, la aplica para quien le toca. Nunca salen de mensajes de pacientes ni del grupo de WhatsApp.
      </p>
      <p className={cn("rounded-xl border p-3 text-sm", lleno ? "border-amber-200 bg-amber-50 text-amber-900" : "bg-background")}>
        Activos: <strong>{datos.aprobados}</strong> de {datos.maximo}.{" "}
        {lleno ? "Llegaste al tope: el asistente usa los 40 más recientes; retira los que ya no sirvan." : "El asistente usa los más recientes primero."}
      </p>

      {r && (
        <section aria-labelledby="ap-resumen" className="space-y-2 rounded-xl border bg-blue-50/40 p-3">
          <h3 id="ap-resumen" className="font-semibold text-slate-900">
            Resumen del viernes {r.fecha && <span className="text-sm font-normal text-muted-foreground">({r.fecha})</span>}
          </h3>
          {r.items.length > 0 && (
            <ol className="list-decimal space-y-1 pl-5 text-sm">
              {r.items.map((i, n) => (
                <li key={n}>
                  {i.texto}
                  {i.siguientePaso && <span className="block text-xs text-muted-foreground">{i.siguientePaso}</span>}
                </li>
              ))}
            </ol>
          )}
          {r.notas.length > 0 && <p className="text-xs text-muted-foreground">{r.notas.join(" ")}</p>}
          {pendientesDelResumen.length > 0 && (
            <Button size="sm" onClick={() => aprobarVarios(pendientesDelResumen.map((x) => x.documentId))} disabled={ocupado !== null}>
              {ocupado === "varios" ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <Check className="mr-1 h-4 w-4" aria-hidden />}
              Aprobar los {pendientesDelResumen.length} que se resuelven con una regla
            </Button>
          )}
          {r.necesitanCodigo.length > 0 && (
            <p className="text-xs text-amber-900">
              Necesitan código ({r.necesitanCodigo.length}): {r.necesitanCodigo.map((x) => x.texto).join(" · ")}
            </p>
          )}
        </section>
      )}

      <section aria-labelledby="ap-propuestas" className="space-y-2">
        <h3 id="ap-propuestas" className="font-semibold text-slate-900">
          Por aprobar ({propuestas.length})
        </h3>
        {propuestas.length === 0 ? <p className="text-sm text-muted-foreground">No hay propuestas pendientes.</p> : <ul className="divide-y rounded-xl border bg-background">{propuestas.map(tarjeta)}</ul>}
      </section>

      <section aria-labelledby="ap-aprobados" className="space-y-2">
        <h3 id="ap-aprobados" className="font-semibold text-slate-900">
          Aprobados ({aprobados.length})
        </h3>
        {aprobados.length === 0 ? <p className="text-sm text-muted-foreground">Todavía no hay aprendizajes aprobados.</p> : <ul className="divide-y rounded-xl border bg-background">{aprobados.map(tarjeta)}</ul>}
      </section>

      {retirados.length > 0 && (
        <section className="space-y-2">
          <button type="button" onClick={() => setVerRetirados((v) => !v)} className="text-sm text-primary underline-offset-4 hover:underline">
            {verRetirados ? "Ocultar" : "Ver"} retirados ({retirados.length})
          </button>
          {verRetirados && <ul className="divide-y rounded-xl border bg-background opacity-80">{retirados.map(tarjeta)}</ul>}
        </section>
      )}
    </div>
  );
}

function Chip({ className, children }: { className?: string; children: React.ReactNode }) {
  return <span className={cn("rounded-full border border-slate-200 bg-slate-50 px-2 py-0.5 text-slate-700", className)}>{children}</span>;
}

function Edicion({ a, ocupado, onCancelar, onGuardar }: { a: Aprendizaje; ocupado: boolean; onCancelar: () => void; onGuardar: (c: Record<string, unknown>) => void }) {
  const [texto, setTexto] = useState(a.texto);
  const [alcance, setAlcance] = useState(a.alcance);
  const [area, setArea] = useState(a.area ?? "");
  const id = `ap-${a.documentId}`;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const c: Record<string, unknown> = {};
    if (texto.trim() !== a.texto) c.texto = texto.trim();
    if (alcance !== a.alcance || (alcance === "area" && area !== (a.area ?? ""))) {
      c.alcance = alcance;
      if (alcance === "area") c.area = area;
    }
    if (!Object.keys(c).length) return onCancelar();
    if (c.texto !== undefined && String(c.texto).length < 10) return void toast.error("Escríbelo como una regla de al menos 10 caracteres.");
    if (alcance === "area" && !area) return void toast.error("Elige el área.");
    onGuardar(c);
  }

  return (
    <form onSubmit={enviar} noValidate className="space-y-3">
      <Campo id={`${id}-t`} etiqueta="Regla" ayuda="Sin nombres de pacientes, teléfonos, folios ni datos clínicos.">
        <Textarea id={`${id}-t`} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={500} rows={3} />
      </Campo>
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id={`${id}-a`} etiqueta="Aplica a">
          <SelectNativo id={`${id}-a`} value={alcance} onChange={(e) => setAlcance(e.target.value as Aprendizaje["alcance"])}>
            <option value="equipo">{ALCANCE.equipo}</option>
            <option value="persona">{a.persona ? `Solo ${a.persona.nombre}` : "Quien lo propuso"}</option>
            <option value="area">{ALCANCE.area}</option>
          </SelectNativo>
        </Campo>
        {alcance === "area" && (
          <Campo id={`${id}-ar`} etiqueta="Área">
            <SelectNativo id={`${id}-ar`} value={area} onChange={(e) => setArea(e.target.value)}>
              <option value="">Elige…</option>
              {AREAS_EQUIPO.map((x) => (
                <option key={x} value={x}>
                  {ETIQUETA_AREA[x] ?? x}
                </option>
              ))}
            </SelectNativo>
          </Campo>
        )}
      </div>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="ghost" size="sm" onClick={onCancelar} disabled={ocupado}>
          Cancelar
        </Button>
        <Button type="submit" size="sm" disabled={ocupado}>
          {ocupado && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
          Guardar
        </Button>
      </div>
    </form>
  );
}
