import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import type { CifrasMes, ResumenPractica } from "../tipos";

/**
 * Cómo va la práctica del doctor (GET /consultas/doctor/resumen): este mes contra el anterior
 * y consultas por semana (8). Solo cifras reales; sin datos, un estado inicial útil. Tono de
 * aliado: sube en turquesa, baja en gris (nada en rojo).
 */

const MES = new Intl.DateTimeFormat("es-MX", { month: "long", timeZone: "UTC" });
const SEMANA = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });

const CIFRAS: { k: keyof CifrasMes; t: string; sufijo?: string }[] = [
  { k: "pacientes", t: "Pacientes" },
  { k: "aFarmacia", t: "Recetas a farmacia" },
  { k: "citasPagina", t: "Citas por tu página" },
  { k: "horas", t: "Horas de práctica", sufijo: " h" },
];

function Cambio({ hoy, antes }: { hoy: number; antes: number }) {
  if (!antes) return hoy ? <span className="text-xs font-semibold text-[#007f78]">primer mes con consultas</span> : null;
  const pct = Math.round(((hoy - antes) / antes) * 100);
  if (pct === 0) return <span className="text-xs text-slate-500">igual que el mes pasado</span>;
  const sube = pct > 0;
  const Icono = sube ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`inline-flex items-center gap-0.5 text-xs font-semibold ${sube ? "text-[#007f78]" : "text-slate-500"}`}>
      <Icono className="h-3.5 w-3.5" aria-hidden /> {Math.abs(pct)} % {sube ? "más" : "menos"} que el mes pasado
    </span>
  );
}

export default function ResumenPracticaVista({ resumen }: { resumen: ResumenPractica | null }) {
  if (!resumen || resumen.total === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-5 text-sm text-slate-600">
        Aquí verás tus consultas, pacientes y recetas mes a mes en cuanto hagas tu primera consulta.
      </div>
    );
  }
  const a = resumen.actual;
  const max = Math.max(1, ...resumen.semanas.map((s) => s.consultas));
  return (
    <div className="grid gap-5 rounded-2xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:p-5">
      <div>
        <p className="text-sm text-slate-500 first-letter:uppercase">{MES.format(new Date(`${resumen.mes}-15T12:00:00Z`))} · consultas</p>
        <p className="text-4xl font-extrabold tabular-nums tracking-tight text-[#102443]">{a.consultas}</p>
        <Cambio hoy={a.consultas} antes={resumen.anterior.consultas} />
        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
          {CIFRAS.map((c) => (
            <div key={c.k}>
              <dt className="text-xs text-slate-500">{c.t}</dt>
              <dd className="text-lg font-bold tabular-nums text-[#102443]">
                {a[c.k]}
                {c.sufijo ?? ""}
                {c.k === "pacientes" && a.nuevos ? <span className="ml-1 text-xs font-semibold text-[#007f78]">{a.nuevos} nuevos</span> : null}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div>
        <p className="text-sm text-slate-500">Consultas por semana</p>
        <ol className="mt-2 flex h-32 items-end gap-1.5" aria-label="Consultas por semana, últimas 8">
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
