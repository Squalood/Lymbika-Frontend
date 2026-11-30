"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileUp, Loader2, Save, UserRound, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { guardarRutinasIndividuales, vistaPreviaRutinas } from "@/app/data/actions/configuracion-actions";
import type { PersonaEquipo, PersonaRutina, RutinasCargadas, TipoRegistro, VistaPreviaRutinas } from "@/types/configuracion";
import { ETIQUETA_AREA, ETIQUETA_NIVEL, MAX_ARCHIVO_RUTINAS } from "../esquemas";
import { Campo, SelectNativo, fechaHoraJuarez } from "./campos";

/**
 * Funciones y horarios: el documento de rutinas individuales (p. ej. LOS-002)
 * que el asistente usa para saber qué le toca a cada quien, a qué hora y qué
 * debe registrar. Strapi lee el .docx (o el .json) y devuelve una vista previa;
 * aquí solo se confirma quién es quién en el equipo y si se aplica el horario
 * al perfil. Nada se escribe hasta "Guardar".
 */

type Props = {
  cargado: RutinasCargadas | null;
  tiposRegistro: TipoRegistro[];
  equipo: PersonaEquipo[];
};

type Fila = PersonaRutina & { persona: string; aplicarPerfil: boolean };

const ACEPTA = ".docx,.json,application/json,application/vnd.openxmlformats-officedocument.wordprocessingml.document";

/** File → base64 sin el prefijo "data:…;base64,". */
function leerBase64(archivo: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => {
      const url = String(lector.result ?? "");
      resolve(url.slice(url.indexOf(",") + 1));
    };
    lector.onerror = () => reject(lector.error);
    lector.readAsDataURL(archivo);
  });
}

function Chips({ tipos, etiqueta }: { tipos: string[]; etiqueta: (t: string) => string }) {
  if (!tipos.length) return <span className="text-xs text-muted-foreground">Sin registros definidos</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {tipos.map((t) => (
        <span key={t} className="rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 ring-1 ring-teal-200">
          {etiqueta(t)}
        </span>
      ))}
    </span>
  );
}

function textoPerfil(p: PersonaRutina["perfil"]): string | null {
  if (!p) return null;
  const partes = [
    p.bloqueInicio && p.bloqueFin ? `${p.bloqueInicio}–${p.bloqueFin}` : null,
    p.horasJornada != null ? `${p.horasJornada} h` : null,
    p.areas?.length ? p.areas.map((a) => ETIQUETA_AREA[a] ?? a).join(", ") : null,
    p.nivel ? `nivel ${ETIQUETA_NIVEL[p.nivel] ?? p.nivel}` : null,
    p.veConfidencial ? "ve lo confidencial" : null,
  ].filter(Boolean);
  return partes.length ? partes.join(" · ") : null;
}

export default function SeccionFunciones({ cargado, tiposRegistro, equipo }: Props) {
  const router = useRouter();
  const archivoRef = useRef<HTMLInputElement>(null);
  const [leyendo, setLeyendo] = useState(false);
  const [vista, setVista] = useState<VistaPreviaRutinas | null>(null);
  const [filas, setFilas] = useState<Fila[]>([]);
  const [guardando, startTransition] = useTransition();

  const etiquetas = new Map(tiposRegistro.map((t) => [t.tipo, t.etiqueta]));
  const etiqueta = (t: string) => etiquetas.get(t) ?? t.replace(/_/g, " ");
  const activos = equipo.filter((p) => p.activo);

  async function alElegir(ev: React.ChangeEvent<HTMLInputElement>) {
    const archivo = ev.target.files?.[0];
    ev.target.value = "";
    if (!archivo) return;
    if (!/\.(docx|json)$/i.test(archivo.name)) return void toast.error("Sube el documento en .docx o .json.");
    if (archivo.size > MAX_ARCHIVO_RUTINAS) return void toast.error("El archivo pesa más de 2 MB.");
    setLeyendo(true);
    try {
      const contenido = await leerBase64(archivo);
      const r = await vistaPreviaRutinas(archivo.name, contenido);
      if (!r.ok) return void toast.error(r.error);
      setVista(r.vista);
      setFilas(
        r.vista.personas.map((p) => {
          const sugerido = p.sugerido && activos.some((a) => a.documentId === p.sugerido) ? p.sugerido : "";
          return { ...p, persona: sugerido, aplicarPerfil: Boolean(sugerido && p.perfil) };
        })
      );
    } catch {
      toast.error("No se pudo leer el archivo. Intenta de nuevo.");
    } finally {
      setLeyendo(false);
    }
  }

  function cambiar(i: number, cambio: Partial<Fila>) {
    setFilas((fs) =>
      fs.map((f, n) => {
        if (n !== i) return f;
        const nueva = { ...f, ...cambio };
        // Sin integrante no hay a quién aplicarle el horario.
        if (!nueva.persona) nueva.aplicarPerfil = false;
        return nueva;
      })
    );
  }

  function guardar() {
    if (!vista) return;
    startTransition(async () => {
      const r = await guardarRutinasIndividuales({
        documento: vista.documento,
        titulo: vista.titulo,
        lineamientos: vista.lineamientos,
        // `sugerido` sobra: zod lo descarta en la acción.
        personas: filas.map((f) => ({ ...f, persona: f.persona || null })),
      }).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      if (!r.ok) return void toast.error(r.error);
      toast.success(`Documento guardado: ${r.personas} ${r.personas === 1 ? "persona" : "personas"}, ${r.perfiles} ${r.perfiles === 1 ? "perfil actualizado" : "perfiles actualizados"}.`);
      setVista(null);
      setFilas([]);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <p className="min-w-0 flex-1 text-sm text-muted-foreground">
          El documento de rutinas de cada integrante (horario, qué hacer en cada bloque y qué registrar). El asistente lo usa para guiar a cada quien y
          preguntarle solo lo que falta al registrar.
        </p>
        <input ref={archivoRef} type="file" accept={ACEPTA} className="sr-only" onChange={alElegir} aria-label="Archivo del documento de rutinas" />
        <Button type="button" onClick={() => archivoRef.current?.click()} disabled={leyendo || guardando} className="shrink-0">
          {leyendo ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <FileUp className="mr-1 h-4 w-4" aria-hidden />}
          Cargar documento (.docx o .json)
        </Button>
      </div>

      {vista ? (
        <section aria-label="Vista previa del documento" className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/40 p-3">
          <header className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="font-semibold">
              Vista previa: {vista.documento}
              {vista.titulo && <span className="font-normal text-muted-foreground"> · {vista.titulo}</span>}
            </h3>
            <span className="text-xs text-muted-foreground">Revisa quién es quién; nada se guarda hasta tocar Guardar.</span>
          </header>
          <ul className="space-y-3">
            {filas.map((f, i) => {
              const id = `rut-${i}`;
              const perfil = textoPerfil(f.perfil);
              return (
                <li key={`${f.nombre}-${i}`} className="space-y-2 rounded-xl border bg-background p-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <p className="font-semibold">{f.nombre}</p>
                    {f.horarioTexto && <p className="text-xs text-muted-foreground">{f.horarioTexto}</p>}
                  </div>
                  {f.puesto && <p className="text-sm">{f.puesto}</p>}
                  <Campo id={`${id}-persona`} etiqueta="Integrante">
                    <SelectNativo id={`${id}-persona`} value={f.persona} onChange={(e) => cambiar(i, { persona: e.target.value })}>
                      <option value="">Sin cuenta</option>
                      {activos.map((p) => (
                        <option key={p.documentId} value={p.documentId}>
                          {p.nombreCompleto}
                          {p.email ? ` (${p.email})` : ""}
                        </option>
                      ))}
                    </SelectNativo>
                  </Campo>
                  <div className="space-y-1">
                    <p className="text-xs font-medium text-muted-foreground">Registra al terminar</p>
                    <Chips tipos={f.registros} etiqueta={etiqueta} />
                  </div>
                  {perfil && (
                    <div className="flex items-start gap-2 rounded-lg bg-muted/40 p-2">
                      <Checkbox
                        id={`${id}-perfil`}
                        checked={f.aplicarPerfil}
                        disabled={!f.persona}
                        onCheckedChange={(v) => cambiar(i, { aplicarPerfil: v === true })}
                        className="mt-0.5"
                      />
                      <label htmlFor={`${id}-perfil`} className="min-w-0 text-sm">
                        Aplicar horario y áreas al perfil
                        <span className="block break-words text-xs text-muted-foreground">{perfil}</span>
                      </label>
                    </div>
                  )}
                  {(f.mision || f.bloques.length > 0 || f.nota) && (
                    <details className="group text-sm">
                      <summary className="cursor-pointer text-xs font-medium text-primary">Ver misión y rutina</summary>
                      <div className="mt-2 space-y-2">
                        {f.nota && <p className="rounded bg-amber-50 p-2 text-xs text-amber-900">{f.nota}</p>}
                        {f.mision && <p className="break-words">{f.mision}</p>}
                        {f.bloques.length > 0 && (
                          <ol className="space-y-1">
                            {f.bloques.map((b, n) => (
                              <li key={n} className="break-words">
                                <span className="font-medium">{b.hora}</span> {b.que}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setVista(null)} disabled={guardando}>
              <X className="mr-1 h-4 w-4" aria-hidden />
              Cancelar
            </Button>
            <Button type="button" onClick={guardar} disabled={guardando}>
              {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <Save className="mr-1 h-4 w-4" aria-hidden />}
              Guardar
            </Button>
          </div>
        </section>
      ) : cargado ? (
        <section aria-label="Documento cargado" className="space-y-3">
          <p className="text-sm">
            <span className="font-semibold">{cargado.documento}</span>
            {cargado.titulo && <span className="text-muted-foreground"> · {cargado.titulo}</span>}
            <span className="block text-xs text-muted-foreground">Cargado: {fechaHoraJuarez(cargado.cargado)}</span>
          </p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {cargado.personas.map((p, i) => (
              <li key={`${p.nombre}-${i}`} className="space-y-1.5 rounded-xl border p-3 text-sm">
                <p className="flex flex-wrap items-center gap-x-1.5 font-semibold">
                  {p.nombre}
                  <span className="font-normal text-muted-foreground">→</span>
                  {p.persona ? (
                    <span className="inline-flex items-center gap-1 font-normal">
                      <UserRound className="h-3.5 w-3.5" aria-hidden />
                      {p.persona.nombreCompleto}
                    </span>
                  ) : (
                    <span className="font-normal text-amber-700">Sin cuenta</span>
                  )}
                </p>
                {p.puesto && <p className="break-words">{p.puesto}</p>}
                {p.horarioTexto && <p className="text-xs text-muted-foreground">{p.horarioTexto}</p>}
                <Chips tipos={p.registros} etiqueta={etiqueta} />
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          Todavía no hay documento cargado. Carga el de rutinas individuales para que el asistente sepa qué le toca a cada quien.
        </p>
      )}
    </div>
  );
}
