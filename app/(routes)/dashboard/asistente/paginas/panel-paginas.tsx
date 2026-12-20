"use client";

import { useMemo, useState, useTransition } from "react";
import { RefreshCw } from "lucide-react";
import { resumenConteos } from "./acciones";
import type { ResumenConteos, ResumenPagina } from "./tipos";

/** Contactos reales: mandó WhatsApp o correo desde la guía, llamó o abrió el asistente. */
const esContacto = (e: string) => /^(envia-|correo-|aparta-)/.test(e) || ["llamar", "whatsapp", "asistente"].includes(e);

const GUIAS: Record<string, string> = {
  cita: "cita con el doctor",
  estudios: "estudios de imagen",
  consulta: "consulta",
  enfermeria: "enfermería",
  cirugia: "cirugía",
  especialista: "buscar especialista",
  receta: "farmacia",
  inicio: "«¿En qué te ayudamos?»",
  membresia: "membresía",
  presupuesto: "su presupuesto",
  laboratorio: "laboratorio",
  "alta-especialidad": "medicamento de alta especialidad",
};

const titulo = (s: string) => s.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Nombre del evento para el equipo (los eventos los define `public/unidades/farmacia-conteo.js`). */
function etiqueta(e: string): string {
  const fijos: Record<string, string> = {
    llamar: "Llamó por teléfono",
    "llamar-911": "Tocó «Llama al 911»",
    asistente: "Abrió «Asistente de salud»",
    whatsapp: "Abrió WhatsApp directo",
    "como-llegar": "Tocó «Cómo llegar»",
    estudio: "Agregó un estudio al carrito",
    buscador: "Usó el buscador de medicamentos",
    "foto-receta": "Subió foto de su receta para cotizar",
    "presupuesto-consulta": "Presupuesto: agregó consulta",
    "presupuesto-enfermeria": "Presupuesto: agregó enfermería",
    "presupuesto-cirugia": "Presupuesto: agregó una cirugía",
    "presupuesto-medicamento": "Presupuesto: agregó un medicamento",
  };
  if (fijos[e]) return fijos[e];
  const m = /^(abre|envia|correo|aparta)-(.+)$/.exec(e);
  if (!m) return titulo(e);
  const [, accion, g] = m;
  const que = g.startsWith("esp-") ? `especialista de ${titulo(g.slice(4)).toLowerCase()}` : GUIAS[g] ?? titulo(g).toLowerCase();
  return accion === "abre" ? `Abrió ${que}` : accion === "envia" ? `Mandó WhatsApp: ${que}` : accion === "aparta" ? `Apartó en línea: ${que}` : `Mandó correo: ${que}`;
}

const numero = (n: number) => n.toLocaleString("es-MX");
const diaCorto = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", timeZone: "UTC" });

type Unidad = { unidad: string; vistas: number; toques: number; contactos: number; eventos: { evento: string; total: number }[]; porDia: Map<string, { vistas: number; contactos: number }>; paginas: ResumenPagina[] };

function agrupar(paginas: ResumenPagina[]): Unidad[] {
  const m = new Map<string, Unidad>();
  for (const p of paginas) {
    const u: Unidad = m.get(p.unidad) ?? { unidad: p.unidad, vistas: 0, toques: 0, contactos: 0, eventos: [], porDia: new Map(), paginas: [] };
    u.vistas += p.vistas;
    u.toques += p.toques;
    u.paginas.push(p);
    for (const e of p.eventos) {
      const ya = u.eventos.find((x) => x.evento === e.evento);
      if (ya) ya.total += e.total;
      else u.eventos.push({ ...e });
      if (esContacto(e.evento)) u.contactos += e.total;
    }
    for (const d of p.porDia) {
      const ya = u.porDia.get(d.dia) ?? { vistas: 0, contactos: 0 };
      ya.vistas += d.vistas;
      u.porDia.set(d.dia, ya);
    }
    m.set(p.unidad, u);
  }
  for (const u of m.values()) u.eventos.sort((a, b) => b.total - a.total);
  return [...m.values()].sort((a, b) => b.vistas - a.vistas);
}

/** Días del rango, del más viejo al más nuevo, para que los días sin visitas salgan en cero. */
function diasDe(desde: string, hasta: string) {
  const r: string[] = [];
  const d = new Date(`${desde}T12:00:00Z`);
  while (d.toISOString().slice(0, 10) <= hasta && r.length < 120) {
    r.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return r;
}

export default function PanelPaginas({ inicial, nombres }: { inicial: ResumenConteos; nombres: Record<string, string> }) {
  const [datos, setDatos] = useState(inicial);
  const [dias, setDias] = useState(7);
  const [error, setError] = useState<string | null>(null);
  const [cargando, iniciar] = useTransition();
  const unidades = useMemo(() => agrupar(datos.paginas), [datos]);
  const rango = useMemo(() => diasDe(datos.desde, datos.hasta), [datos]);

  function cargar(n: number) {
    setDias(n);
    iniciar(async () => {
      const r = await resumenConteos(n);
      if (r.ok) {
        setDatos(r.data);
        setError(null);
      } else setError(r.error);
    });
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-extrabold tracking-[0.12em] text-[#fd5704]">EQUIPO LYMBIKA</p>
          <h1 className="text-2xl font-extrabold text-[#021e59] sm:text-3xl">Páginas de las unidades</h1>
          <p className="text-sm text-muted-foreground">Cuánta gente entra a la página de cada punto y qué toca. Sin datos de nadie: solo totales por día.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[7, 30, 90].map((n) => (
            <button key={n} type="button" onClick={() => cargar(n)} aria-pressed={dias === n} className={`h-10 rounded-full border-2 px-4 text-sm font-bold ${dias === n ? "border-[#021e59] bg-[#021e59] text-white" : "border-slate-200 bg-background text-[#021e59]"}`}>
              {n} días
            </button>
          ))}
          <button type="button" onClick={() => cargar(dias)} aria-label="Actualizar" className="flex h-10 w-10 items-center justify-center rounded-full border-2 border-slate-200 bg-background">
            <RefreshCw className={`h-4 w-4 ${cargando ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {error && <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}

      {unidades.length === 0 ? (
        <div className="rounded-2xl border bg-background p-8 text-center">
          <p className="font-semibold text-[#021e59]">Aún no hay visitas en este rango.</p>
          <p className="text-sm text-muted-foreground">Se cuentan solo en lymbika.com, desde que se activó el conteo.</p>
        </div>
      ) : (
        unidades.map((u) => {
          const max = Math.max(1, ...rango.map((d) => u.porDia.get(d)?.vistas ?? 0));
          const tasa = u.vistas ? Math.round((u.contactos / u.vistas) * 1000) / 10 : null;
          return (
            <section key={u.unidad} className="space-y-4 rounded-2xl border bg-background p-4 sm:p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-extrabold text-[#021e59]">{nombres[u.unidad] ?? titulo(u.unidad)}</h2>
                <a href={`/${u.unidad}`} target="_blank" rel="noopener noreferrer" className="text-sm text-primary underline-offset-4 hover:underline">Ver página</a>
              </div>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  ["Visitas", numero(u.vistas)],
                  ["Tocaron algo", numero(u.toques)],
                  ["Contactaron", numero(u.contactos)],
                  ["De cada 100 visitas contactan", tasa === null ? "—" : `${tasa}`],
                ].map(([t, v]) => (
                  <div key={t} className="rounded-xl bg-slate-50 p-3">
                    <p className="text-2xl font-extrabold tabular-nums text-[#021e59]">{v}</p>
                    <p className="text-xs font-semibold text-muted-foreground">{t}</p>
                  </div>
                ))}
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Visitas por día</p>
                <div className="flex h-28 items-end gap-[3px]" role="img" aria-label={`Visitas por día de ${nombres[u.unidad] ?? u.unidad}`}>
                  {rango.map((d) => {
                    const v = u.porDia.get(d)?.vistas ?? 0;
                    return (
                      <div key={d} className="group relative flex h-full min-w-0 flex-1 items-end">
                        <div className="w-full rounded-t-[3px] bg-[#1553c0] transition-colors group-hover:bg-[#fd5704]" style={{ height: `${Math.max(v ? 4 : 1, (v / max) * 100)}%`, opacity: v ? 1 : 0.25 }} />
                        <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 hidden -translate-x-1/2 whitespace-nowrap rounded-md bg-[#021e59] px-2 py-1 text-xs text-white group-hover:block">
                          {diaCorto(d)}: {numero(v)}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className="mt-1 flex justify-between text-[11px] text-muted-foreground">
                  <span>{diaCorto(rango[0])}</span>
                  <span>{diaCorto(rango[rango.length - 1])}</span>
                </div>
              </div>

              {u.eventos.length > 0 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Qué tocan</p>
                  <ul className="space-y-1.5">
                    {u.eventos.slice(0, 12).map((e) => (
                      <li key={e.evento} className="flex items-center gap-3 text-sm">
                        <div className="relative h-7 min-w-0 flex-1 overflow-hidden rounded-lg bg-slate-50">
                          <div className={`absolute inset-y-0 left-0 rounded-lg ${esContacto(e.evento) ? "bg-[#a3d93b]/50" : "bg-[#1553c0]/15"}`} style={{ width: `${(e.total / u.eventos[0].total) * 100}%` }} />
                          <span className="relative block truncate px-2.5 leading-7 text-[#021e59]">{etiqueta(e.evento)}</span>
                        </div>
                        <span className="w-12 text-right font-bold tabular-nums text-[#021e59]">{numero(e.total)}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-2 text-xs text-muted-foreground">En verde, los que ya contactaron (WhatsApp, correo, llamada o asistente).</p>
                </div>
              )}

              {u.paginas.length > 1 && (
                <div>
                  <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">Por subsitio</p>
                  <ul className="divide-y rounded-xl border text-sm">
                    {u.paginas.map((p) => (
                      <li key={p.pagina} className="flex justify-between gap-3 px-3 py-2">
                        <span className="truncate text-[#021e59]">/{p.pagina}</span>
                        <span className="shrink-0 tabular-nums text-muted-foreground">{numero(p.vistas)} {p.vistas === 1 ? "visita" : "visitas"} · {numero(p.toques)} {p.toques === 1 ? "toque" : "toques"}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}
