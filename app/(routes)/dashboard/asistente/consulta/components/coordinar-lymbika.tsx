"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { coordinarConsulta, coordinarSinConsulta } from "../acciones";
import { perfilDe } from "../especialidades";
import type { Consulta } from "../tipos";

/**
 * «Coordinar con Lymbika» (visión Lymbika OS, dic-2026): delegar al equipo desde la consulta
 * en segundos. Reusa lo que la consulta ya sabe (paciente, teléfono, diagnóstico) y solo pide
 * lo que falta. Cada cosa elegida es una tarea real del equipo ligada al caso del paciente
 * (POST /consultas/:id/coordinar); si no había caso, se crea con el consentimiento que
 * confirma el médico. La pantalla dice «enviado al equipo», no «resuelto».
 * Sin consulta (`consulta` null, desde Inicio, 25-dic-2026) es para un paciente nuevo: pide
 * nombre, WhatsApp y consentimiento y va a POST /consultas/doctor/coordinar, que crea o reusa
 * su caso con este médico como referente.
 */

type Opcion = { tipo: string; t: string; ayuda: string };
const GRUPOS: { titulo: string; quirurgico?: boolean; opciones: Opcion[] }[] = [
  {
    titulo: "Red médica",
    opciones: [
      { tipo: "referencia", t: "Referencia a especialista", ayuda: "¿Qué especialidad?" },
      { tipo: "valoracion", t: "Valoración especializada", ayuda: "Especialidad o motivo" },
      { tipo: "seguimiento", t: "Seguimiento", ayuda: "Qué preguntarle y cuándo" },
    ],
  },
  {
    titulo: "Estudios y farmacia",
    opciones: [
      { tipo: "laboratorio", t: "Laboratorio", ayuda: "p. ej. BH, QS, perfil tiroideo" },
      { tipo: "imagen", t: "Imagenología", ayuda: "p. ej. resonancia lumbar simple" },
      { tipo: "farmacia", t: "Surtir y entregar receta", ayuda: "Entrega a domicilio o en sucursal" },
    ],
  },
  {
    titulo: "Procedimientos",
    quirurgico: true,
    opciones: [
      { tipo: "cotizacion", t: "Cotización de procedimiento", ayuda: "¿Qué procedimiento?" },
      { tipo: "hospital", t: "Cotización hospitalaria", ayuda: "Hospital preferido, días de estancia" },
      { tipo: "materiales", t: "Materiales e implantes", ayuda: "Qué material o implante" },
      { tipo: "cirugia", t: "Programación quirúrgica", ayuda: "Fecha tentativa, hospital" },
    ],
  },
  {
    titulo: "Administrativo",
    opciones: [
      { tipo: "aseguradora", t: "Gestión con aseguradora", ayuda: "Aseguradora y póliza si la tienes" },
      { tipo: "financiamiento", t: "Financiamiento", ayuda: "Monto aproximado" },
    ],
  },
];
const MAX = 6;
const nuevaClave = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`);

export default function CoordinarLymbika({
  abierto,
  consulta,
  especialidad,
  inicial = [],
  antes,
  onCerrar,
  onLigada,
}: {
  abierto: boolean;
  consulta: Consulta | null;
  especialidad: string | null;
  /** Necesidades ya elegidas al abrir («Necesita cirugía»). Montar con `key` para que se apliquen. */
  inicial?: string[];
  antes?: () => Promise<boolean>;
  onCerrar: () => void;
  onLigada?: (caso: { documentId: string; caseNumber: string | null }, paciente: { nombre: string; telefono: string }) => void;
}) {
  const [elegidas, setElegidas] = useState<Record<string, string>>(() => Object.fromEntries(inicial.map((t) => [t, ""])));
  const [nota, setNota] = useState("");
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [consiente, setConsiente] = useState(false);
  const [clave, setClave] = useState(nuevaClave);
  const [hecho, setHecho] = useState<{ caso: string; folio: string | null; pendientes: number; creado: boolean } | null>(null);
  const [enviando, iniciar] = useTransition();

  const conCaso = Boolean(consulta?.caso?.documentId);
  const faltaNombre = !conCaso && !consulta?.pacienteNombre?.trim();
  const telConsulta = (consulta?.pacienteTelefono ?? "").replace(/\D/g, "");
  const faltaTel = !conCaso && telConsulta.length < 10;
  const grupos = useMemo(() => (perfilDe(especialidad) ? [...GRUPOS].sort((a, b) => Number(!!b.quirurgico) - Number(!!a.quirurgico)) : GRUPOS), [especialidad]);
  const n = Object.keys(elegidas).length;

  function alternar(tipo: string) {
    setElegidas((e) => {
      const x = { ...e };
      if (tipo in x) delete x[tipo];
      else if (Object.keys(x).length < MAX) x[tipo] = "";
      else toast.message(`Hasta ${MAX} a la vez.`);
      return x;
    });
  }

  function cerrar() {
    if (hecho) {
      setElegidas({});
      setNota("");
      setHecho(null);
      setClave(nuevaClave());
      setNombre("");
      setTelefono("");
      setConsiente(false);
    }
    onCerrar();
  }

  function enviar() {
    if (!n) return toast.error("Elige qué necesitas del equipo.");
    if (faltaNombre && !nombre.trim()) return toast.error("Escribe el nombre del paciente.");
    if (faltaTel && telefono.replace(/\D/g, "").length < 10) return toast.error("Escribe el WhatsApp del paciente (10 dígitos).");
    if (!conCaso && !consiente) return toast.error("Confirma que el paciente autoriza que Lymbika lo contacte.");
    iniciar(async () => {
      if (antes && !(await antes())) return;
      const necesidades = Object.entries(elegidas).map(([tipo, detalle]) => ({ tipo, detalle: detalle.trim() }));
      const paciente = { nombre: nombre.trim() || consulta?.pacienteNombre || "", telefono: telefono.replace(/\D/g, "") || telConsulta };
      const r = consulta
        ? await coordinarConsulta(consulta.documentId, {
            opKey: clave,
            necesidades,
            nota: nota.trim(),
            ...(conCaso ? {} : { pacienteNombre: paciente.nombre, pacienteTelefono: paciente.telefono, consentimiento: consiente }),
          })
        : await coordinarSinConsulta({ opKey: clave, necesidades, nota: nota.trim(), pacienteNombre: paciente.nombre, pacienteTelefono: paciente.telefono, consentimiento: consiente });
      if (!r.ok) return void toast.error(r.error);
      setHecho(r.data);
      if (r.data.creado) onLigada?.({ documentId: r.data.caso, caseNumber: r.data.folio }, paciente);
    });
  }

  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && cerrar()}>
      <DialogContent className="max-h-[92vh] max-w-lg overflow-y-auto rounded-3xl p-0">
        <DialogHeader className="border-b border-slate-100 px-5 pb-3 pt-5">
          <DialogTitle className="text-xl font-extrabold text-[#102443]">Coordinar con Lymbika</DialogTitle>
          <p className="text-sm text-slate-500">
            {consulta ? (consulta.pacienteNombre?.trim() || "Paciente sin nombre") + (consulta.diagnostico ? ` · ${consulta.diagnostico}` : "") : "Paciente nuevo, sin abrir consulta"}
          </p>
        </DialogHeader>

        {hecho ? (
          <div className="space-y-3 px-5 pb-5 pt-4">
            <p className="flex items-center gap-2 text-lg font-bold text-[#102443]">
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#00B7AD]/15 text-[#007f78]"><Check className="h-5 w-5" /></span>
              Enviado al equipo
            </p>
            <p className="text-sm text-slate-600">
              {hecho.pendientes} {hecho.pendientes === 1 ? "solicitud quedó" : "solicitudes quedaron"} con el equipo de coordinación{hecho.folio ? `, en el caso ${hecho.folio}` : ""}. {hecho.creado ? (consulta ? "Se abrió el caso del paciente con los datos de esta consulta." : "Se abrió el caso del paciente a tu nombre.") : consulta ? "" : "Ya tenías un caso abierto con este paciente; se agregó ahí."} Te avisamos aquí cuando haya avance.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Link href={`/dashboard/asistente/pacientes?caso=${hecho.caso}`} className="inline-flex h-11 items-center rounded-full bg-[#102443] px-5 text-sm font-bold text-white">Ver el caso</Link>
              <button type="button" onClick={cerrar} className="h-11 rounded-full px-5 text-sm font-semibold text-slate-600 hover:bg-slate-100">{consulta ? "Seguir con la consulta" : "Listo"}</button>
            </div>
          </div>
        ) : (
          <div className="space-y-4 px-5 pb-5 pt-4">
            {grupos.map((g) => (
              <fieldset key={g.titulo}>
                <legend className="mb-1.5 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">{g.titulo}</legend>
                <div className="flex flex-wrap gap-2">
                  {g.opciones.map((o) => {
                    const on = o.tipo in elegidas;
                    return (
                      <button key={o.tipo} type="button" aria-pressed={on} onClick={() => alternar(o.tipo)} className={`inline-flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-sm font-semibold transition ${on ? "border-[#2459E8] bg-[#2459E8] text-white" : "border-slate-200 bg-white text-[#102443] hover:border-[#2459E8]/50"}`}>
                        {on && <Check className="h-4 w-4" />} {o.t}
                      </button>
                    );
                  })}
                </div>
                {g.quirurgico && "cotizacion" in elegidas && (
                  <details className="mt-2 rounded-xl bg-blue-50 p-3 text-sm text-navy">
                    <summary className="cursor-pointer font-semibold">Referencia de honorarios y equipo</summary>
                    <p className="mt-2">Sobre los honorarios del cirujano, considera 30 % para anestesiología, 20 % para el primer ayudante y 10 % para el segundo si participa.</p>
                    <p className="mt-2">Especifica en la nota lo que aplique, el equipo que aporta el hospital y el material que falta cotizar. No se agregan importes automáticamente.</p>
                  </details>
                )}
                {g.opciones.filter((o) => o.tipo in elegidas).map((o) => (
                  <input
                    key={o.tipo}
                    value={elegidas[o.tipo]}
                    onChange={(e) => setElegidas((x) => ({ ...x, [o.tipo]: e.target.value }))}
                    placeholder={`${o.t}: ${o.ayuda}`}
                    maxLength={200}
                    className="mt-2 h-11 w-full rounded-xl border border-slate-200 px-3 text-[15px] outline-none focus:border-[#2459E8]"
                  />
                ))}
              </fieldset>
            ))}

            <textarea value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} rows={2} placeholder="Nota para el equipo (opcional)" className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-[15px] outline-none focus:border-[#2459E8]" />

            {!conCaso && (
              <div className="space-y-2 rounded-2xl bg-[#F7F9FC] p-3">
                {(faltaNombre || faltaTel) && <p className="text-xs font-semibold text-slate-600">Para que el equipo lo contacte:</p>}
                {faltaNombre && <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Nombre del paciente" maxLength={120} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-[15px] outline-none focus:border-[#2459E8]" />}
                {faltaTel && <input value={telefono} onChange={(e) => setTelefono(e.target.value)} placeholder="WhatsApp del paciente (10 dígitos)" inputMode="tel" maxLength={14} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-[15px] outline-none focus:border-[#2459E8]" />}
                <label className="flex items-start gap-2 text-sm text-slate-700">
                  <input type="checkbox" checked={consiente} onChange={(e) => setConsiente(e.target.checked)} className="mt-0.5 h-5 w-5 accent-[#2459E8]" />
                  El paciente autoriza que Lymbika lo contacte para coordinar su atención.
                </label>
              </div>
            )}

            <button type="button" onClick={enviar} disabled={enviando || !n} className="flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#2459E8] text-[15px] font-bold text-white disabled:opacity-40">
              {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
              {n ? `Enviar ${n} ${n === 1 ? "solicitud" : "solicitudes"} al equipo` : "Elige qué necesitas"}
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
