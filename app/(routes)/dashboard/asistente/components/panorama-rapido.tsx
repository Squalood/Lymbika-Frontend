"use client";

import { AlertTriangle, Store, Users, Stethoscope } from "lucide-react";

/**
 * Tarjeta de «¿Cómo vamos?» que sale al instante, antes que el asistente: las
 * cifras tal cual las calcula Strapi (`GET /operacion/panorama`, sin IA). El
 * asistente después solo dice qué aconseja. Supervisión recibe ventas sin
 * montos: aquí se respeta (si no hay `monto`, solo se cuentan ventas).
 * Farmacias de solo proveeduría (Wiebe): su mostrador es del dueño del punto,
 * así que salen como «consumo» y no entran a las ventas de Lymbika.
 */

type Suma = { ventas: number; monto?: number };
type Utilidad = { venta: number; utilidad: number; margen: number | null; sinCosto: number; administrado?: number; sinAcuerdo?: number };
type Liquidacion = { doctor: string; consultas: number; procedimientos: number; cobrado: number; cuotaLymbika: number | null; aLiquidar: number | null; falta: string | null };
type Linea = { nombre: string; cantidad: number; venta: number; utilidad: number | null };
export type PanoramaRapido = {
  fecha: string;
  ventas: {
    total: { hoy: Suma; ayer: Suma; semana: Suma };
    consumo?: { hoy: Suma; ayer: Suma; semana: Suma } | null;
    /** Solo dirección (supervisión la recibe en null). */
    utilidad?: { hoy: Utilidad; ayer: Utilidad; semana: Utilidad } | null;
    /** Liquidación por médico administrado (honorarios: solo dirección; supervisión la recibe en null). */
    liquidacion?: { farmacia: string; semana: Liquidacion[]; mes: Liquidacion[] } | null;
    farmacias: Array<{
      farmacia: string;
      soloProveeduria?: boolean;
      hoy: Suma;
      semana: Suma;
      diasSinVenta: string[];
      /** Días hábiles seguidos sin venta hasta ayer (0 si vendió hoy). */
      rachaSinVenta?: number;
      cadencia?: "diaria" | "semanal";
      diasDesdePedido?: number | null;
      pedidoAtrasado?: boolean;
      cajasSinCorte: number;
      utilidad?: { semana: Utilidad } | null;
      deQueFue?: Linea[];
    }>;
  };
  pacientes: {
    consultasHoy: number;
    consultas7: number;
    consultasPorDoctor7?: Record<string, number>;
    casosNuevos7: number;
    casosAbiertos: number;
    casosSinSiguienteAccion: number;
    cirugiasProximas7: number;
    estudios7?: { total: number; conResultado: number; porTipo: Record<string, number>; porLaboratorio: Record<string, number> };
  };
  equipo: Array<{ persona: string; plan: number | null; abiertas: number; vencidas: number; cerradasHoy: number; cerradas7: number }>;
  noCumplido: { vencidas: number; sinResponsable: number };
};

const pesos = (n: number) => `$${Math.round(n).toLocaleString("es-MX")}`;
const margen = (u: Utilidad) => (u.margen != null ? ` · ${u.margen}%` : "");
const top = (r: Record<string, number> | undefined, n = 4) =>
  Object.entries(r ?? {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, n);

export const suma = (s: Suma) => (s.monto != null ? `${pesos(s.monto)} · ${s.ventas} ${s.ventas === 1 ? "venta" : "ventas"}` : `${s.ventas} ${s.ventas === 1 ? "venta" : "ventas"}`);

function Dato({ titulo, valor, nota, alerta }: { titulo: string; valor: string; nota?: string; alerta?: boolean }) {
  return (
    <div className={`rounded-2xl px-3 py-2.5 ${alerta ? "bg-[#FFF1EC] ring-1 ring-[#FFD3C4]" : "bg-white ring-1 ring-[#E3EAF7]"}`}>
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">{titulo}</p>
      <p className={`text-lg font-extrabold leading-tight ${alerta ? "text-[#D9481C]" : "text-navy"}`}>{valor}</p>
      {nota && <p className="text-xs text-slate-500">{nota}</p>}
    </div>
  );
}

export default function TarjetaPanorama({ p }: { p: PanoramaRapido }) {
  const v = p.ventas.total;
  const atrasados = p.equipo.filter((e) => e.vencidas > 0).sort((a, b) => b.vencidas - a.vencidas);
  const sinLista = p.equipo.filter((e) => e.plan === null);
  return (
    <section aria-label="Cómo vamos" className="space-y-3 rounded-3xl bg-[#F4F8FF] p-3 ring-1 ring-[#DCE6FA] sm:p-4">
      <p className="flex items-center gap-2 text-sm font-bold text-navy">
        <Store className="h-4 w-4 text-[#2F6BFF]" aria-hidden /> Ventas
      </p>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        <Dato titulo="Hoy" valor={suma(v.hoy)} />
        <Dato titulo="Ayer" valor={suma(v.ayer)} />
        <Dato titulo="7 días" valor={suma(v.semana)} />
      </div>
      {p.ventas.utilidad && (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <Dato titulo="Utilidad hoy" valor={`${pesos(p.ventas.utilidad.hoy.utilidad)}${margen(p.ventas.utilidad.hoy)}`} />
          <Dato titulo="Utilidad 7 días" valor={`${pesos(p.ventas.utilidad.semana.utilidad)}${margen(p.ventas.utilidad.semana)}`} />
          {(p.ventas.utilidad.semana.administrado ?? 0) > 0 && (
            <Dato titulo="Cobrado por los médicos 7 d" valor={pesos(p.ventas.utilidad.semana.administrado ?? 0)} nota="Es de ellos: se les liquida" />
          )}
          {p.ventas.utilidad.semana.sinCosto > 0 && (
            <Dato titulo="Sin costo capturado" valor={pesos(p.ventas.utilidad.semana.sinCosto)} nota="Productos de 7 días que no suman a la utilidad" alerta />
          )}
        </div>
      )}
      {p.ventas.liquidacion && (p.ventas.liquidacion.semana.length > 0 || p.ventas.liquidacion.mes.length > 0) && (
        <details className="rounded-2xl bg-white px-3 py-2.5 text-sm ring-1 ring-[#E3EAF7]" open>
          <summary className="cursor-pointer font-bold text-navy">Liquidación {p.ventas.liquidacion.farmacia} · este mes</summary>
          <ul className="mt-2 space-y-1.5">
            {p.ventas.liquidacion.mes.map((l) => (
              <li key={l.doctor} className="text-slate-700">
                <b className="text-navy">{l.doctor}</b> · {l.consultas} {l.consultas === 1 ? "consulta" : "consultas"}
                {l.procedimientos > 0 && ` · ${l.procedimientos} proced.`} · cobrado {pesos(l.cobrado)}
                {l.cuotaLymbika != null ? (
                  <>
                    {" "}· Lymbika {pesos(l.cuotaLymbika)} · <b>le toca {pesos(l.aLiquidar ?? 0)}</b>
                  </>
                ) : (
                  <b className="ml-1 text-[#D9481C]">{l.falta ?? "Falta su acuerdo"}</b>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-1 text-xs text-slate-500">Cuotas según Configuración › Acuerdos con médicos.</p>
        </details>
      )}
      {p.ventas.consumo && (
        <p className="text-xs text-slate-600">
          Consumo en farmacias que surtimos (venta del dueño del punto, fuera del total): hoy {suma(p.ventas.consumo.hoy)} · 7 días {suma(p.ventas.consumo.semana)}
        </p>
      )}
      {p.ventas.farmacias.length > 0 && (
        <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white text-sm ring-1 ring-[#E3EAF7]">
          {p.ventas.farmacias.map((f) => (
            <li key={f.farmacia} className="flex flex-wrap items-center justify-between gap-x-3 px-3 py-2">
              <span className="font-semibold text-navy">
                {f.farmacia}
                {f.soloProveeduria && <span className="ml-2 rounded-full bg-[#E6F6F7] px-2 py-0.5 text-[11px] font-bold text-[#0E7C86]">consumo</span>}
              </span>
              <span className="text-slate-600">
                Hoy {suma(f.hoy)} · 7 días {suma(f.semana)}
                {f.cadencia === "semanal" ? (
                  <b className={`ml-2 ${f.pedidoAtrasado ? "text-[#D9481C]" : "text-slate-500"}`}>
                    Pedido semanal{f.diasDesdePedido != null ? ` · último hace ${f.diasDesdePedido} ${f.diasDesdePedido === 1 ? "día" : "días"}` : " · sin pedido registrado"}
                  </b>
                ) : (
                  // Solo días SEGUIDOS sin vender; si vendió hoy no hay alerta.
                  (f.rachaSinVenta ?? 0) > 0 && (
                    <b className="ml-2 text-[#D9481C]">
                      {f.rachaSinVenta === 1 ? "Ayer sin venta" : `${f.rachaSinVenta} días seguidos sin venta`}
                    </b>
                  )
                )}
                {f.cajasSinCorte > 0 && <b className="ml-2 text-[#D9481C]">{f.cajasSinCorte} sin corte</b>}
              </span>
              {f.utilidad && (
                <span className="w-full text-xs text-slate-500">
                  Utilidad 7 días {pesos(f.utilidad.semana.utilidad)}
                  {margen(f.utilidad.semana)}
                  {f.utilidad.semana.sinCosto > 0 && ` · ${pesos(f.utilidad.semana.sinCosto)} sin costo capturado`}
                </span>
              )}
              {f.deQueFue && f.deQueFue.length > 0 && (
                <details className="w-full text-xs text-slate-600">
                  <summary className="cursor-pointer font-semibold text-[#2F6BFF]">¿De qué fue?</summary>
                  <ul className="mt-1 space-y-0.5">
                    {f.deQueFue.map((l) => (
                      <li key={l.nombre}>
                        {l.nombre} · {l.cantidad} · {pesos(l.venta)}
                        {l.utilidad != null && <span className="text-slate-500"> · nos quedan {pesos(l.utilidad)}</span>}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </li>
          ))}
        </ul>
      )}

      <p className="flex items-center gap-2 pt-1 text-sm font-bold text-navy">
        <Stethoscope className="h-4 w-4 text-[#0E9AA7]" aria-hidden /> Pacientes
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Dato titulo="Consultas hoy" valor={String(p.pacientes.consultasHoy)} nota={`${p.pacientes.consultas7} en 7 días`} />
        <Dato titulo="Casos nuevos 7 d" valor={String(p.pacientes.casosNuevos7)} nota={`${p.pacientes.casosAbiertos} abiertos`} />
        <Dato titulo="Sin siguiente acción" valor={String(p.pacientes.casosSinSiguienteAccion)} alerta={p.pacientes.casosSinSiguienteAccion > 0} />
        <Dato titulo="Cirugías 7 días" valor={String(p.pacientes.cirugiasProximas7)} />
      </div>
      {(top(p.pacientes.consultasPorDoctor7).length > 0 || (p.pacientes.estudios7?.total ?? 0) > 0) && (
        <div className="space-y-1 rounded-2xl bg-white px-3 py-2.5 text-sm text-navy ring-1 ring-[#E3EAF7]">
          {top(p.pacientes.consultasPorDoctor7).length > 0 && (
            <p>
              <b>Consultas 7 días:</b> {top(p.pacientes.consultasPorDoctor7).map(([d, n]) => `${d} ${n}`).join(" · ")}
            </p>
          )}
          {p.pacientes.estudios7 && p.pacientes.estudios7.total > 0 && (
            <>
              <p>
                <b>Estudios 7 días:</b> {p.pacientes.estudios7.total} pedidos · {p.pacientes.estudios7.conResultado} con resultado
              </p>
              <p className="text-xs text-slate-600">
                Por laboratorio: {top(p.pacientes.estudios7.porLaboratorio).map(([l, n]) => `${l} ${n}`).join(" · ")} · Más pedidos: {top(p.pacientes.estudios7.porTipo, 3).map(([t, n]) => `${t} ${n}`).join(" · ")}
              </p>
            </>
          )}
        </div>
      )}

      <p className="flex items-center gap-2 pt-1 text-sm font-bold text-navy">
        <Users className="h-4 w-4 text-[#2F6BFF]" aria-hidden /> Equipo
      </p>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <Dato titulo="Tareas atrasadas" valor={String(p.noCumplido.vencidas)} alerta={p.noCumplido.vencidas > 0} />
        <Dato titulo="Sin responsable" valor={String(p.noCumplido.sinResponsable)} alerta={p.noCumplido.sinResponsable > 0} />
        <Dato titulo="Cerradas hoy" valor={String(p.equipo.reduce((s, e) => s + e.cerradasHoy, 0))} nota={`${p.equipo.reduce((s, e) => s + e.cerradas7, 0)} en 7 días`} />
      </div>
      {(atrasados.length > 0 || sinLista.length > 0) && (
        <ul className="space-y-1 text-sm text-navy">
          {atrasados.slice(0, 4).map((e) => (
            <li key={e.persona} className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6A3D]" aria-hidden />
              <span>
                <b>{e.persona}</b>: {e.vencidas} {e.vencidas === 1 ? "atrasada" : "atrasadas"} de {e.abiertas} abiertas
              </span>
            </li>
          ))}
          {sinLista.length > 0 && (
            <li className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6A3D]" aria-hidden />
              <span>Sin lista de hoy: {sinLista.map((e) => e.persona).join(", ")}</span>
            </li>
          )}
        </ul>
      )}
      <p className="text-xs text-slate-500">Cifras del POS, consultas, casos y tareas. Lo que no se registra no aparece. Mi consejo va abajo.</p>
    </section>
  );
}
