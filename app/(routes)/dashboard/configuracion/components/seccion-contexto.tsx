"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Eye, Loader2, Lock, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { decidirPropuestaContexto, guardarContexto, verVersionContexto } from "@/app/data/actions/configuracion-actions";
import type { ClaveSeccionContexto, DatosContexto, SeccionContexto } from "@/types/configuracion";
import { Campo, fechaHoraJuarez } from "./campos";

const CLAVES: ClaveSeccionContexto[] = ["rumbo", "compromisos", "quien", "reglas"];

const TITULOS: Record<ClaveSeccionContexto, string> = {
  rumbo: "Rumbo (objetivos con meta)",
  compromisos: "Compromisos (proyecto, responsable, fecha)",
  quien: "Quién hace qué",
  reglas: "Reglas de la casa",
};

const AYUDA: Record<ClaveSeccionContexto, string> = {
  rumbo: "Un objetivo por renglón, empezando con «-» y con su meta. Ej.: «- Red de médicos generales: 40 activos al 31 de marzo».",
  compromisos: "Un compromiso por renglón con «-»: proyecto · responsable · fecha. Ej.: «- Página de la clínica digital · Adilene · 19 dic».",
  quien: "Qué lleva cada persona y a quién se le pide qué.",
  reglas: "Cómo se trabaja aquí: lo que siempre o nunca se hace.",
};

const MAX = 10_000;

const enOrden = (s: SeccionContexto[] | undefined) => CLAVES.map((clave) => s?.find((x) => x.clave === clave) ?? { clave, texto: "", confidencial: false });

/**
 * Contexto de empresa: lo que la empresa está construyendo y por qué. Lo leen
 * el asistente (en vez del documento V3) y el planeador de cada mañana. Cada
 * guardado es una versión nueva; las anteriores se pueden ver y usar como
 * base. Una sección confidencial solo la ve quien tiene acceso a lo
 * confidencial. Este texto vive solo en la base de datos.
 */
export default function SeccionContexto({ datos }: { datos: DatosContexto | null }) {
  const router = useRouter();
  const [secciones, setSecciones] = useState<SeccionContexto[]>(() => enOrden(datos?.actual?.secciones));
  const [nota, setNota] = useState("");
  const [viendo, setViendo] = useState<{ version: number; secciones: SeccionContexto[] } | null>(null);
  const [cargando, setCargando] = useState<number | null>(null);
  const [guardando, startTransition] = useTransition();
  const [decidiendo, startDecision] = useTransition();

  if (!datos) return <p className="text-sm text-muted-foreground">No pude cargar el contexto de empresa. Si el backend aún no tiene esta función, se activa al desplegarlo.</p>;

  const original = enOrden(datos.actual?.secciones);
  const cambio = secciones.some((s, i) => s.texto !== original[i].texto || s.confidencial !== original[i].confidencial);

  function cambiar(i: number, parcial: Partial<SeccionContexto>) {
    setSecciones((l) => l.map((s, j) => (j === i ? { ...s, ...parcial } : s)));
  }

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!cambio) return void toast.info("No hay cambios.");
    if (secciones.some((s) => s.texto.length > MAX)) return void toast.error(`Cada sección tiene un máximo de ${MAX.toLocaleString("es-MX")} caracteres.`);
    startTransition(async () => {
      const r = await guardarContexto(secciones, nota).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      if (!r.ok) return void toast.error(r.error);
      toast.success(`Guardado como versión ${r.version}. El asistente y el planeador ya la usan.`);
      setNota("");
      router.refresh();
    });
  }

  function decidir(documentId: string, accion: "aceptar" | "rechazar") {
    startDecision(async () => {
      const r = await decidirPropuestaContexto(documentId, accion).catch(() => ({ ok: false as const, error: "No se pudo guardar." }));
      if (!r.ok) return void toast.error(r.error);
      toast.success(accion === "aceptar" ? (r.version ? `Aceptada: ahora es la versión ${r.version}.` : "Aceptada (no cambiaba nada).") : "Propuesta rechazada.");
      router.refresh();
    });
  }

  async function ver(version: number) {
    setCargando(version);
    const v = await verVersionContexto(version).catch(() => null);
    setCargando(null);
    if (!v) return void toast.error("No pude cargar esa versión.");
    setViendo({ version, secciones: enOrden(v.secciones) });
  }

  return (
    <div className="space-y-5">
      <p className="text-sm text-muted-foreground">
        Qué está construyendo la empresa y por qué. Lo lee el asistente (en lugar del documento V3) y el planeador para proponer el trabajo de cada quien. Una sección confidencial solo la ve quien tiene acceso a lo confidencial.
      </p>
      <p className="rounded-xl border bg-background p-3 text-sm">
        {datos.actual ? (
          <>
            Versión vigente: <strong>{datos.actual.version}</strong> · {datos.actual.autor ?? "sin autor"} · {fechaHoraJuarez(datos.actual.fecha)}
            {datos.actual.nota && <span className="text-muted-foreground"> · {datos.actual.nota}</span>}
          </>
        ) : (
          "Todavía no hay contexto capturado: mientras tanto el asistente usa el documento V3."
        )}
      </p>

      {datos.propuestas.length > 0 && (
        <section aria-labelledby="ctx-propuestas" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3">
          <h3 id="ctx-propuestas" className="font-semibold text-slate-900">
            Cambios propuestos
          </h3>
          <p className="text-sm text-slate-700">Vienen de propuestas del viernes que aprobaste. No entran al contexto hasta que los aceptes.</p>
          <ul className="space-y-2">
            {datos.propuestas.map((p) => {
              const base = enOrden(datos.actual?.secciones);
              const cambiadas = enOrden(p.secciones).filter((s, i) => s.texto !== base[i].texto);
              return (
                <li key={p.documentId} className="space-y-2 rounded-lg border bg-background p-3 text-sm">
                  <p className="font-medium">{p.nota ?? `Propuesta v${p.version}`}</p>
                  {cambiadas.map((s) => {
                    const antes = base.find((b) => b.clave === s.clave)?.texto ?? "";
                    const nuevo = s.texto.startsWith(antes) ? s.texto.slice(antes.length).trim() : s.texto;
                    return (
                      <p key={s.clave} className="whitespace-pre-wrap break-words text-slate-700">
                        <span className="text-muted-foreground">{TITULOS[s.clave]}: </span>
                        {nuevo}
                      </p>
                    );
                  })}
                  <div className="flex justify-end gap-2">
                    <Button type="button" size="sm" variant="ghost" onClick={() => decidir(p.documentId, "rechazar")} disabled={decidiendo}>
                      <X className="mr-1 h-4 w-4" aria-hidden />
                      Rechazar
                    </Button>
                    <Button type="button" size="sm" onClick={() => decidir(p.documentId, "aceptar")} disabled={decidiendo || cambio}>
                      {decidiendo ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <Check className="mr-1 h-4 w-4" aria-hidden />}
                      Aceptar
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
          {cambio && <p className="text-xs text-muted-foreground">Guarda o descarta tus cambios del editor antes de aceptar una propuesta.</p>}
        </section>
      )}

      <form onSubmit={enviar} noValidate className="space-y-4">
        {secciones.map((s, i) => (
          <div key={s.clave} className="space-y-2 rounded-xl border bg-background p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor={`ctx-${s.clave}`} className="font-semibold text-slate-900">
                {TITULOS[s.clave]}
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Lock className="h-4 w-4 text-muted-foreground" aria-hidden />
                Confidencial
                <Switch checked={s.confidencial} onCheckedChange={(v) => cambiar(i, { confidencial: v })} aria-label={`${TITULOS[s.clave]}: confidencial`} />
              </label>
            </div>
            <Textarea id={`ctx-${s.clave}`} value={s.texto} onChange={(e) => cambiar(i, { texto: e.target.value })} rows={s.clave === "rumbo" || s.clave === "compromisos" ? 7 : 5} maxLength={MAX} />
            <p className="flex justify-between gap-2 text-xs text-muted-foreground">
              <span>{AYUDA[s.clave]}</span>
              <span className="shrink-0">{s.texto.length.toLocaleString("es-MX")}/{MAX.toLocaleString("es-MX")}</span>
            </p>
          </div>
        ))}
        <Campo id="ctx-nota" etiqueta="Qué cambió (opcional)" ayuda="Queda en la bitácora junto con quién guardó la versión.">
          <Input id="ctx-nota" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} placeholder="Ej.: nueva meta de médicos generales" />
        </Campo>
        <div className="flex justify-end gap-2">
          {cambio && (
            <Button type="button" variant="ghost" onClick={() => setSecciones(original)} disabled={guardando}>
              Descartar cambios
            </Button>
          )}
          <Button type="submit" disabled={guardando || !cambio}>
            {guardando && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
            Guardar versión nueva
          </Button>
        </div>
      </form>

      {datos.versiones.length > 0 && (
        <section aria-labelledby="ctx-versiones" className="space-y-2">
          <h3 id="ctx-versiones" className="font-semibold text-slate-900">
            Versiones
          </h3>
          <ul className="divide-y rounded-xl border bg-background">
            {datos.versiones.map((v) => (
              <li key={v.documentId} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
                <span>
                  <strong>v{v.version}</strong> {v.estado === "vigente" ? "· vigente" : ""} · {v.autor ?? "sin autor"} · {fechaHoraJuarez(v.fecha)}
                  {v.nota && <span className="text-muted-foreground"> · {v.nota}</span>}
                </span>
                <Button size="sm" variant="outline" onClick={() => ver(v.version)} disabled={cargando !== null}>
                  {cargando === v.version ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <Eye className="mr-1 h-4 w-4" aria-hidden />}
                  Ver
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {viendo && (
        <section aria-labelledby="ctx-viendo" className="space-y-3 rounded-xl border bg-slate-50 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="ctx-viendo" className="font-semibold text-slate-900">
              Versión {viendo.version}
            </h3>
            <div className="flex gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  setSecciones(viendo.secciones);
                  setViendo(null);
                  toast.info("Copiada al editor. Revisa y guarda para que sea la vigente.");
                }}
              >
                Usar como base
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setViendo(null)}>
                Cerrar
              </Button>
            </div>
          </div>
          {viendo.secciones.map((s) => (
            <div key={s.clave} className="space-y-1 text-sm">
              <p className="font-medium">
                {TITULOS[s.clave]} {s.confidencial && <span className="text-xs text-muted-foreground">(confidencial)</span>}
              </p>
              <p className="whitespace-pre-wrap break-words text-slate-700">{s.texto || "—"}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
