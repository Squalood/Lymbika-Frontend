"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarPlus, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { crearAgenda, guardarAgenda } from "@/app/data/actions/configuracion-actions";
import type { AgendaMedico, HorarioAgenda } from "@/types/configuracion";
import { DIAS_AGENDA, ETIQUETA_DIA, erroresPorCampo, schemaAgenda, schemaNuevaAgenda, type FormAgenda } from "../esquemas";
import { Campo, SelectNativo } from "./campos";

const TIPOS: Record<string, { etiqueta: string; clase: string }> = {
  google: { etiqueta: "Google Calendar", clase: "bg-blue-50 text-blue-800 ring-blue-200" },
  doctoralia: { etiqueta: "Doctoralia", clase: "bg-teal-50 text-teal-800 ring-teal-200" },
  whatsapp: { etiqueta: "WhatsApp", clase: "bg-emerald-50 text-emerald-800 ring-emerald-200" },
};

const VACIA: FormAgenda = {
  doctor: "",
  tipo: "google",
  calendarioId: "",
  enlaceDoctoralia: "",
  whatsapp: "",
  duracionMin: "30",
  horario: {},
  activo: true,
  notas: "",
};

const deFila = (a: AgendaMedico): FormAgenda => ({
  doctor: a.doctor?.documentId ?? "",
  tipo: a.tipo,
  calendarioId: a.calendarioId ?? "",
  enlaceDoctoralia: a.enlaceDoctoralia ?? "",
  whatsapp: a.whatsapp ?? "",
  duracionMin: String(a.duracionMin ?? 30),
  horario: { ...(a.horario ?? {}) } as Record<string, Array<[string, string]>>,
  activo: a.activo,
  notas: a.notas ?? "",
});

/** "Lun 09:00–14:00 · Mar …" para la tarjeta. */
function resumenHorario(h: HorarioAgenda | null) {
  if (!h) return "sin horario capturado";
  const partes = DIAS_AGENDA.filter((d) => h[d]?.length).map((d) => `${ETIQUETA_DIA[d].slice(0, 3)} ${h[d]!.map(([i, f]) => `${i}–${f}`).join(", ")}`);
  return partes.length ? partes.join(" · ") : "sin horario capturado";
}

function EditorHorario({ id, horario, onCambio, errores }: { id: string; horario: FormAgenda["horario"]; onCambio: (h: FormAgenda["horario"]) => void; errores: Record<string, string> }) {
  const poner = (dia: string, tramos: Array<[string, string]>) => onCambio({ ...horario, [dia]: tramos });
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">Horario de consulta</legend>
      <p className="text-xs text-muted-foreground">El asistente solo ofrece horarios dentro de estos tramos (y libres en la agenda real).</p>
      <ul className="divide-y rounded-xl border bg-background">
        {DIAS_AGENDA.map((dia) => {
          const tramos = horario[dia] ?? [];
          return (
            <li key={dia} className="space-y-2 p-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium">{ETIQUETA_DIA[dia]}</span>
                <Button type="button" size="sm" variant="ghost" onClick={() => poner(dia, [...tramos, ["09:00", "14:00"]])}>
                  <Plus className="mr-1 h-4 w-4" aria-hidden /> Tramo
                </Button>
              </div>
              {tramos.length === 0 && <p className="text-xs text-muted-foreground">No da consulta.</p>}
              {tramos.map(([ini, fin], i) => (
                <div key={i} className="space-y-1">
                  <div className="flex items-center gap-2">
                    <label className="sr-only" htmlFor={`${id}-${dia}-${i}-ini`}>
                      {ETIQUETA_DIA[dia]}, tramo {i + 1}, inicio
                    </label>
                    <Input
                      id={`${id}-${dia}-${i}-ini`}
                      type="time"
                      value={ini}
                      onChange={(e) => poner(dia, tramos.map((t, j) => (j === i ? [e.target.value, t[1]] : t)))}
                      className="min-w-0"
                    />
                    <span aria-hidden>–</span>
                    <label className="sr-only" htmlFor={`${id}-${dia}-${i}-fin`}>
                      {ETIQUETA_DIA[dia]}, tramo {i + 1}, fin
                    </label>
                    <Input
                      id={`${id}-${dia}-${i}-fin`}
                      type="time"
                      value={fin}
                      onChange={(e) => poner(dia, tramos.map((t, j) => (j === i ? [t[0], e.target.value] : t)))}
                      className="min-w-0"
                    />
                    <Button type="button" size="icon" variant="ghost" className="shrink-0" aria-label={`Quitar tramo ${i + 1} del ${ETIQUETA_DIA[dia]}`} onClick={() => poner(dia, tramos.filter((_, j) => j !== i))}>
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  </div>
                  {errores[`horario.${dia}.${i}`] && <p className="text-xs font-medium text-red-700">{errores[`horario.${dia}.${i}`]}</p>}
                </div>
              ))}
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

type PropsForm = {
  id: string;
  inicial: FormAgenda;
  documentId?: string;
  /** Médicos publicados sin agenda (solo en el alta). */
  doctores?: Array<{ documentId: string; nombre: string }>;
  onListo: () => void;
  onCancelar: () => void;
};

function FormularioAgenda({ id, inicial, documentId, doctores, onListo, onCancelar }: PropsForm) {
  const [f, setF] = useState<FormAgenda>(inicial);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, startTransition] = useTransition();
  const cambiar = <K extends keyof FormAgenda>(k: K, v: FormAgenda[K]) => setF((x) => ({ ...x, [k]: v }));
  const alta = !documentId;

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const v = alta ? schemaNuevaAgenda.safeParse(f) : schemaAgenda.safeParse(f);
    if (!v.success) return setErrores(erroresPorCampo(v.error));
    setErrores({});
    startTransition(async () => {
      const r = await (alta ? crearAgenda(f) : guardarAgenda(documentId!, f)).catch(() => ({ ok: false as const, error: "No se pudo guardar la agenda. Intenta de nuevo." }));
      if (!r.ok) {
        if ("campos" in r && r.campos) setErrores(r.campos);
        return void toast.error(r.error);
      }
      toast.success(alta ? "Agenda creada." : "Agenda guardada.");
      onListo();
    });
  }

  const err = (k: string) => errores[k];

  return (
    <form onSubmit={enviar} noValidate className="space-y-4 rounded-xl border bg-muted/30 p-3 sm:p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        {alta && (
          <Campo id={`${id}-doctor`} etiqueta="Médico" error={err("doctor")} className="sm:col-span-2">
            <SelectNativo id={`${id}-doctor`} value={f.doctor} onChange={(e) => cambiar("doctor", e.target.value)}>
              <option value="">Elige…</option>
              {(doctores ?? []).map((d) => (
                <option key={d.documentId} value={d.documentId}>
                  {d.nombre}
                </option>
              ))}
            </SelectNativo>
          </Campo>
        )}
        <Campo id={`${id}-tipo`} etiqueta="Cómo agenda" error={err("tipo")} ayuda="Médicos generales: Google. Especialistas: Doctoralia. Otros: WhatsApp (se acuerda con el médico).">
          <SelectNativo id={`${id}-tipo`} value={f.tipo} onChange={(e) => cambiar("tipo", e.target.value)}>
            <option value="google">Google Calendar</option>
            <option value="doctoralia">Doctoralia</option>
            <option value="whatsapp">WhatsApp</option>
          </SelectNativo>
        </Campo>
        <Campo id={`${id}-dur`} etiqueta="Duración de la consulta (min)" error={err("duracionMin")}>
          <Input id={`${id}-dur`} type="number" inputMode="numeric" min={10} max={240} step={5} value={f.duracionMin} onChange={(e) => cambiar("duracionMin", e.target.value)} />
        </Campo>
        {f.tipo === "google" && (
          <Campo id={`${id}-cal`} etiqueta="Calendario de Google" error={err("calendarioId")} ayuda="El ID del calendario (Configuración del calendario › Integrar calendario)." className="sm:col-span-2">
            <Input id={`${id}-cal`} value={f.calendarioId} onChange={(e) => cambiar("calendarioId", e.target.value)} maxLength={200} placeholder="…@group.calendar.google.com" />
          </Campo>
        )}
        {f.tipo === "doctoralia" && (
          <Campo id={`${id}-doc`} etiqueta="Enlace de Doctoralia" error={err("enlaceDoctoralia")} className="sm:col-span-2">
            <Input id={`${id}-doc`} type="url" value={f.enlaceDoctoralia} onChange={(e) => cambiar("enlaceDoctoralia", e.target.value)} maxLength={500} placeholder="https://www.doctoralia.com.mx/…" />
          </Campo>
        )}
        {f.tipo === "whatsapp" && (
          <Campo id={`${id}-wa`} etiqueta="WhatsApp del médico (10 dígitos)" error={err("whatsapp")} className="sm:col-span-2">
            <Input id={`${id}-wa`} inputMode="tel" value={f.whatsapp} onChange={(e) => cambiar("whatsapp", e.target.value)} maxLength={20} />
          </Campo>
        )}
      </div>

      <EditorHorario id={id} horario={f.horario} onCambio={(h) => cambiar("horario", h)} errores={errores} />

      <Campo id={`${id}-notas`} etiqueta="Notas (opcional)" error={err("notas")}>
        <Textarea id={`${id}-notas`} rows={2} value={f.notas} onChange={(e) => cambiar("notas", e.target.value)} maxLength={1000} />
      </Campo>

      <label className="flex items-center gap-2 text-sm">
        <Checkbox checked={f.activo} onCheckedChange={(v) => cambiar("activo", v === true)} />
        Activa (el asistente la usa para ofrecer horarios)
      </label>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardando}>
          {guardando && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
          {alta ? "Crear agenda" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}

export default function SeccionAgendas({ agendas, doctores }: { agendas: AgendaMedico[]; doctores: Array<{ documentId: string; nombre: string }> }) {
  const router = useRouter();
  const [alta, setAlta] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const conAgenda = new Set(agendas.map((a) => a.doctor?.documentId).filter(Boolean));
  const sinAgenda = doctores.filter((d) => !conAgenda.has(d.documentId));
  const ordenadas = [...agendas].sort((a, b) => (a.doctor?.nombre ?? "").localeCompare(b.doctor?.nombre ?? "", "es"));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">Dónde consulta el asistente la agenda de cada médico (Google, Doctoralia o WhatsApp). Sin una activa, no ofrece horarios de ese médico. Para las citas en línea se usa «Agenda de citas», en Strapi.</p>
        {!alta && sinAgenda.length > 0 && (
          <Button type="button" size="sm" onClick={() => setAlta(true)}>
            <CalendarPlus className="mr-1 h-4 w-4" aria-hidden /> Nueva agenda
          </Button>
        )}
      </div>

      {alta && (
        <FormularioAgenda
          id="agenda-alta"
          inicial={VACIA}
          doctores={sinAgenda}
          onListo={() => {
            setAlta(false);
            router.refresh();
          }}
          onCancelar={() => setAlta(false)}
        />
      )}

      {ordenadas.length === 0 && !alta && <p className="rounded-xl border bg-background p-3 text-sm text-muted-foreground">Aún no hay agendas. Crea la primera con «Nueva agenda».</p>}

      <ul className="space-y-3">
        {ordenadas.map((a) => {
          const tipo = TIPOS[a.tipo] ?? { etiqueta: a.tipo, clase: "bg-slate-100 text-slate-700 ring-slate-200" };
          return (
            <li key={a.documentId} className={cn("space-y-2 rounded-xl border bg-background p-3", !a.activo && "opacity-70")}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-1.5 font-semibold">
                    {a.doctor?.nombre ?? "Médico sin publicar"}
                    <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium ring-1", tipo.clase)}>{tipo.etiqueta}</span>
                    {!a.activo && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 ring-1 ring-slate-200">Inactiva</span>}
                  </p>
                  <p className="text-sm text-muted-foreground">
                    {a.duracionMin} min · {resumenHorario(a.horario)}
                  </p>
                  <p className="break-all text-xs text-muted-foreground">
                    {a.tipo === "google" && (a.calendarioId ?? "sin calendario")}
                    {a.tipo === "doctoralia" && (a.enlaceDoctoralia ?? "sin enlace")}
                    {a.tipo === "whatsapp" && (a.whatsapp ?? "sin número")}
                  </p>
                </div>
                {editando !== a.documentId && (
                  <Button type="button" size="sm" variant="outline" onClick={() => setEditando(a.documentId)}>
                    <Pencil className="mr-1 h-4 w-4" aria-hidden /> Editar
                  </Button>
                )}
              </div>
              {editando === a.documentId && (
                <FormularioAgenda
                  id={`agenda-${a.documentId}`}
                  inicial={deFila(a)}
                  documentId={a.documentId}
                  onListo={() => {
                    setEditando(null);
                    router.refresh();
                  }}
                  onCancelar={() => setEditando(null)}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
