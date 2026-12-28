"use client";

/**
 * Preparar cirugía (26-dic-2026, Dr. Parra): el cirujano escribe o dicta qué cirugía y dónde, o la
 * elige; se recupera su paquete (hospitales con precio autorizado, estudios y valoraciones, equipo,
 * material y documentos) y se liga al caso del paciente. Nada de esto cambia la plantilla: lo de
 * cada paciente se ajusta en la pantalla del caso. Sin modelo: reglas fijas (`leerPreparacion`).
 */

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Mic, Square, Stethoscope } from "lucide-react";
import { useDictado } from "../../components/use-dictado";
import { guardarCaso } from "../acciones";
import { coordinarSinConsulta } from "../../consulta/acciones";
import { CLAVE_PREPARAR, leerPreparacion } from "../preparar";
import type { Ficha, Renglon } from "../tipos";
import { casosMencionados, type SituacionCaso } from "../../medico/resuelve-lymbika";
import { CLAVE_CLINICO } from "../../medico/avisos-tipos";

const pesos = (n: number | null | undefined) => (n == null ? "—" : n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }));
const tarjeta = "rounded-2xl border border-slate-200 bg-white p-4";
const boton = "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition disabled:opacity-50";
const primario = `${boton} bg-[#2459E8] text-white hover:bg-[#1d4ac4]`;
const chip = (on: boolean) => `rounded-full border px-3 py-2 text-sm ${on ? "border-[#2459E8] bg-[#2459E8] text-white" : "border-slate-200 text-[#102443]"}`;
const nombreFicha = (f: Ficha) => f.publicado?.paquete ?? f.nombre ?? f.cirugia?.nombre ?? "Paquete";

export default function PrepararCirugia({ fichas, casos, casoInicial }: { fichas: Ficha[]; casos: SituacionCaso[]; casoInicial: string | null }) {
  const router = useRouter();
  const [texto, setTexto] = useState("");
  // Lo que escribió o dictó en Inicio: se lee una vez y se borra del teléfono.
  useEffect(() => {
    let t: string | null = null;
    try { t = sessionStorage.getItem(CLAVE_PREPARAR); sessionStorage.removeItem(CLAVE_PREPARAR); } catch {}
    if (t) setTexto(t.slice(0, 300));
  }, []);
  const lectura = useMemo(() => (texto.trim() ? leerPreparacion(texto, fichas) : null), [texto, fichas]);
  const [fichaId, setFichaId] = useState<string | null>(null);
  const [hospitalNombre, setHospital] = useState<string | null>(null);
  const ficha = fichas.find((f) => f.documentId === fichaId) ?? lectura?.ficha ?? (fichas.length === 1 ? fichas[0] : null);
  const renglones = ficha?.renglones ?? [];
  const hospital: Renglon | null = renglones.find((r) => r.nombre === hospitalNombre) ?? (ficha && lectura?.ficha?.documentId === ficha.documentId ? lectura.hospital : null);
  const [caso, setCaso] = useState<string | null>(casoInicial);
  const [nuevo, setNuevo] = useState({ nombre: "", telefono: "", consentimiento: false });
  const [error, setError] = useState<string | null>(null);
  const [ocupado, empezar] = useTransition();
  const voz = useDictado((t) => setTexto((x) => [x, t].filter(Boolean).join(" ")));
  // Si lo escrito nombra a un solo paciente suyo, queda elegido (él puede cambiarlo).
  const [elegido, setElegido] = useState(false);
  const mencionado = useMemo(() => {
    const m = texto.trim() ? casosMencionados(texto, casos) : [];
    return m.length === 1 ? m[0].caso : null;
  }, [texto, casos]);
  const casoFinal = elegido ? caso : (caso ?? mencionado);

  const conPrecio = hospital?.serviceRate && hospital.total != null;
  const nuevoValido = nuevo.nombre.trim().length > 2 && nuevo.telefono.replace(/\D/g, "").length >= 10 && nuevo.consentimiento;
  const listo = Boolean(ficha && conPrecio && (casoFinal === "nuevo" ? nuevoValido : casoFinal));

  function preparar() {
    if (!ficha || !hospital?.serviceRate) return;
    setError(null);
    empezar(async () => {
      let id = casoFinal;
      if (casoFinal === "nuevo") {
        const c = await coordinarSinConsulta({
          opKey: `preparar:${ficha.documentId}:${Date.now()}`,
          necesidades: [{ tipo: "cirugia", detalle: `${nombreFicha(ficha)} en ${hospital.nombre}` }],
          nota: "Preparar cirugía con el paquete del cirujano.",
          pacienteNombre: nuevo.nombre.trim(),
          pacienteTelefono: nuevo.telefono.trim(),
          consentimiento: nuevo.consentimiento,
        });
        if (!c.ok) return setError(c.error);
        id = c.data.caso;
      }
      if (!id) return;
      const hospitalId = ficha.hospitales.find((h) => h.nombre === hospital.nombre)?.hospital ?? null;
      const r = await guardarCaso(id, { paquete: hospital.serviceRate!, ...(hospitalId ? { hospital: hospitalId } : {}) });
      if (!r.ok) return setError(r.error);
      // Lado, nivel y alergias de lo que escribió se acomodan en la pantalla del caso.
      try {
        if (texto.trim()) sessionStorage.setItem(CLAVE_CLINICO + id, texto.trim());
      } catch {}
      router.push(`/dashboard/asistente/cirugia/${id}`);
    });
  }

  return (
    <div className="mx-auto max-w-xl space-y-4 pb-28">
      <header className="space-y-1 px-1">
        <h1 className="text-[1.6rem] font-semibold leading-tight tracking-tight text-[#102443]">Preparar cirugía</h1>
        <p className="text-sm text-slate-500">Usa tu paquete; no se vuelve a capturar.</p>
      </header>

      <section className={`${tarjeta} space-y-2`}>
        <label htmlFor="que" className="text-sm font-semibold text-[#102443]">¿Qué cirugía y dónde?</label>
        <div className="flex gap-2">
          <textarea
            id="que"
            rows={2}
            value={voz.escuchando && voz.provisional ? `${texto} ${voz.provisional}` : texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Hernia lumbar de un nivel, sin instrumentación, en Star Médica"
            className="min-w-0 flex-1 rounded-xl border border-slate-200 p-3 text-base text-[#102443]"
          />
          {voz.disponible && (
            <button type="button" onClick={voz.alternar} aria-label={voz.escuchando ? "Dejar de dictar" : "Dictar"} className={`grid h-11 w-11 shrink-0 place-items-center rounded-full ${voz.escuchando ? "bg-red-600 text-white" : "bg-[#E9F0FF] text-[#2459E8]"}`}>
              {voz.escuchando ? <Square className="h-4 w-4" /> : <Mic className="h-5 w-5" />}
            </button>
          )}
        </div>
        {lectura?.faltan.map((f) => <p key={f} className="text-xs font-semibold text-amber-700">{f}</p>)}
        {(lectura?.empates.length ? lectura.empates : !lectura?.ficha && fichas.length > 1 ? fichas : []).length > 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {(lectura?.empates.length ? lectura.empates : fichas).map((f) => (
              <button key={f.documentId} type="button" className={chip(ficha?.documentId === f.documentId)} onClick={() => setFichaId(f.documentId)}>
                {nombreFicha(f)}
              </button>
            ))}
          </div>
        )}
      </section>

      {ficha && (
        <section className={`${tarjeta} space-y-3`} aria-label="Tu paquete">
          <div className="flex items-start gap-3">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#E6FAF8] text-[#00B7AD]"><Stethoscope className="h-5 w-5" /></span>
            <span className="min-w-0">
              <b className="block text-[#102443]">{nombreFicha(ficha)}</b>
              <span className="block text-xs text-slate-500">{ficha.cirugia?.nombre}</span>
            </span>
          </div>

          <div>
            <p className="mb-1.5 text-xs font-semibold text-slate-500">Hospital y precio autorizado</p>
            <div className="space-y-1.5">
              {renglones.map((r) => {
                const on = hospital?.nombre === r.nombre;
                const sinPrecio = !r.serviceRate || r.total == null;
                return (
                  <button key={r.nombre} type="button" disabled={sinPrecio} onClick={() => setHospital(r.nombre)} className={`flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left text-sm ${on ? "border-[#2459E8] bg-[#F3F7FF]" : "border-slate-200"} ${sinPrecio ? "opacity-60" : ""}`}>
                    <span className="flex items-center gap-2 text-[#102443]">{on && <Check className="h-4 w-4 text-[#2459E8]" />}{r.nombre}</span>
                    <span className="text-xs text-slate-500">{sinPrecio ? "Sin precio autorizado" : <b className="text-[#102443]">{pesos(r.total)}</b>}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <Lista titulo="Estudios y valoraciones" items={ficha.requisitos.map((r) => ("siempre" in r.regla ? r.nombre : `${r.nombre} (desde ${r.regla.edadMin} años)`))} />
          <Lista titulo="Equipo quirúrgico" items={ficha.equipoQuirurgico.filter((e) => e.participa !== false).map((e) => e.rol)} />
          <Lista titulo="Material e instrumental" items={ficha.equipoInsumos} vacio="Sin capturar en tu paquete" />
          <Lista titulo="Documentos" items={ficha.documentos.map((d) => d.nombre)} />
          <p className="text-xs text-slate-500">Lo de este paciente (quitar o pedir algo más) se ajusta en su caso; tu paquete no cambia.</p>
        </section>
      )}

      {ficha && conPrecio && (
        <section className={`${tarjeta} space-y-2`} aria-label="Paciente">
          <p className="text-sm font-semibold text-[#102443]">¿Para qué paciente?</p>
          <div className="flex flex-wrap gap-2">
            {casoInicial && ![...casos].sort((x, y) => Number(y.caso === mencionado) - Number(x.caso === mencionado)).slice(0, 8).some((c) => c.caso === casoInicial) && (
              <button type="button" className={chip(casoFinal === casoInicial)} onClick={() => (setCaso(casoInicial), setElegido(true))}>
                {casos.find((c) => c.caso === casoInicial)?.paciente ?? "Paciente de esta consulta"}
              </button>
            )}
            {[...casos].sort((x, y) => Number(y.caso === mencionado) - Number(x.caso === mencionado)).slice(0, 8).map((c) => (
              <button key={c.caso} type="button" className={chip(casoFinal === c.caso)} onClick={() => (setCaso(c.caso), setElegido(true))}>
                {c.paciente}
                {c.folio ? <span className="ml-1 opacity-70">· {c.folio}</span> : null}
              </button>
            ))}
            <button type="button" className={chip(casoFinal === "nuevo")} onClick={() => (setCaso("nuevo"), setElegido(true))}>Paciente nuevo</button>
          </div>
          {casoFinal === "nuevo" && (
            <div className="space-y-2 pt-1">
              <input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Nombre del paciente" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-base" />
              <input value={nuevo.telefono} onChange={(e) => setNuevo({ ...nuevo, telefono: e.target.value })} inputMode="tel" placeholder="WhatsApp" className="h-11 w-full rounded-xl border border-slate-200 px-3 text-base" />
              <label className="flex items-start gap-2 text-xs text-slate-600">
                <input type="checkbox" checked={nuevo.consentimiento} onChange={(e) => setNuevo({ ...nuevo, consentimiento: e.target.checked })} className="mt-0.5" />
                El paciente aceptó que Lymbika lo contacte para coordinar su cirugía.
              </label>
            </div>
          )}
        </section>
      )}

      {error && <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700" role="alert">{error}</p>}

      <div className="fixed inset-x-0 bottom-16 z-30 border-t border-slate-200/70 bg-white/90 px-4 py-3 backdrop-blur sm:static sm:border-0 sm:bg-transparent sm:p-0">
        <div className="mx-auto max-w-xl">
          <button type="button" className={`${primario} w-full`} disabled={!listo || ocupado} onClick={preparar}>
            {ocupado ? "Preparando…" : "Preparar cirugía"}
          </button>
        </div>
      </div>
    </div>
  );
}

function Lista({ titulo, items, vacio = "—" }: { titulo: string; items: string[]; vacio?: string }) {
  return (
    <div>
      <p className="text-xs font-semibold text-slate-500">{titulo}</p>
      <p className="text-sm text-[#102443]">{items.length ? items.join(" · ") : <span className="text-slate-400">{vacio}</span>}</p>
    </div>
  );
}
