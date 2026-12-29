"use client";

import { useState } from "react";
import { toast } from "sonner";
import { CalendarClock, MessageCircle, Send, Stethoscope, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { enviarAFarmacia, guardarConsulta, programarSeguimiento, referirPaciente } from "../acciones";
import { sumarDiasIso } from "../calculos";
import { fechaLarga } from "../plantillas";
import type { Consulta, DatosConsultorio } from "../tipos";

const ESTADO_PEDIDO: Record<Consulta["pedidoEstado"], string> = {
  sin_pedido: "Sin enviar",
  pendiente: "En la farmacia, por surtir",
  surtido: "Surtida",
  cancelado: "Cancelado",
};

/**
 * Farmacia, seguimiento y referencia. Antes de cada acción se guarda lo que
 * esté pendiente (`antes`). El mensaje de seguimiento lo manda el doctor
 * desde su WhatsApp; aquí queda guardado y con tarea para coordinación.
 */
export default function Seguimiento({
  consulta,
  datos,
  farmacia,
  onFarmacia,
  hoy,
  antes,
  onActualizada,
}: {
  consulta: Consulta;
  datos: DatosConsultorio;
  farmacia: string | null;
  onFarmacia: (f: string) => void;
  hoy: string;
  antes: () => Promise<boolean>;
  onActualizada: (c: Consulta) => void;
}) {
  const pila = (consulta.pacienteNombre ?? "").split(/\s+/)[0] || "";
  const doctor = consulta.membrete?.nombre ?? "tu médico";
  const [cambiarFarmacia, setCambiarFarmacia] = useState(false);
  // Lo cargado de «Mis tratamientos» se revisa aquí antes de salir al POS.
  const [revisando, setRevisando] = useState(false);
  const sinRevisar = (consulta.receta ?? []).some((l) => l.tratamiento);
  const [fecha, setFecha] = useState(sumarDiasIso(hoy, 3));
  const [mensaje, setMensaje] = useState(`Hola${pila ? ` ${pila}` : ""}, soy ${doctor}. ¿Cómo te has sentido desde la consulta? Cuéntame si mejoraste o si tienes alguna molestia.`);
  const [especialidad, setEspecialidad] = useState("");
  const [motivo, setMotivo] = useState("");
  const [urgente, setUrgente] = useState(false);
  const [cobro, setCobro] = useState(consulta.cobroConsulta?.documentId ?? "");
  const [ocupado, setOcupado] = useState<string | null>(null);

  async function correr<T>(clave: string, fn: () => Promise<T>) {
    setOcupado(clave);
    try {
      if (!(await antes())) return null;
      return await fn();
    } finally {
      setOcupado(null);
    }
  }

  async function mandarFarmacia(cancelar = false, confirmada = false) {
    if (!cancelar && !farmacia) return toast.error("Elige la farmacia.");
    if (!cancelar && sinRevisar && !confirmada) return setRevisando(true);
    const r = await correr("farmacia", async () => {
      if (!cancelar && cobro !== (consulta.cobroConsulta?.documentId ?? "")) {
        await guardarConsulta(consulta.documentId, { cobroConsulta: cobro || null });
      }
      return enviarAFarmacia(consulta.documentId, farmacia ?? "", cancelar, confirmada);
    });
    if (!r) return;
    if (!r.ok) return toast.error(r.error);
    setRevisando(false);
    onActualizada(r.data);
    toast.success(cancelar ? "Pedido cancelado." : String(r.extra?.aviso ?? "Receta enviada a la farmacia."));
  }

  async function guardarSeguimiento() {
    const r = await correr("seguimiento", () => programarSeguimiento(consulta.documentId, fecha, mensaje));
    if (!r) return;
    if (!r.ok) return toast.error(r.error);
    onActualizada(r.data);
    const wa = typeof r.extra?.whatsapp === "string" ? r.extra.whatsapp : null;
    toast.success(`Seguimiento guardado para el ${fechaLarga(fecha)}. Coordinación lo verá ese día.`);
    if (wa) window.open(wa, "_blank", "noopener");
    else toast.info("Sin teléfono del paciente: agrégalo en la consulta para mandarle el WhatsApp.");
  }

  async function referir() {
    if (!especialidad.trim() || !motivo.trim()) return toast.error("Escribe la especialidad y el motivo.");
    const r = await correr("referir", () => referirPaciente(consulta.documentId, especialidad, motivo, urgente));
    if (!r) return;
    if (!r.ok) return toast.error(r.error);
    onActualizada(r.data);
    setEspecialidad("");
    setMotivo("");
    toast.success("Referencia lista en Documentos; coordinación ya tiene la tarea para agendar.");
  }

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="space-y-3 rounded-xl border bg-background p-4">
        <p className="flex items-center gap-2 font-semibold"><Store className="h-4 w-4" /> Farmacia (POS)</p>
        <p className="text-sm text-muted-foreground">
          Estado: <b className="text-foreground">{ESTADO_PEDIDO[consulta.pedidoEstado]}</b>
          {consulta.farmacia && consulta.pedidoEstado !== "sin_pedido" ? ` · ${consulta.farmacia.nombre}` : ""}
        </p>
        {/* Con farmacia ya puesta (la suya por omisión) no se pregunta: solo «cambiar». */}
        {farmacia && !cambiarFarmacia ? (
          <p className="flex items-center justify-between gap-2 rounded-md border bg-slate-50 px-3 py-2 text-sm">
            <span>Va a <b>{datos.farmacias.find((f) => f.documentId === farmacia)?.nombre ?? "tu farmacia"}</b></span>
            {datos.farmacias.length > 1 && (
              <button type="button" onClick={() => setCambiarFarmacia(true)} className="text-xs text-primary underline underline-offset-4">cambiar</button>
            )}
          </p>
        ) : (
          <select value={farmacia ?? ""} onChange={(e) => { onFarmacia(e.target.value); setCambiarFarmacia(false); }} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="">Elige la farmacia</option>
            {datos.farmacias.map((f) => <option key={f.documentId} value={f.documentId}>{f.nombre}</option>)}
          </select>
        )}
        {datos.cobros.length > 0 && (
          <select value={cobro} onChange={(e) => setCobro(e.target.value)} className="h-10 w-full rounded-md border bg-background px-3 text-sm">
            <option value="">Sin cobrar consulta en la farmacia</option>
            {datos.cobros.map((c) => <option key={c.documentId} value={c.documentId}>Cobrar: {c.nombre}{c.precio ? ` ($${c.precio})` : ""}</option>)}
          </select>
        )}
        {revisando && sinRevisar && (
          <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/50 p-3" role="dialog" aria-label="Revisa la receta">
            <p className="text-sm font-semibold text-navy">Revisa la receta antes de mandarla. Viene de Mis tratamientos.</p>
            <ol className="space-y-1.5 text-sm">
              {(consulta.receta ?? []).map((l, i) => (
                <li key={i} className="rounded-lg bg-white px-3 py-2 ring-1 ring-slate-200">
                  <b className="text-navy">{l.nombre}</b>
                  {l.presentacion ? ` · ${l.presentacion}` : ""}
                  <span className="block text-[13px] text-slate-600">
                    {[l.dosis, l.via, l.frecuencia, l.duracion, `${l.cantidad} ${l.cantidad === 1 ? "caja" : "cajas"}`].filter(Boolean).join(" · ")}
                    {l.indicaciones ? ` · ${l.indicaciones}` : ""}
                  </span>
                </li>
              ))}
            </ol>
            {consulta.alergias && <p className="text-[13px] text-amber-800">Alergias anotadas: {consulta.alergias}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="button" onClick={() => mandarFarmacia(false, true)} disabled={ocupado !== null}>
                {ocupado === "farmacia" ? "Enviando…" : "Está bien, enviar a la farmacia"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setRevisando(false)} disabled={ocupado !== null}>
                Corregir la receta
              </Button>
            </div>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={() => mandarFarmacia()} disabled={ocupado !== null || consulta.pedidoEstado === "surtido"}>
            <Send className="mr-1 h-4 w-4" /> {consulta.pedidoEstado === "pendiente" ? "Reenviar" : "Enviar receta a la farmacia"}
          </Button>
          {consulta.pedidoEstado === "pendiente" && (
            <Button type="button" variant="outline" onClick={() => mandarFarmacia(true)} disabled={ocupado !== null}>Cancelar pedido</Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">La farmacia la ve en «Recetas» del POS, la carga al carrito y la cobra. No ve la nota clínica.</p>
      </section>

      <section className="space-y-3 rounded-xl border bg-background p-4">
        <p className="flex items-center gap-2 font-semibold"><CalendarClock className="h-4 w-4" /> Seguimiento</p>
        <div className="flex flex-wrap gap-1">
          {[1, 3, 7, 15, 30].map((d) => (
            <button key={d} type="button" onClick={() => setFecha(sumarDiasIso(hoy, d))} className={`rounded-full border px-3 py-1 text-xs ${fecha === sumarDiasIso(hoy, d) ? "border-primary bg-primary text-primary-foreground" : ""}`}>
              {d === 1 ? "Mañana" : `${d} días`}
            </button>
          ))}
          <Input type="date" value={fecha} min={hoy} onChange={(e) => setFecha(e.target.value)} className="h-7 w-auto text-xs" />
        </div>
        <Textarea value={mensaje} onChange={(e) => setMensaje(e.target.value)} rows={4} />
        <Button type="button" onClick={guardarSeguimiento} disabled={ocupado !== null}>
          <MessageCircle className="mr-1 h-4 w-4" /> Guardar y abrir WhatsApp
        </Button>
        {(consulta.seguimientos ?? []).length > 0 && (
          <ul className="space-y-1 text-sm">
            {(consulta.seguimientos ?? []).map((s, i) => (
              <li key={i} className="rounded-lg bg-slate-50 px-3 py-2">
                <b>{fechaLarga(s.fecha)}</b> · <span className="text-muted-foreground">{s.mensaje}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3 rounded-xl border bg-background p-4 lg:col-span-2">
        <p className="flex items-center gap-2 font-semibold"><Stethoscope className="h-4 w-4" /> Referir a otro especialista o estudio</p>
        <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
          <div className="space-y-1">
            <Label className="text-xs">Especialidad o estudio</Label>
            <Input value={especialidad} onChange={(e) => setEspecialidad(e.target.value)} placeholder="Cardiología, ultrasonido…" />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Motivo</Label>
            <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Para qué lo envías" />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={urgente} onChange={(e) => setUrgente(e.target.checked)} /> Urgente
        </label>
        <Button type="button" variant="outline" onClick={referir} disabled={ocupado !== null}>Referir</Button>
        <p className="text-xs text-muted-foreground">Sale la hoja de referencia en Documentos y coordinación recibe la tarea para agendarlo.</p>
      </section>
    </div>
  );
}
