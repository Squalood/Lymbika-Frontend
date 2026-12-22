"use client";

import Link from "next/link";
import { ArrowDownRight, ArrowRight, ArrowUpRight, Calculator, CalendarHeart, ClipboardList, Compass, FileText, FlaskConical, Globe, Loader2, MessageCircle, Pill, Plus, Stethoscope, Users } from "lucide-react";
import { propuestasDelDia } from "../propuestas";
import AvatarAsistente from "./avatar-asistente";
import type { CifrasMes, ResumenConsulta, ResumenPractica } from "../tipos";

/**
 * «Tu clínica virtual» (Dr. Parra, 21-dic-2026, entrando como doctor recién registrado: el
 * logo se veía opaco en la esquina, «me gustaría ver ahí todo tipo dashboard de mi resumen,
 * cómo crezco mi práctica, cómo voy… que pueda disponer de todo lo que tiene Lymbika; esto en
 * teoría es mi hospital o clínica virtual que yo pago por tener»). Es la portada del consultorio
 * cuando no hay consulta abierta: su resumen (este mes contra el anterior y 8 semanas), y todo
 * lo que Lymbika le da, cada cosa con su acción directa.
 */

export type Destino = "nota" | "receta" | "documentos" | "farmacia" | "calculadoras";

const MES = new Intl.DateTimeFormat("es-MX", { month: "long", timeZone: "UTC" });
const nombreMes = (yyyymm: string) => MES.format(new Date(`${yyyymm}-15T12:00:00Z`));
const SEMANA = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });

function Cambio({ hoy, antes }: { hoy: number; antes: number }) {
  if (!antes && !hoy) return null;
  if (!antes) return <span className="text-xs font-bold text-[#0b6f62]">nuevo este mes</span>;
  const pct = Math.round(((hoy - antes) / antes) * 100);
  if (pct === 0) return <span className="text-xs text-slate-500">igual que el mes pasado</span>;
  const sube = pct > 0;
  const Icono = sube ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-bold ${sube ? "text-[#0b6f62]" : "text-slate-500"}`}>
      <Icono className="h-3.5 w-3.5" aria-hidden /> {Math.abs(pct)} % {sube ? "más" : "menos"} que el mes pasado
    </span>
  );
}

const CIFRAS: { k: keyof CifrasMes; t: string; sufijo?: string }[] = [
  { k: "pacientes", t: "Pacientes" },
  { k: "aFarmacia", t: "Recetas a farmacia" },
  { k: "citasPagina", t: "Citas por tu página" },
  { k: "horas", t: "Horas de práctica", sufijo: " h" },
];

export default function ClinicaVirtual({
  nombre,
  foto = null,
  resumen,
  lista = [],
  paginaPublica,
  creando,
  onNueva,
  onAbrir,
  onRecorrido,
}: {
  nombre: string | null;
  foto?: string | null;
  resumen: ResumenPractica | null;
  lista?: ResumenConsulta[];
  paginaPublica: string | null;
  creando: boolean;
  onNueva: (destino?: Destino) => void;
  onAbrir: (id: string) => void;
  onRecorrido: () => void;
}) {
  const propuestas = propuestasDelDia(resumen, lista, paginaPublica);
  const a = resumen?.actual;
  const b = resumen?.anterior;
  const max = Math.max(1, ...(resumen?.semanas ?? []).map((s) => s.consultas));
  const primera = !resumen || resumen.total === 0;

  // Todo lo que trae la clínica virtual, cada cosa con su acción.
  const servicios: { t: string; d: string; icono: typeof Pill; accion: { destino: Destino } | { href: string } | { ancla: string } }[] = [
    { t: "Consulta con IA", d: "Escribe o dicta revuelto; queda la nota ordenada", icono: ClipboardList, accion: { destino: "nota" } },
    { t: "Receta a la farmacia", d: "Con existencias y precio; te sugiere según el diagnóstico", icono: Pill, accion: { destino: "receta" } },
    { t: "Documentos", d: "Incapacidad, constancia, certificado y justificante", icono: FileText, accion: { destino: "documentos" } },
    { t: "Laboratorio e imagen", d: "Solicitud de estudios con tu membrete", icono: FlaskConical, accion: { destino: "documentos" } },
    { t: "Especialistas y cirugía", d: "Refiere a la red; el equipo coordina y cotiza", icono: Stethoscope, accion: { destino: "farmacia" } },
    { t: "Seguimiento por WhatsApp", d: "El mensaje queda listo y el equipo lo agenda", icono: MessageCircle, accion: { destino: "farmacia" } },
    { t: "Mis pacientes", d: "Cada caso, qué sigue y pedirle algo al equipo", icono: Users, accion: { href: "/dashboard/asistente/pacientes" } },
    { t: "Tu agenda", d: "Tu práctica o tus valoraciones, arriba", icono: CalendarHeart, accion: { ancla: "modo-practica" } },
    ...(paginaPublica ? [{ t: "Tu página", d: "Tu perfil público en lymbika.com", icono: Globe, accion: { href: paginaPublica } }] : []),
    { t: "Calculadoras", d: "IMC, dosis por peso, depuración de creatinina", icono: Calculator, accion: { destino: "calculadoras" as Destino } },
  ];

  return (
    <div className="min-w-0 space-y-4">
      <section id="tu-resumen" className="scroll-mt-4 overflow-hidden rounded-3xl bg-white ring-1 ring-[#DCE6FA]">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#021e59] px-5 py-4 text-white sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {/* El logo nítido y completo (antes era un isotipo deslavado en la esquina). */}
            {/* El doctor con su foto (su «avatar»), con el sello de Lymbika; sin foto, el logo nítido. */}
            <span className="relative shrink-0">
              {foto ? (
                // eslint-disable-next-line @next/next/no-img-element -- foto del perfil público
                <img src={foto} alt="" className="h-14 w-14 rounded-full object-cover ring-2 ring-white/80" />
              ) : (
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white">
                  {/* eslint-disable-next-line @next/next/no-img-element -- SVG local */}
                  <img src="/logos/isotipo-lymbika.svg" alt="Lymbika" className="h-8 w-8" />
                </span>
              )}
              {foto && (
                <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-white ring-2 ring-[#021e59]">
                  {/* eslint-disable-next-line @next/next/no-img-element -- SVG local */}
                  <img src="/logos/isotipo-lymbika.svg" alt="Lymbika" className="h-4 w-4" />
                </span>
              )}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#c8f031]">Tu clínica virtual · asistente operativo y comercial</p>
              <h1 className="truncate text-2xl font-extrabold leading-tight sm:text-3xl">{nombre ? `Hola, ${nombre.split(" ").slice(0, 2).join(" ")}` : "Tu clínica"}</h1>
            </div>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onRecorrido} className="inline-flex h-11 items-center gap-1.5 rounded-full border border-white/30 px-4 text-sm font-bold">
              <Compass className="h-4 w-4" aria-hidden /> Recorrido
            </button>
            <button type="button" id="nueva-consulta" onClick={() => onNueva()} disabled={creando} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-[#c8f031] px-5 text-sm font-extrabold text-[#021e59]">
              {creando ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />} Nueva consulta
            </button>
          </div>
        </div>

        {propuestas.length > 0 && (
          <div id="hoy-te-propongo" className="scroll-mt-4 border-b border-[#DCE6FA] bg-[#F6F9FF] px-5 py-4 sm:px-6">
            <div className="flex items-center gap-2.5">
              <AvatarAsistente tam={36} hablando />
              <p className="text-sm leading-tight text-[#021e59]">
                <b className="font-extrabold">Hoy te propongo</b>
                <span className="block text-xs text-slate-500">Tu asistente Lymbika</span>
              </p>
            </div>
            <ul className="mt-2 grid gap-2 md:grid-cols-3">
              {propuestas.map((p) => {
                const ir = () => {
                  if (p.accion.tipo === "nueva") onNueva();
                  else if (p.accion.tipo === "abrir") onAbrir(p.accion.id);
                  else if (p.accion.tipo === "ancla") document.getElementById(p.accion.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                };
                const boton = "mt-2 inline-flex h-9 items-center gap-1 rounded-full bg-[#021e59] px-3.5 text-xs font-bold text-white";
                return (
                  <li key={p.titulo} className="flex flex-col rounded-2xl bg-white p-3.5 ring-1 ring-[#DCE6FA]">
                    <span className={`self-start rounded-full px-2 py-0.5 text-[11px] font-bold ${p.clase === "comercial" ? "bg-[#c8f031] text-[#021e59]" : "bg-[#EEF3FF] text-[#2F6BFF]"}`}>{p.clase === "comercial" ? "Crecer" : "Operar"}</span>
                    <b className="mt-1.5 leading-tight text-[#021e59]">{p.titulo}</b>
                    <span className="mt-0.5 flex-1 text-sm leading-snug text-slate-600">{p.detalle}</span>
                    {p.accion.tipo === "enlace" ? (
                      <Link href={p.accion.href} className={`${boton} self-start`}>{p.boton} <ArrowRight className="h-3.5 w-3.5" /></Link>
                    ) : (
                      <button type="button" onClick={ir} disabled={creando} className={`${boton} self-start`}>{p.boton} <ArrowRight className="h-3.5 w-3.5" /></button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="grid gap-5 p-5 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
          <div>
            <p className="text-sm font-semibold text-slate-500 first-letter:uppercase">{resumen ? `${nombreMes(resumen.mes)} · consultas` : "Este mes · consultas"}</p>
            <p className="mt-1 text-5xl font-extrabold tabular-nums text-[#021e59]">{a?.consultas ?? 0}</p>
            {a && b && <Cambio hoy={a.consultas} antes={b.consultas} />}
            <dl className="mt-4 grid grid-cols-2 gap-2">
              {CIFRAS.map((c) => (
                <div key={c.k} className="rounded-2xl bg-slate-50 px-3 py-2.5">
                  <dt className="text-xs text-slate-500">{c.t}</dt>
                  <dd className="text-xl font-extrabold tabular-nums text-[#021e59]">
                    {a ? a[c.k] : 0}
                    {c.sufijo ?? ""}
                    {c.k === "pacientes" && a?.nuevos ? <span className="ml-1 text-xs font-bold text-[#0b6f62]">{a.nuevos} nuevos</span> : null}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-500">Cómo crece tu práctica · consultas por semana</p>
            {primera ? (
              <div className="mt-3 rounded-2xl border border-dashed border-[#DCE6FA] p-5 text-sm text-slate-600">
                Aquí vas a ver crecer tu práctica semana a semana. Tu primera consulta empieza con <b>Nueva consulta</b>: escribe o dicta todo revuelto y queda la nota, la receta y el seguimiento.
              </div>
            ) : (
              <ol className="mt-3 flex h-40 items-end gap-1.5" aria-label="Consultas por semana, últimas 8">
                {resumen!.semanas.map((s, i) => {
                  const ultima = i === resumen!.semanas.length - 1;
                  return (
                    <li key={s.inicio} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-xs font-bold tabular-nums text-[#021e59]">{s.consultas || ""}</span>
                      <span className={`w-full rounded-t-lg ${ultima ? "bg-[#c8f031]" : "bg-[#2F6BFF]"}`} style={{ height: `${Math.max(4, (s.consultas / max) * 100)}%` }} />
                      <span className="whitespace-nowrap text-[10px] text-slate-500">{ultima ? "esta" : SEMANA.format(new Date(`${s.inicio}T12:00:00Z`))}</span>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>
      </section>

      <section id="tus-servicios" className="scroll-mt-4">
        <h2 className="mb-2 px-1 text-lg font-extrabold text-[#021e59]">Todo lo que tienes en Lymbika</h2>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {servicios.map((s) => {
            const dentro = (
              <>
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EEF3FF] text-[#2F6BFF] transition group-hover:bg-[#c8f031] group-hover:text-[#021e59]">
                  <s.icono className="h-5 w-5" aria-hidden />
                </span>
                <span className="mt-2 block font-bold leading-tight text-[#021e59]">{s.t}</span>
                <span className="mt-0.5 block text-xs leading-snug text-slate-500">{s.d}</span>
              </>
            );
            const clase = "group block h-full w-full rounded-2xl bg-white p-3.5 text-left ring-1 ring-[#DCE6FA] transition hover:ring-[#2F6BFF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F6BFF]";
            return (
              <li key={s.t}>
                {"href" in s.accion ? (
                  <Link href={s.accion.href} className={clase}>{dentro}</Link>
                ) : "ancla" in s.accion ? (
                  <button type="button" className={clase} onClick={() => document.getElementById((s.accion as { ancla: string }).ancla)?.scrollIntoView({ behavior: "smooth", block: "start" })}>{dentro}</button>
                ) : (
                  <button type="button" className={clase} disabled={creando} onClick={() => onNueva((s.accion as { destino: Destino }).destino)}>{dentro}</button>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
