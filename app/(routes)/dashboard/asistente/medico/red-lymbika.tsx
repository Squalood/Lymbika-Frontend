"use client";

import { useEffect, useMemo, useState } from "react";
import { ExternalLink, FlaskConical, Hospital, Loader2, Pill, Search, Send, Stethoscope } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { sinAcentos } from "@/lib/utils";
import { IconoCapsula, IconoEstetoscopio, IconoLampara, IconoMatraz } from "./iconos-red";
import { ESTUDIOS_DELICIAS } from "@/lib/unidades/estudios-imagen";
import type { DoctorUnidad } from "@/lib/strapi/catalogo-cirugias";
import { buscarProductos } from "../consulta/acciones";
import type { ProductoReceta } from "../consulta/tipos";
import type { HospitalRed } from "./datos-medico";
import type { PedidoConsulta } from "./nueva-consulta";

/**
 * Tu red Lymbika en una ventana (22-dic-2026, Dr. Parra: «que farmacia, especialistas, hospitales
 * salgan en una ventana directa, que no se salga tanto»; «entro a lab o farmacia y es lo mismo»).
 * Antes cada tarjeta abría una consulta nueva. Ahora se consulta aquí mismo con datos reales:
 * medicamentos con precio y existencia, estudios de imagen con la tabla del proveedor, los
 * especialistas y los hospitales de la red; y desde cada uno, recetar o pedirlo al equipo.
 */

export type Seccion = "farmacia" | "estudios" | "especialistas" | "hospitales";
const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 });
const oracion = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();

// Etiqueta corta en la fila (sin textos truncados) y la de la pestaña de la ventana.
const SECCIONES: { id: Seccion; t: string; pestana: string; icono: typeof Pill; grafico: (p: { tam?: number; className?: string }) => React.ReactElement }[] = [
  { id: "farmacia", t: "Farmacia", pestana: "Farmacia", icono: Pill, grafico: IconoCapsula },
  { id: "estudios", t: "Estudios", pestana: "Estudios", icono: FlaskConical, grafico: IconoMatraz },
  { id: "especialistas", t: "Especialistas", pestana: "Especialistas", icono: Stethoscope, grafico: IconoEstetoscopio },
  { id: "hospitales", t: "Cirugías", pestana: "Cirugías", icono: Hospital, grafico: IconoLampara },
];

export default function RedLymbika({
  especialistas,
  hospitales,
  farmacia,
  porCita,
  onIr,
  abrir = null,
  titulo = "Tu red Lymbika",
}: {
  especialistas: DoctorUnidad[];
  hospitales: HospitalRed[];
  farmacia: { id: string; nombre: string } | null;
  porCita: boolean;
  onIr: (p: PedidoConsulta) => void;
  /** Abre una sección desde fuera (p. ej. «Farmacia» en las acciones del Inicio); `vez` permite reabrirla. */
  abrir?: { seccion: Seccion; vez: number } | null;
  titulo?: string;
}) {
  const [abierta, setAbierta] = useState<Seccion | null>(null);
  useEffect(() => {
    if (abrir) setAbierta(abrir.seccion);
  }, [abrir]);
  const totalEstudios = ESTUDIOS_DELICIAS.reduce((n, g) => n + g.estudios.length, 0);
  const resumen: Record<Seccion, string> = {
    farmacia: farmacia ? `Precio y existencia en ${farmacia.nombre}` : "Precio y existencia del catálogo",
    estudios: `${totalEstudios} estudios de imagen con precio`,
    especialistas: especialistas.length ? `${especialistas.length} especialistas de la red` : "Referencia con el equipo",
    hospitales: hospitales.length ? `${hospitales.length} hospitales` : "Cotización y programación",
  };
  // Una frase de dos o tres palabras, solo en escritorio ancho; el detalle va en el título.
  const resumenCorto: Record<Seccion, string> = {
    farmacia: "Precio y existencia",
    estudios: "Imagen con precio",
    especialistas: especialistas.length ? `${especialistas.length} en la red` : "Referencias",
    hospitales: "Hospitales y paquetes",
  };
  const orden = porCita ? ["hospitales", "especialistas", "estudios", "farmacia"] : ["farmacia", "estudios", "especialistas", "hospitales"];
  const lista = orden.map((id) => SECCIONES.find((s) => s.id === id)!);

  return (
    <section aria-labelledby="red">
      <h2 id="red" className="mb-3 px-1 text-[13px] font-semibold text-slate-500">{titulo}</h2>
      {/* Una sola línea con divisores discretos; en celular, cuatro columnas compactas. */}
      <ul className="grid grid-cols-4 rounded-[1.75rem] bg-white/70 py-2 shadow-[0_1px_0_rgba(16,36,67,0.04),0_18px_40px_-28px_rgba(36,89,232,0.35)] ring-1 ring-slate-200/60 backdrop-blur sm:py-3">
        {lista.map((s, i) => (
          <li key={s.id} className={i ? "border-l border-slate-200/70" : ""}>
            <button
              type="button"
              onClick={() => setAbierta(s.id)}
              title={resumen[s.id]}
              className="group flex w-full flex-col items-center gap-1.5 rounded-2xl px-1 py-2 text-center outline-none transition focus-visible:ring-4 focus-visible:ring-[#2459E8]/15 sm:flex-row sm:justify-center sm:gap-4 sm:px-4 sm:py-3 sm:text-left"
            >
              <span className="relative grid place-items-center">
                <span aria-hidden className="absolute inset-2 rounded-full bg-[#00B7AD]/0 blur-xl transition duration-500 group-hover:bg-[#00B7AD]/25" />
                <s.grafico tam={56} className="relative h-12 w-12 transition duration-500 ease-out group-hover:-translate-y-1 group-hover:rotate-[-4deg] group-hover:scale-105 sm:h-16 sm:w-16" />
              </span>
              <span className="min-w-0">
                <b className="block text-[13px] font-semibold leading-tight text-[#102443] sm:text-[15px]">{s.t}</b>
                <span className="mt-0.5 hidden text-xs leading-snug text-slate-500 lg:block">{resumenCorto[s.id]}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Sheet open={abierta !== null} onOpenChange={(v) => !v && setAbierta(null)}>
        <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-hidden p-0 sm:max-w-lg">
          <SheetHeader className="border-b border-slate-100 px-5 pb-3 pt-5 text-left">
            <SheetTitle className="text-[#102443]">Tu red Lymbika</SheetTitle>
            <SheetDescription>Consulta aquí mismo; recetar o pedirlo al equipo abre la consulta del paciente.</SheetDescription>
            <div className="-mx-1 flex gap-1 overflow-x-auto pt-2" role="tablist">
              {lista.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  role="tab"
                  aria-selected={abierta === s.id}
                  onClick={() => setAbierta(s.id)}
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold transition ${abierta === s.id ? "bg-[#102443] text-white" : "text-slate-600 hover:bg-slate-100"}`}
                >
                  <s.icono className="h-4 w-4" /> {s.pestana}
                </button>
              ))}
            </div>
          </SheetHeader>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {abierta === "farmacia" && <PanelFarmacia farmacia={farmacia} onIr={onIr} />}
            {abierta === "estudios" && <PanelEstudios onIr={onIr} />}
            {abierta === "especialistas" && <PanelEspecialistas lista={especialistas} onIr={onIr} />}
            {abierta === "hospitales" && <PanelHospitales lista={hospitales} onIr={onIr} />}
          </div>
        </SheetContent>
      </Sheet>
    </section>
  );
}

function Buscador({ valor, onCambio, placeholder }: { valor: string; onCambio: (v: string) => void; placeholder: string }) {
  return (
    <label className="relative block">
      <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
      <input
        value={valor}
        onChange={(e) => onCambio(e.target.value)}
        placeholder={placeholder}
        autoFocus
        className="h-10 w-full rounded-full border border-slate-200 bg-slate-50 pl-10 pr-4 text-[15px] text-[#102443] outline-none transition focus:border-[#2459E8]/50 focus:bg-white focus:ring-4 focus:ring-[#2459E8]/10"
      />
    </label>
  );
}

function Accion({ children, onClick, primaria = false }: { children: React.ReactNode; onClick: () => void; primaria?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold transition ${primaria ? "bg-[#2459E8] text-white hover:brightness-110" : "border border-slate-200 text-[#102443] hover:border-[#2459E8]/40"}`}
    >
      {children}
    </button>
  );
}

function PanelFarmacia({ farmacia, onIr }: { farmacia: { id: string; nombre: string } | null; onIr: (p: PedidoConsulta) => void }) {
  const [q, setQ] = useState("");
  const [estado, setEstado] = useState<{ cargando: boolean; filas: ProductoReceta[]; error: string | null }>({ cargando: false, filas: [], error: null });
  useEffect(() => {
    const t = q.trim();
    if (t.length < 3) {
      setEstado({ cargando: false, filas: [], error: null });
      return;
    }
    setEstado((e) => ({ ...e, cargando: true }));
    const h = setTimeout(async () => {
      const r = await buscarProductos(t, farmacia?.id ?? null);
      setEstado(r.ok ? { cargando: false, filas: r.data, error: null } : { cargando: false, filas: [], error: r.error });
    }, 300);
    return () => clearTimeout(h);
  }, [q, farmacia?.id]);

  return (
    <div className="space-y-3">
      <Buscador valor={q} onCambio={setQ} placeholder="Medicamento, sal o padecimiento…" />
      <p className="px-1 text-xs text-slate-500">{farmacia ? `Existencias de ${farmacia.nombre}, tu farmacia de siempre.` : "Existencias del almacén central."}</p>
      {estado.cargando && <p className="flex items-center gap-2 px-1 text-sm text-slate-500"><Loader2 className="h-4 w-4 animate-spin" /> Buscando…</p>}
      {estado.error && <p className="px-1 text-sm text-red-600">{estado.error}</p>}
      {!estado.cargando && q.trim().length >= 3 && !estado.error && !estado.filas.length && <p className="px-1 text-sm text-slate-500">No está en el catálogo. Puedes recetarlo con texto libre.</p>}
      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
        {estado.filas.map((p) => (
          <li key={p.documentId} className="flex items-start gap-3 px-3.5 py-3">
            <span className="min-w-0 flex-1">
              <b className="block text-sm text-[#102443]">{p.nombre}</b>
              <span className="block truncate text-xs text-slate-500">{[p.sal, p.presentacion].filter(Boolean).join(" · ") || "—"}</span>
              <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${p.existencia > 0 ? "bg-[#00B7AD]/12 text-[#007f78]" : "bg-slate-100 text-slate-500"}`}>
                {p.existencia > 0 ? `Hay ${p.existencia}` : "Sin existencia"}
                {p.conReceta ? " · con receta" : ""}
              </span>
            </span>
            <span className="shrink-0 text-right text-sm font-bold tabular-nums text-[#102443]">{p.precio != null ? pesos(p.precio) : "—"}</span>
          </li>
        ))}
      </ul>
      {q.trim().length < 3 && <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">Escribe al menos 3 letras: «amoxi», «losartán», «tos».</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        <Accion primaria onClick={() => onIr({ paso: "receta" })}>
          <Pill className="h-4 w-4" /> Recetar a un paciente
        </Accion>
        <Accion onClick={() => onIr({ coordinar: true })}>
          <Send className="h-4 w-4" /> Que Lymbika lo entregue
        </Accion>
      </div>
    </div>
  );
}

function PanelEstudios({ onIr }: { onIr: (p: PedidoConsulta) => void }) {
  const [q, setQ] = useState("");
  const grupos = useMemo(() => {
    const t = sinAcentos(q.trim());
    return ESTUDIOS_DELICIAS.map((g) => ({ ...g, estudios: t ? g.estudios.filter((e) => sinAcentos(e.nombre).includes(t)) : g.estudios.slice(0, 4) })).filter((g) => g.estudios.length);
  }, [q]);
  return (
    <div className="space-y-3">
      <Buscador valor={q} onCambio={setQ} placeholder="Ultrasonido, tomografía, rayos X…" />
      <p className="px-1 text-xs text-slate-500">Imagen: precios de la tabla del proveedor en Delicias. Laboratorio y otras ciudades: el equipo cotiza y agenda.</p>
      {grupos.map((g) => (
        <div key={g.clave}>
          <p className="mb-1 px-1 text-xs font-bold uppercase tracking-[0.1em] text-slate-500">{g.titulo}</p>
          <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200">
            {g.estudios.map((e) => (
              <li key={e.nombre} className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-sm">
                <span className="min-w-0 text-[#102443]">{oracion(e.nombre)}</span>
                <span className="shrink-0 font-bold tabular-nums text-[#102443]">{pesos(e.precio)}</span>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {!grupos.length && <p className="px-1 text-sm text-slate-500">No está en la tabla. Pídelo al equipo y te dicen dónde y cuánto.</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        <Accion primaria onClick={() => onIr({ paso: "documentos" })}>
          <FlaskConical className="h-4 w-4" /> Solicitud con tu membrete
        </Accion>
        <Accion onClick={() => onIr({ coordinar: true })}>
          <Send className="h-4 w-4" /> Que Lymbika lo agende
        </Accion>
      </div>
    </div>
  );
}

function PanelEspecialistas({ lista, onIr }: { lista: DoctorUnidad[]; onIr: (p: PedidoConsulta) => void }) {
  const [q, setQ] = useState("");
  const filtrados = useMemo(() => {
    const t = sinAcentos(q.trim());
    return t ? lista.filter((d) => sinAcentos(`${d.nombre} ${d.especialidad ?? ""}`).includes(t)) : lista;
  }, [q, lista]);
  if (!lista.length)
    return (
      <div className="space-y-3">
        <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">No pude cargar la lista de especialistas ahora. El equipo puede referir a tu paciente.</p>
        <Accion primaria onClick={() => onIr({ coordinar: true })}><Send className="h-4 w-4" /> Referir con Lymbika</Accion>
      </div>
    );
  return (
    <div className="space-y-3">
      <Buscador valor={q} onCambio={setQ} placeholder="Especialidad o nombre…" />
      <ul className="space-y-2">
        {filtrados.map((d) => (
          <li key={d.slug} className="flex items-center gap-3 rounded-2xl border border-slate-200 p-2.5">
            {d.foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={d.foto} alt="" className="h-14 w-14 shrink-0 rounded-xl object-cover object-top" style={d.encuadre ? { objectPosition: d.encuadre } : undefined} />
            ) : (
              <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#2459E8]/10 text-[#2459E8]"><Stethoscope className="h-5 w-5" /></span>
            )}
            <span className="min-w-0 flex-1">
              <b className="block truncate text-sm text-[#102443]">{d.nombre}</b>
              <span className="block truncate text-xs text-slate-500">{[d.especialidad, d.ubicacion].filter(Boolean).join(" · ")}</span>
              {d.precio != null && <span className="block text-xs font-semibold text-[#102443]">Consulta {pesos(d.precio)}</span>}
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <button type="button" onClick={() => onIr({ coordinar: true })} className="rounded-full bg-[#102443] px-3 py-1.5 text-xs font-bold text-white hover:brightness-110">
                Referir
              </button>
              <a href={`/doctor/${d.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#2459E8]">
                Perfil <ExternalLink className="h-3 w-3" />
              </a>
            </span>
          </li>
        ))}
      </ul>
      {!filtrados.length && <p className="px-1 text-sm text-slate-500">Nadie con esa especialidad en la lista. El equipo busca en la red: «Referir con Lymbika».</p>}
    </div>
  );
}

function PanelHospitales({ lista, onIr }: { lista: HospitalRed[]; onIr: (p: PedidoConsulta) => void }) {
  const [q, setQ] = useState("");
  const filtrados = useMemo(() => {
    const t = sinAcentos(q.trim());
    return t ? lista.filter((h) => sinAcentos(h.nombre).includes(t)) : lista;
  }, [q, lista]);
  return (
    <div className="space-y-3">
      {lista.length > 6 && <Buscador valor={q} onCambio={setQ} placeholder="Hospital…" />}
      <ul className="grid gap-2 sm:grid-cols-2">
        {filtrados.map((h) => (
          <li key={h.nombre} className="overflow-hidden rounded-2xl border border-slate-200">
            {h.foto ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={h.foto} alt="" className="aspect-[3/2] w-full object-cover" />
            ) : (
              <span className="flex aspect-[3/2] w-full items-center justify-center bg-gradient-to-br from-[#102443] to-[#2459E8] text-white/80"><Hospital className="h-7 w-7" /></span>
            )}
            <span className="block p-3">
              <b className="block text-sm leading-tight text-[#102443]">{h.nombre}</b>
              {h.nivel && <span className="text-xs text-slate-500">Nivel {h.nivel.toLowerCase()}</span>}
            </span>
          </li>
        ))}
      </ul>
      {!lista.length && <p className="rounded-2xl bg-slate-50 px-4 py-3 text-sm text-slate-600">No pude cargar los hospitales ahora.</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        <Accion primaria onClick={() => onIr({ coordinar: true })}>
          <Send className="h-4 w-4" /> Cotizar o programar con Lymbika
        </Accion>
      </div>
    </div>
  );
}
