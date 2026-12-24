"use client";

import { useState, useTransition } from "react";
import { CalendarClock, Check, Clock3, ExternalLink, Loader2, Send, Tags, UserRound } from "lucide-react";
import { toast } from "sonner";
import { guardarClinica, type CambiosClinica, type Clinica, type PerfilClinica } from "./servicios-acciones";

/**
 * Servicios y tarifas del médico (23-dic-2026: «Editarlos desde aquí es lo siguiente que
 * conectamos»). Tres bloques: su perfil (se publica al guardar), su horario y sus servicios.
 * Los precios no se publican solos: llegan a coordinación con el antes y el después, porque
 * alimentan las páginas de la red, los paquetes y el cobro del POS. La pantalla lo dice.
 */

const caja = "rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,36,67,0.04)] sm:p-6";
const entrada =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[15px] text-[#102443] outline-none transition focus:border-[#2459E8]/50 focus:bg-white focus:ring-4 focus:ring-[#2459E8]/10 disabled:text-slate-400";
const etiqueta = "mb-1 block text-xs font-semibold text-slate-600";
const pesos = (n: number | null) => (n == null || n <= 0 ? "Sin precio" : n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 }));

const CAMPOS_PERFIL: { k: keyof PerfilClinica; t: string; ayuda?: string; max: number }[] = [
  { k: "languagesSpoken", t: "Idiomas", ayuda: "Por ejemplo: Español, inglés", max: 120 },
  { k: "web", t: "Página web", ayuda: "https://…", max: 200 },
  { k: "instagram", t: "Instagram", ayuda: "Tu usuario o el enlace", max: 200 },
  { k: "facebook", t: "Facebook", ayuda: "Tu página o el enlace", max: 200 },
  { k: "tiktok", t: "TikTok", max: 200 },
];

function Titulo({ icono: Icono, t, d }: { icono: typeof UserRound; t: string; d: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2459E8] to-[#00B7AD] text-white shadow-sm">
        <Icono className="h-5 w-5" />
      </span>
      <span>
        <h2 className="text-lg font-extrabold leading-tight text-[#102443]">{t}</h2>
        <p className="text-sm text-slate-500">{d}</p>
      </span>
    </div>
  );
}

type Fila = { precio: string; duracion: string };

export default function ServiciosTarifas({ inicial }: { inicial: Clinica }) {
  const [c, setC] = useState(inicial);
  const [perfil, setPerfil] = useState<PerfilClinica>(inicial.perfil);
  const filasDe = (x: Clinica) => Object.fromEntries(x.tarifas.map((t) => [t.documentId, { precio: t.precio ? String(t.precio) : "", duracion: t.duracion ? String(t.duracion) : "" }]));
  const [filas, setFilas] = useState<Record<string, Fila>>(filasDe(inicial));
  const [consulta, setConsulta] = useState(inicial.precioConsulta ? String(inicial.precioConsulta) : "");
  const [nota, setNota] = useState("");
  const [cargando, empezar] = useTransition();
  const lectura = !c.puedeEditar;

  // Solo lo que cambió viaja al servidor.
  const cambios: CambiosClinica = {};
  const p: Partial<PerfilClinica> = {};
  for (const k of Object.keys(perfil) as (keyof PerfilClinica)[]) if ((perfil[k] ?? "") !== (c.perfil[k] ?? "")) p[k] = perfil[k] ?? "";
  if (Object.keys(p).length) cambios.perfil = p;
  if (consulta && Number(consulta) !== (c.precioConsulta ?? 0)) cambios.precioConsulta = Number(consulta);
  const tarifas = c.tarifas.flatMap((t) => {
    const f = filas[t.documentId];
    const x: { documentId: string; precio?: number; duracion?: number | null } = { documentId: t.documentId };
    if (f.precio && Number(f.precio) !== (t.precio ?? 0)) x.precio = Number(f.precio);
    if ((f.duracion ? Number(f.duracion) : null) !== (t.duracion ?? null)) x.duracion = f.duracion ? Number(f.duracion) : null;
    return Object.keys(x).length > 1 ? [x] : [];
  });
  if (tarifas.length) cambios.tarifas = tarifas;
  const pidePrecio = cambios.precioConsulta !== undefined || tarifas.some((t) => t.precio !== undefined);
  if (pidePrecio && nota.trim()) cambios.nota = nota.trim();
  const hayCambios = Object.keys(cambios).length > 0;

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    empezar(async () => {
      const r = await guardarClinica(cambios);
      if (!r.ok) return void toast.error(r.error);
      const nueva = r.data.clinica;
      setC(nueva);
      setPerfil(nueva.perfil);
      setFilas(filasDe(nueva));
      setConsulta(nueva.precioConsulta ? String(nueva.precioConsulta) : "");
      setNota("");
      const partes = [
        r.data.guardado ? "Listo, ya se ve en tu perfil." : null,
        r.data.preciosPedidos ? `Tu cambio de ${r.data.preciosPedidos === 1 ? "precio" : `${r.data.preciosPedidos} precios`} llegó a coordinación; te avisan al aplicarlo.` : null,
      ].filter(Boolean);
      toast.success(partes.join(" ") || "Sin cambios.");
    });
  };

  return (
    <form onSubmit={guardar} className="space-y-6 pb-24">
      {lectura && <p className="rounded-2xl bg-slate-100 px-4 py-3 text-sm text-slate-600">Ves los servicios de {c.nombre ?? "tu doctor"}. Los cambia el doctor.</p>}

      {c.solicitudes.length > 0 && (
        <section className="rounded-3xl border border-[#2459E8]/20 bg-[#2459E8]/[0.04] p-5">
          <h2 className="mb-1 flex items-center gap-2 text-sm font-bold text-[#102443]">
            <Send className="h-4 w-4 text-[#2459E8]" /> Cambios de precio en revisión
          </h2>
          <p className="mb-2 text-xs text-slate-500">Coordinación los revisa contra las páginas de la red y el cobro en farmacia, y los aplica.</p>
          <ul className="space-y-1 text-sm text-slate-700">
            {c.solicitudes.flatMap((s) => s.lineas.map((l) => <li key={s.documentId + l}>• {l}</li>))}
          </ul>
        </section>
      )}

      <section className={caja} aria-labelledby="sobre-ti">
        <Titulo icono={UserRound} t="Sobre ti" d="Lo primero que leen tus pacientes en tu perfil. Se publica al guardar." />
        <label className="block">
          <span className={etiqueta}>Cómo atiendes y a quién</span>
          <textarea
            className={`${entrada} h-auto min-h-[120px] py-3`}
            maxLength={2000}
            disabled={lectura}
            value={perfil.about ?? ""}
            onChange={(e) => setPerfil({ ...perfil, about: e.target.value })}
            placeholder="Por ejemplo: atiendo adultos con diabetes e hipertensión; consulta con tiempo para explicar."
          />
        </label>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {CAMPOS_PERFIL.map((f) => (
            <label key={f.k}>
              <span className={etiqueta}>{f.t}</span>
              <input className={entrada} maxLength={f.max} disabled={lectura} value={perfil[f.k] ?? ""} onChange={(e) => setPerfil({ ...perfil, [f.k]: e.target.value })} />
              {f.ayuda && <span className="mt-1 block text-xs text-slate-400">{f.ayuda}</span>}
            </label>
          ))}
        </div>
      </section>

      <section className={caja} aria-labelledby="horario">
        <Titulo icono={CalendarClock} t="Días y horario de consulta" d="Sale en tu perfil. Las horas que ofrece la agenda en línea las ajusta coordinación." />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="sm:col-span-3">
            <span className={etiqueta}>Días</span>
            <input className={entrada} maxLength={200} disabled={lectura} value={perfil.dayAvailable ?? ""} onChange={(e) => setPerfil({ ...perfil, dayAvailable: e.target.value })} placeholder="Lunes a viernes y sábado por la mañana" />
          </label>
          <label>
            <span className={etiqueta}>Desde</span>
            <input type="time" className={entrada} disabled={lectura} value={perfil.startAvailability ?? ""} onChange={(e) => setPerfil({ ...perfil, startAvailability: e.target.value })} />
          </label>
          <label>
            <span className={etiqueta}>Hasta</span>
            <input type="time" className={entrada} disabled={lectura} value={perfil.closedAvailability ?? ""} onChange={(e) => setPerfil({ ...perfil, closedAvailability: e.target.value })} />
          </label>
        </div>
      </section>

      <section className={caja} aria-labelledby="servicios">
        <Titulo icono={Tags} t="Servicios y precios" d="La duración se guarda al momento. Un precio nuevo va a coordinación antes de publicarse." />
        <ul className="divide-y divide-slate-100">
          <li className="grid grid-cols-[1fr_8rem] items-center gap-3 py-3">
            <span className="min-w-0">
              <b className="block text-sm text-[#102443]">Consulta (precio de tu perfil)</b>
              <span className="block text-xs text-slate-500">Hoy: {pesos(c.precioConsulta)}</span>
            </span>
            <label>
              <span className="sr-only">Precio de consulta</span>
              <input className={entrada} inputMode="decimal" disabled={lectura} value={consulta} onChange={(e) => setConsulta(e.target.value.replace(/[^\d.]/g, ""))} placeholder="$" />
            </label>
          </li>
          {c.tarifas.map((t) => {
            const f = filas[t.documentId];
            const nuevo = f.precio && Number(f.precio) !== (t.precio ?? 0);
            return (
              <li key={t.documentId} className="grid grid-cols-[1fr_8rem] items-center gap-3 py-3 sm:grid-cols-[1fr_6.5rem_8rem]">
                <span className="min-w-0">
                  <b className="block truncate text-sm text-[#102443]">{t.nombre}</b>
                  <span className="block truncate text-xs text-slate-500">{[t.lugar, `Hoy: ${pesos(t.precio)}`].filter(Boolean).join(" · ")}</span>
                </span>
                <label className="order-last col-span-2 flex items-center gap-2 sm:order-none sm:col-span-1">
                  <Clock3 className="h-4 w-4 shrink-0 text-slate-400 sm:hidden" />
                  <span className="sr-only">Duración en minutos</span>
                  <input
                    className={entrada}
                    inputMode="numeric"
                    disabled={lectura}
                    value={f.duracion}
                    onChange={(e) => setFilas({ ...filas, [t.documentId]: { ...f, duracion: e.target.value.replace(/\D/g, "") } })}
                    placeholder="min"
                  />
                </label>
                <label>
                  <span className="sr-only">Precio</span>
                  <input
                    className={`${entrada} ${nuevo ? "border-[#2459E8]/60 bg-white" : ""}`}
                    inputMode="decimal"
                    disabled={lectura}
                    value={f.precio}
                    onChange={(e) => setFilas({ ...filas, [t.documentId]: { ...f, precio: e.target.value.replace(/[^\d.]/g, "") } })}
                    placeholder="$"
                  />
                </label>
              </li>
            );
          })}
        </ul>
        {c.tarifas.length === 0 && <p className="mt-2 text-sm text-slate-500">Aún no tienes servicios dados de alta. Pídele a coordinación que agregue los que haces (valoración, procedimientos, paquetes).</p>}
        {pidePrecio && (
          <label className="mt-4 block">
            <span className={etiqueta}>¿Algo que deba saber coordinación? (opcional)</span>
            <input className={entrada} maxLength={500} value={nota} onChange={(e) => setNota(e.target.value)} placeholder="Por ejemplo: a partir de enero" />
          </label>
        )}
      </section>

      {c.slug && (
        <a href={`/doctor/${c.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-1 text-sm font-semibold text-[#2459E8] hover:underline">
          Ver mi perfil como lo ven mis pacientes <ExternalLink className="h-4 w-4" />
        </a>
      )}

      {!lectura && (
        <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+4.5rem)] z-30 px-4 lg:bottom-6">
          <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 rounded-full border border-slate-200 bg-white/95 py-2 pl-5 pr-2 shadow-lg backdrop-blur">
            <span className="text-sm text-slate-600">{hayCambios ? (pidePrecio ? "Los precios van a revisión" : "Cambios sin guardar") : "Todo guardado"}</span>
            <button
              type="submit"
              disabled={cargando || !hayCambios}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#2459E8] px-6 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-50"
            >
              {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : !hayCambios ? <Check className="h-4 w-4" /> : null}
              {pidePrecio ? "Guardar y enviar" : "Guardar"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}
