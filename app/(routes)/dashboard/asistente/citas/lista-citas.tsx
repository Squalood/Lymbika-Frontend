"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, MessageCircle, Phone, Play, X } from "lucide-react";
import { toast } from "sonner";
import { hoyEnJuarez } from "@/lib/case/operations";
import { rutaNuevaConsulta } from "../medico/nueva-consulta";
import { cambiarEstadoCita } from "./acciones";
import type { AccionCita, CitaPanel, EstadoCitaPanel } from "./tipos";

const ESTADO: Record<EstadoCitaPanel, { texto: string; clase: string }> = {
  apartada: { texto: "Por confirmar", clase: "bg-amber-100 text-amber-900" },
  confirmada: { texto: "Confirmada", clase: "bg-emerald-100 text-emerald-900" },
  cancelada: { texto: "Cancelada", clase: "bg-slate-200 text-slate-700" },
  asistio: { texto: "Asistió", clase: "bg-blue-100 text-blue-900" },
  no_asistio: { texto: "No asistió", clase: "bg-rose-100 text-rose-900" },
};

const BOTON = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-bold disabled:opacity-60";
const BORDE = `${BOTON} border border-slate-300 bg-white text-[#102443] hover:border-[#1f4fd8]`;

/**
 * Citas con sus acciones; la usan la pantalla del equipo y la Agenda del médico. Al cambiar una, se
 * queda en su lugar con el estado nuevo (aunque ya no sea de esa pestaña) para poder mandar el
 * WhatsApp; `router.refresh()` solo pone al día los contadores.
 */
export default function ListaCitas({ iniciales, medico = false }: { iniciales: CitaPanel[]; medico?: boolean }) {
  const [citas, setCitas] = useState(iniciales);
  const reemplazar = (nueva: CitaPanel) => setCitas((l) => l.map((c) => (c.documentId === nueva.documentId ? nueva : c)));
  return (
    <ul className="space-y-3">
      {citas.map((c) => (
        <Tarjeta key={c.documentId} cita={c} medico={medico} onCambio={reemplazar} />
      ))}
    </ul>
  );
}

function Tarjeta({ cita: c, medico, onCambio }: { cita: CitaPanel; medico: boolean; onCambio: (c: CitaPanel) => void }) {
  const router = useRouter();
  const [ocupado, empezar] = useTransition();
  const [cancelando, setCancelando] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [porAvisar, setPorAvisar] = useState(false);
  const puede = (a: AccionCita) => c.acciones.includes(a);

  const cambiar = (accion: AccionCita) =>
    empezar(async () => {
      const r = await cambiarEstadoCita(c.documentId, accion, accion === "cancelar" ? motivo : undefined);
      if (r.cita) onCambio(r.cita);
      if (!r.ok) {
        toast.error(r.error);
        if (r.cita) setCancelando(false);
        return;
      }
      setCancelando(false);
      setPorAvisar(accion === "confirmar" || accion === "cancelar");
      router.refresh();
    });

  return (
    <li className="rounded-2xl bg-white p-4 ring-1 ring-slate-200 sm:p-5" aria-busy={ocupado}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-bold text-[#102443] first-letter:uppercase">{c.cuando}</p>
          <p className="text-lg font-semibold text-[#102443]">
            {c.paciente}
            {c.paraQuien === "familiar" && <span className="ml-2 text-sm font-normal text-slate-500">la pidió un familiar</span>}
          </p>
          {!medico && c.doctor && <p className="text-sm text-slate-600">con {c.doctor.nombre}</p>}
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-bold ${ESTADO[c.estado].clase}`}>{ESTADO[c.estado].texto}</span>
      </div>

      {c.motivo && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{c.motivo}</p>}
      <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
        <a href={`tel:${c.telefono.replace(/[^\d+]/g, "")}`} className="inline-flex items-center gap-1 font-semibold text-[#1f4fd8] hover:underline">
          <Phone className="h-3.5 w-3.5" aria-hidden /> {c.telefono}
        </a>
        {c.correo && <span className="break-all">{c.correo}</span>}
        <span>{c.folio}</span>
        <span>{c.duracion} min</span>
      </p>
      {c.estado === "cancelada" && (
        <p className="mt-2 text-sm text-slate-600">
          Canceló {c.canceladaPor === "paciente" ? "el paciente" : (c.atendidaPor ?? "el equipo")}
          {c.motivoCancelacion ? `: ${c.motivoCancelacion}` : "."}
        </p>
      )}
      {c.estado !== "cancelada" && c.atendidaPor && <p className="mt-2 text-xs text-slate-500">Último cambio: {c.atendidaPor}</p>}

      {porAvisar && (
        <p role="status" className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm font-semibold text-emerald-900">
          {c.whatsapp
            ? `Listo. Falta avisarle al paciente que ${c.estado === "confirmada" ? "quedó confirmada" : "se canceló"}.`
            : "Listo. El teléfono no sirve para WhatsApp: avísale por llamada."}
        </p>
      )}

      {cancelando ? (
        <form
          className="mt-3 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            cambiar("cancelar");
          }}
        >
          <label className="block text-sm font-semibold text-[#102443]">
            ¿Por qué se cancela? <span className="font-normal text-slate-500">Solo lo ve el equipo.</span>
            <input
              autoFocus
              required
              minLength={3}
              maxLength={200}
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-base font-normal outline-none focus:border-[#1f4fd8]"
            />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={ocupado || motivo.trim().length < 3} className={`${BOTON} bg-red-600 text-white`}>
              {ocupado && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Cancelar la cita
            </button>
            <button type="button" disabled={ocupado} onClick={() => setCancelando(false)} className={BORDE}>
              No, conservarla
            </button>
          </div>
        </form>
      ) : (
        <div className="mt-3 flex flex-wrap gap-2">
          {puede("confirmar") && (
            <button type="button" disabled={ocupado} onClick={() => cambiar("confirmar")} className={`${BOTON} bg-[#1f4fd8] text-white`}>
              {ocupado ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Check className="h-4 w-4" aria-hidden />} Confirmar
            </button>
          )}
          {medico && c.fecha === hoyEnJuarez() && (c.estado === "apartada" || c.estado === "confirmada") && (
            <button type="button" onClick={() => window.location.assign(rutaNuevaConsulta({ paciente: { nombre: c.paciente, telefono: c.telefono } }))} className={`${BOTON} bg-[#102443] text-white`}>
              <Play className="h-4 w-4" aria-hidden /> Empezar
            </button>
          )}
          {puede("asistio") && (
            <button type="button" disabled={ocupado} onClick={() => cambiar("asistio")} className={BORDE}>
              Asistió
            </button>
          )}
          {puede("no_asistio") && (
            <button type="button" disabled={ocupado} onClick={() => cambiar("no_asistio")} className={BORDE}>
              No asistió
            </button>
          )}
          {c.whatsapp && (
            <a href={c.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => setPorAvisar(false)} className={porAvisar ? `${BOTON} bg-green-600 text-white` : BORDE}>
              <MessageCircle className="h-4 w-4" aria-hidden /> {porAvisar ? "Avisar por WhatsApp" : "WhatsApp"}
            </a>
          )}
          {puede("cancelar") && (
            <button type="button" disabled={ocupado} onClick={() => setCancelando(true)} className={BORDE}>
              <X className="h-4 w-4" aria-hidden /> Cancelar
            </button>
          )}
        </div>
      )}
    </li>
  );
}
