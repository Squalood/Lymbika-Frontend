import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { SITE_URL } from "@/lib/seo";
import { casosDelMedico, resumenPractica } from "../consulta/acciones";
import type { CifrasMes, Embudo, ResumenPractica } from "../consulta/tipos";
import { datosDelMedico } from "../medico/datos-medico";
import { miPerfil } from "../paquetes/acciones";
import { perfilMedico, type PerfilMedico } from "../medico/perfil-medico";
import { loQueHizoLymbika } from "../medico/lymbika-por-ti";
import CompartirPerfil from "../medico/compartir-perfil";

export const metadata: Metadata = { title: "Mi práctica | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/**
 * Mi práctica (rediseño del 27-dic-2026): el centro de administración de su clínica digital.
 * A. Su presencia profesional · B. Cómo va (solo cifras reales: consultas, pacientes nuevos y
 * recurrentes, valoraciones y cirugías de sus casos, mes contra mes y tendencia por semana) ·
 * C. Lo que Lymbika hizo por él (encargos que el equipo terminó) · D. Administrar.
 * Sin datos nuevos de Strapi: todo sale de los contratos que ya existen.
 */

const MES = new Intl.DateTimeFormat("es-MX", { month: "long", timeZone: "UTC" });
const SEMANA = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
const titulo = "mb-3 px-1 text-[13px] font-semibold text-slate-500";
const tarjeta = "overflow-hidden rounded-[1.4rem] bg-white ring-1 ring-slate-200/70";

export default async function MiPracticaPage() {
  const [m, resumen, casos, perfilR] = await Promise.all([datosDelMedico(), resumenPractica(), casosDelMedico(), miPerfil()]);
  const perfil = perfilMedico(perfilR.ok ? perfilR.data.perfil : null, m.especialidad);
  const r = resumen.ok ? resumen.data : null;
  const embudo = m.practica?.porCita?.embudo ?? null;
  const logros = casos.ok ? loQueHizoLymbika(casos.data) : [];
  const ruta = m.slug ? `/doctor/${m.slug}` : null;
  const iniciales = m.nombre.replace(/^Dra?\.\s*/i, "").split(/\s+/).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  const mb = m.datos?.membrete ?? {};

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {!perfilR.ok && (
        <p role="alert" className="rounded-2xl bg-amber-50 px-4 py-3 text-[14px] text-amber-900 ring-1 ring-amber-200">
          No pude leer tu perfil. <Link href="/dashboard/asistente/mi-practica" className="font-semibold underline">Reintentar</Link>
        </p>
      )}
      {perfil === "general" && (
        <Link href="/dashboard/asistente/mi-cuenta" className="flex min-h-14 items-center gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200/70 transition hover:ring-[#2459E8]/40">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-[#102443]">Mi cuenta y mis lugares</span>
            <span className="block text-[12px] text-slate-500">Consultas, procedimientos y ganancia. Solo la ves tú.</span>
          </span>
          <ChevronRight className="h-4 w-4 text-slate-300" />
        </Link>
      )}
      {/* Cirujano: su administración primero (28-dic-2026, Dr. Parra). */}
      {perfil === "cirujano" && (
        <section aria-labelledby="administracion">
          <h2 id="administracion" className={titulo}>Administración de tus cirugías</h2>
          <div className="grid grid-cols-2 gap-2">
            {[
              { t: "Armar paquete", d: "Cirugía, hospitales y honorarios", href: "/dashboard/asistente/paquetes" },
              { t: "Preparar cirugía", d: "De un paciente", href: "/dashboard/asistente/paquetes/preparar" },
              { t: "Mis cirugías", d: "Qué falta en cada una", href: "/dashboard/asistente/cirugias" },
              { t: "Servicios y tarifas", d: "Consulta, horario y precios", href: "/dashboard/asistente/mi-practica/servicios" },
            ].map((a) => (
              <Link key={a.href} href={a.href} className="flex min-h-[4.5rem] flex-col justify-center rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200/70 transition hover:ring-[#2459E8]/40">
                <span className="text-[15px] font-semibold text-[#102443]">{a.t}</span>
                <span className="text-[12px] text-slate-500">{a.d}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* A. Mi presencia profesional */}
      <section aria-labelledby="presencia" className={`${tarjeta} p-5 sm:p-6`}>
        <h1 id="presencia" className="sr-only">Mi práctica</h1>
        <div className="flex items-center gap-4">
          {m.foto ? (
            // eslint-disable-next-line @next/next/no-img-element -- foto del perfil público
            <img src={m.foto} alt="" className="h-20 w-20 shrink-0 rounded-full object-cover ring-4 ring-[#F7F9FC]" />
          ) : (
            <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#102443] to-[#2459E8] text-2xl font-semibold text-white">{iniciales}</span>
          )}
          <div className="min-w-0">
            <p className="truncate text-[1.45rem] font-semibold tracking-tight text-[#102443] sm:text-[1.7rem]">{m.nombre}</p>
            <p className="truncate text-sm text-slate-500">{m.especialidad ?? "Médico de la red Lymbika"}</p>
            {ruta && <p className="truncate text-xs text-[#2459E8]">lymbika.com{ruta}</p>}
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {ruta ? (
            <>
              <Link href={ruta} className="inline-flex h-10 items-center rounded-full bg-[#102443] px-4 text-[14px] font-semibold text-white hover:brightness-110">
                Ver mi perfil público
              </Link>
              <CompartirPerfil url={`${SITE_URL}${ruta}`} nombre={m.nombre} />
            </>
          ) : (
            <p className="text-sm text-slate-500">Tu perfil público aparece cuando Lymbika publique tu ficha.</p>
          )}
          <Link href="/dashboard/asistente/mi-practica/servicios" className="inline-flex h-10 items-center rounded-full bg-white px-4 text-[14px] font-semibold text-[#102443] ring-1 ring-slate-200 hover:ring-[#2459E8]/40">
            Servicios, horarios y tarifas
          </Link>
        </div>
      </section>

      {/* B. Cómo va mi práctica */}
      <section aria-labelledby="como-va">
        <h2 id="como-va" className={titulo}>Cómo va mi práctica</h2>
        <ComoVa resumen={r} embudo={embudo} perfil={perfil} />
      </section>

      {/* C. Lo que Lymbika hizo por mí */}
      <section aria-labelledby="por-mi">
        <h2 id="por-mi" className={titulo}>Lo que Lymbika hizo por mí</h2>
        <div className={`${tarjeta} px-5 py-4`}>
          {logros.length || r?.actual.citasPagina ? (
            <>
              <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {r?.actual.citasPagina ? <Logro n={r.actual.citasPagina} texto={r.actual.citasPagina === 1 ? "paciente apartó cita en tu perfil este mes" : "pacientes apartaron cita en tu perfil este mes"} /> : null}
                {logros.map((l) => (
                  <Logro key={l.clave} n={l.n} texto={l.n === 1 ? l.uno : l.varios} />
                ))}
              </ul>
              {logros.length > 0 && <p className="mt-3 text-xs text-slate-400">Encargos que el equipo terminó en tus casos de los últimos 4 meses.</p>}
            </>
          ) : (
            <p className="text-sm text-slate-500">{casos.ok ? "Cuando el equipo termine algo por ti, aparece aquí." : `No pude leer tus casos ahora (${casos.error}).`}</p>
          )}
        </div>
      </section>

      {/* D. Administrar mi práctica */}
      <section aria-labelledby="administrar">
        <h2 id="administrar" className={titulo}>Administrar mi práctica</h2>
        <div className={`${tarjeta} divide-y divide-slate-100`}>
          <Opcion href="/dashboard/asistente/mi-practica/servicios" t="Servicios y tarifas" d="Sobre ti, días, horario, servicios y precios" />
          {perfil === "cirujano" && <Opcion href="/dashboard/asistente/paquetes" t="Mis paquetes quirúrgicos" d="Procedimientos, hospitales, lo que siempre pides y equipo quirúrgico" />}
          <Opcion href="/dashboard/asistente/mis-datos" t="Datos profesionales y documentos" d={[mb.cedula ? `Céd. ${mb.cedula}` : null, "membrete de recetas y cuenta"].filter(Boolean).join(" · ")} />
          <Opcion href="/for-doctors" t="Membresía médica" d="Planes de Lymbika para médicos" />
        </div>
      </section>
    </div>
  );
}

function Logro({ n, texto }: { n: number; texto: string }) {
  return (
    <li className="flex items-baseline gap-3">
      <span className="w-10 shrink-0 text-right text-2xl font-semibold tabular-nums text-[#102443]">{n}</span>
      <span className="text-[15px] text-slate-600">{texto}</span>
    </li>
  );
}

function Opcion({ href, t, d }: { href: string; t: string; d: string }) {
  return (
    <Link href={href} className="flex items-center gap-3 px-5 py-3.5 transition hover:bg-slate-50">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold text-[#102443]">{t}</span>
        <span className="block truncate text-xs text-slate-500">{d}</span>
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" />
    </Link>
  );
}

/** Mes contra mes en palabras; sin mes anterior no hay comparativo (no se inventa uno). */
function cambio(hoy: number, antes: number): string | null {
  if (!antes) return null;
  const pct = Math.round(((hoy - antes) / antes) * 100);
  return pct === 0 ? "igual que el mes pasado" : `${pct > 0 ? "+" : "−"}${Math.abs(pct)} % contra el mes pasado`;
}

function ComoVa({ resumen, embudo, perfil }: { resumen: ResumenPractica | null; embudo: Embudo | null; perfil: PerfilMedico }) {
  if (!resumen || resumen.total === 0)
    return <p className={`${tarjeta} px-5 py-4 text-sm text-slate-500`}>Tus cifras aparecen con tu primera consulta.</p>;
  const a: CifrasMes = resumen.actual;
  const b: CifrasMes = resumen.anterior;
  const recurrentes = Math.max(0, a.pacientes - a.nuevos);
  const max = Math.max(1, ...resumen.semanas.map((s) => s.consultas));
  const cifras = [
    { t: "Pacientes nuevos", v: a.nuevos, antes: b.nuevos },
    { t: "Pacientes recurrentes", v: recurrentes, antes: Math.max(0, b.pacientes - b.nuevos) },
    ...(embudo && perfil !== "general" ? [{ t: "Valoraciones en 14 días", v: embudo.valoracion, antes: null as number | null }] : []),
    ...(embudo && perfil === "cirujano" ? [{ t: "Cirugías este mes", v: embudo.operadosMes, antes: null as number | null }] : []),
  ];
  return (
    <div className={`${tarjeta} grid gap-6 p-5 sm:grid-cols-2 sm:p-6`}>
      <div>
        <p className="text-sm text-slate-500 first-letter:uppercase">Consultas en {MES.format(new Date(`${resumen.mes}-15T12:00:00Z`))}</p>
        <p className="text-5xl font-semibold tabular-nums tracking-tight text-[#102443]">{a.consultas}</p>
        <p className="text-xs font-medium text-[#007f78]">{cambio(a.consultas, b.consultas) ?? "primer mes con registro"}</p>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
          {cifras.map((c) => (
            <div key={c.t}>
              <dt className="text-xs text-slate-500">{c.t}</dt>
              <dd className="text-xl font-semibold tabular-nums text-[#102443]">
                {c.v}
                {c.antes != null && c.antes > 0 && <span className="ml-1.5 text-xs font-normal text-slate-400">antes {c.antes}</span>}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <p className="text-sm text-slate-500">Consultas por semana</p>
        <ol className="mt-3 flex h-32 items-end gap-1.5" aria-label="Consultas por semana, últimas 8">
          {resumen.semanas.map((s, i) => {
            const ultima = i === resumen.semanas.length - 1;
            return (
              <li key={s.inicio} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[11px] font-semibold tabular-nums text-slate-600">{s.consultas || ""}</span>
                <span className="w-full rounded-t-md" style={{ height: `${Math.max(3, (s.consultas / max) * 100)}%`, background: ultima ? "#00B7AD" : "#2459E8" }} />
                <span className="whitespace-nowrap text-[10px] text-slate-400">{ultima ? "esta" : SEMANA.format(new Date(`${s.inicio}T12:00:00Z`))}</span>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
