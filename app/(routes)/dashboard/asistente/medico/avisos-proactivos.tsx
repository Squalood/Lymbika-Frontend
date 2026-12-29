"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check, Clock } from "lucide-react";
import { enterado, marcarRevisado, responderAviso } from "./avisos-acciones";
import type { AvisoMedico, AvisosMedico } from "./avisos-tipos";
import { COLOR } from "./marca";
import YaSeRealizo from "@/components/features/caso/ya-se-realizo";

/**
 * Agente proactivo del médico en Inicio (fase 1, 28-dic-2026, Dr. Parra): máximo 3 avisos que ya
 * traen el trabajo preparado. El médico confirma con un toque: «Sí, hazlo», «Cambiar» (para cuándo
 * o quién) o «Ahora no». Después el aviso dice en qué va y cómo terminó. Todo lo decide Strapi; aquí
 * no se supone nada: si no hay conexión, no cambia nada y se dice.
 */

const sumar = (hoy: string, n: number) => new Date(Date.parse(`${hoy}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dia = (f: string) => new Date(`${f}T12:00:00Z`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });

/** Máximo a la vista (28-dic-2026, Dr. Parra): lo demás, con «Ver N más». */
const A_LA_VISTA = 3;
const porConfirmar = (a: AvisoMedico) => a.accion === "realizada" && Boolean(a.caso) && (a.estado === "propuesto" || a.estado === "ahora_no" || (a.estado === "cambiado" && !a.seguimiento));

export default function AvisosProactivos({ inicial, hoy }: { inicial: AvisosMedico; hoy: string }) {
  const [avisos, setAvisos] = useState(inicial.avisos);
  const [todos, setTodos] = useState(false);
  const router = useRouter();
  const quitar = (id: string) => setAvisos((l) => l.filter((a) => a.id !== id));
  const poner = (a: AvisoMedico) => setAvisos((l) => l.map((x) => (x.id === a.id ? a : x)));

  if (!avisos.length)
    return <p className="border-t border-slate-100 px-4 py-4 text-[14px] text-slate-500 sm:px-5">Nada pendiente. Te aviso cuando algo necesite tu visto bueno.</p>;

  // Las cirugías por confirmar («¿Ya se realizó?») van juntas en un solo renglón, en el lugar de la primera.
  const grupo = avisos.filter(porConfirmar);
  const renglones: Array<{ clave: string; nodo: React.ReactNode }> = [];
  for (const a of avisos) {
    if (porConfirmar(a) && grupo.length > 1) {
      if (a.id === grupo[0].id) renglones.push({ clave: "por-confirmar", nodo: <PorConfirmar avisos={grupo} hoy={hoy} asistente={inicial.asistente ?? null} onCambio={poner} onCerrado={(id) => (quitar(id), router.refresh())} /> });
      continue;
    }
    renglones.push({ clave: a.id, nodo: <Tarjeta aviso={a} hoy={hoy} asistente={inicial.asistente ?? null} onCambio={poner} onCerrado={() => (quitar(a.id), router.refresh())} /> });
  }
  const visibles = todos ? renglones : renglones.slice(0, A_LA_VISTA);
  const ocultos = renglones.length - visibles.length;

  return (
    <ul className="divide-y divide-slate-100 border-t border-slate-100">
      {visibles.map((r) => (
        <li key={r.clave}>{r.nodo}</li>
      ))}
      {ocultos > 0 && (
        <li>
          <button type="button" onClick={() => setTodos(true)} className="w-full px-4 py-3 text-left text-[14px] font-semibold sm:px-5" style={{ color: COLOR.azul }}>
            Ver {ocultos} más
          </button>
        </li>
      )}
    </ul>
  );
}

/** Varias cirugías ya pasaron sin registrar: un renglón «N cirugías por confirmar» que se abre. */
function PorConfirmar({ avisos, hoy, asistente, onCambio, onCerrado }: { avisos: AvisoMedico[]; hoy: string; asistente: string | null; onCambio: (a: AvisoMedico) => void; onCerrado: (id: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <div>
      <button type="button" onClick={() => setAbierto((v) => !v)} aria-expanded={abierto} className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left sm:px-5">
        <span>
          {avisos.some((a) => a.urgente) && <Urgente />}
          <span className="block text-[15px] font-semibold" style={{ color: COLOR.profundo }}>
            {avisos.length} cirugías por confirmar
          </span>
          <span className="block text-[13px] text-slate-500">¿Ya se realizaron? {avisos.map((a) => a.paciente).filter(Boolean).join(", ")}</span>
        </span>
        <span className="shrink-0 text-[13px] font-semibold" style={{ color: COLOR.azul }}>
          {abierto ? "Cerrar" : "Ver"}
        </span>
      </button>
      {abierto && (
        <ul className="divide-y divide-slate-100 border-t border-slate-100 bg-slate-50/50">
          {avisos.map((a) => (
            <li key={a.id}>
              <Tarjeta aviso={{ ...a, urgente: false }} hoy={hoy} asistente={asistente} onCambio={onCambio} onCerrado={() => onCerrado(a.id)} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Tarjeta({ aviso: a, hoy, asistente, onCambio, onCerrado }: { aviso: AvisoMedico; hoy: string; asistente: string | null; onCambio: (a: AvisoMedico) => void; onCerrado: () => void }) {
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [nota, setNota] = useState<string | null>(null);
  const [cambiando, setCambiando] = useState(false);
  const [fecha, setFecha] = useState<string | null>(null);
  const [quien, setQuien] = useState<"lymbika" | "asistente" | null>(null);
  const router = useRouter();

  async function correr<T>(fn: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, despues: (d: T) => void) {
    if (ocupado) return; // doble toque: el segundo no hace nada
    setOcupado(true);
    setError(null);
    let r: { ok: true; data: T } | { ok: false; error: string };
    try {
      r = await fn();
    } catch {
      // Sin internet la acción del servidor ni siquiera sale: no cambió nada.
      r = { ok: false, error: "Sin conexión. No se hizo nada; intenta de nuevo." };
    }
    setOcupado(false);
    if (!r.ok) return setError(r.error);
    despues(r.data);
  }

  const responder = (accion: "si" | "cambiar" | "ahora_no") =>
    correr(
      () => responderAviso(a.id, accion, accion === "cambiar" ? { fecha, quien } : {}),
      (d) => {
        setCambiando(false);
        if (accion === "ahora_no") {
          if (d.porEquipo) {
            setNota("Lo pasé al equipo: la cirugía es en menos de 72 horas.");
            return onCambio({ ...d, estado: "en_curso" });
          }
          return onCerrado();
        }
        onCambio(d);
        if (d.accion === "abrir" && a.href) router.push(a.href);
      },
    );

  const propuesto = a.estado === "propuesto" || (a.estado === "cambiado" && !a.seguimiento);
  // «¿Ya se realizó?»: cuatro respuestas propias (mismo componente que Operación) y «Ahora no».
  if (a.accion === "realizada" && a.caso && (propuesto || a.estado === "ahora_no"))
    return (
      <div className="px-4 py-3.5 sm:px-5" aria-busy={ocupado}>
        {a.urgente && <Urgente />}
        <YaSeRealizo
          caso={a.caso}
          paciente={a.paciente}
          fecha={a.cirugia}
          // Deja ver la confirmación («Listo…», «Cerré…») un momento antes de quitar la tarjeta.
          onListo={() => setTimeout(onCerrado, 2000)}
          mientrasPregunta={
            <button type="button" onClick={() => responder("ahora_no")} disabled={ocupado} className="text-[13px] font-semibold text-slate-500 underline-offset-2 hover:underline disabled:opacity-50">
              Ahora no
            </button>
          }
        />
        {error && (
          <p role="alert" className="mt-2 text-[13px] font-medium text-red-600">
            {error}
          </p>
        )}
      </div>
    );
  const revisar = (a.accion === "abrir" && a.estado === "aceptado") || (a.estado === "terminado" && (a.accion === "conseguir" || a.accion === "abrir" || Boolean(a.revisar)));
  const terminado = a.estado === "terminado";

  return (
    <div className="px-4 py-3.5 sm:px-5" aria-busy={ocupado}>
      {a.urgente && propuesto && <Urgente />}
      {terminado && a.resultado ? (
        <>
          {a.paciente && <p className="text-[12px] font-semibold text-slate-500">{a.paciente}</p>}
          <p className="flex items-start gap-1.5 text-[15px] font-semibold leading-snug text-[#102443]">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00B7AD]" aria-hidden /> {a.resultado}
          </p>
        </>
      ) : (
        <p className="text-[15px] font-semibold leading-snug text-[#102443]">{a.texto}</p>
      )}
      {a.detalle && !terminado && <p className="mt-0.5 text-[13px] leading-snug text-slate-500">{a.detalle}</p>}
      {propuesto && a.preparado && <p className="mt-2 rounded-xl bg-[#eef4ff] px-3 py-2 text-[13px] leading-snug text-[#102443]">{a.preparado}</p>}
      {!propuesto && !terminado && a.seguimiento && (
        <p className={`mt-1.5 flex items-center gap-1.5 text-[13px] font-medium ${a.seguimiento.retrasado ? "text-amber-700" : "text-[#2459E8]"}`}>
          <Clock className="h-3.5 w-3.5" aria-hidden /> {a.seguimiento.texto}
        </p>
      )}
      {nota && <p className="mt-1.5 text-[13px] font-medium text-[#2459E8]">{nota}</p>}

      {propuesto && !cambiando && (
        <div className="mt-3 flex gap-2">
          <Boton principal onClick={() => responder("si")} disabled={ocupado}>
            {ocupado ? "Haciéndolo…" : "Sí, hazlo"}
          </Boton>
          {a.accion !== "abrir" && (
            <Boton onClick={() => setCambiando(true)} disabled={ocupado}>
              Cambiar
            </Boton>
          )}
          <Boton onClick={() => responder("ahora_no")} disabled={ocupado}>
            Ahora no
          </Boton>
        </div>
      )}

      {propuesto && cambiando && (
        <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3">
          <Grupo titulo="¿Para cuándo?">
            {[
              ["Mañana", sumar(hoy, 1)],
              ["En 3 días", sumar(hoy, 3)],
              ["En una semana", sumar(hoy, 7)],
            ].map(([t, f]) => (
              <Chip key={f} activo={fecha === f} onClick={() => setFecha(fecha === f ? null : f)} titulo={dia(f)}>
                {t}
              </Chip>
            ))}
          </Grupo>
          <Grupo titulo="¿Quién lo hace?">
            <Chip activo={quien === "lymbika"} onClick={() => setQuien(quien === "lymbika" ? null : "lymbika")}>
              Lymbika
            </Chip>
            {asistente && (
              <Chip activo={quien === "asistente"} onClick={() => setQuien(quien === "asistente" ? null : "asistente")}>
                {`Mi asistente (${asistente})`}
              </Chip>
            )}
          </Grupo>
          <div className="flex gap-2">
            <Boton principal onClick={() => responder("cambiar")} disabled={ocupado || (!fecha && !quien)}>
              {ocupado ? "Haciéndolo…" : "Listo, hazlo así"}
            </Boton>
            <Boton onClick={() => setCambiando(false)} disabled={ocupado}>
              Cancelar
            </Boton>
          </div>
        </div>
      )}

      {revisar && (
        <div className="mt-3 flex gap-2">
          {a.href && (
            <Link href={a.href} className="inline-flex h-11 flex-1 items-center justify-center rounded-xl text-[14px] font-bold text-white" style={{ background: COLOR.profundo }}>
              Abrir
            </Link>
          )}
          <Boton onClick={() => correr(() => marcarRevisado(a.id), onCerrado)} disabled={ocupado}>
            {ocupado ? "Guardando…" : "Ya lo revisé"}
          </Boton>
        </div>
      )}

      {terminado && !revisar && (
        <div className="mt-3 flex">
          <Boton onClick={() => correr(() => enterado(a.id), onCerrado)} disabled={ocupado}>
            Entendido
          </Boton>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-[13px] font-medium text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}

function Urgente() {
  return <span className="mb-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-amber-900">Urgente</span>;
}

function Boton({ principal, children, ...p }: { principal?: boolean; children: React.ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      {...p}
      className={`h-11 flex-1 rounded-xl px-2 text-[14px] font-bold transition disabled:opacity-50 ${principal ? "text-white hover:brightness-110" : "bg-white text-[#102443] ring-1 ring-slate-200 hover:ring-[#2459E8]/40"}`}
      style={principal ? { background: COLOR.profundo } : undefined}
    >
      {children}
    </button>
  );
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-1.5 text-[12px] font-semibold text-slate-500">{titulo}</p>
      <div className="flex flex-wrap gap-1.5">{children}</div>
    </div>
  );
}

function Chip({ activo, onClick, titulo, children }: { activo: boolean; onClick: () => void; titulo?: string; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} title={titulo} aria-pressed={activo} className={`h-10 rounded-full px-3.5 text-[13px] font-semibold transition ${activo ? "bg-[#102443] text-white" : "bg-white text-[#102443] ring-1 ring-slate-200"}`}>
      {children}
    </button>
  );
}
