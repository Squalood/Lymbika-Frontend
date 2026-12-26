import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { vistaMedico } from "../medico/vista";
import { listarCitas } from "./acciones";
import ListaCitas from "./lista-citas";
import type { VistaCitas } from "./tipos";

export const metadata: Metadata = { title: "Citas | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

const PESTANAS: { vista: VistaCitas; texto: string; vacia: string }[] = [
  { vista: "por_confirmar", texto: "Por confirmar", vacia: "No hay citas por confirmar." },
  { vista: "proximas", texto: "Próximas", vacia: "No hay citas confirmadas próximas." },
  { vista: "anteriores", texto: "Anteriores", vacia: "Todavía no hay citas anteriores." },
];

/**
 * Citas que los pacientes apartan en el perfil del doctor (dic-2026, Adrián): el equipo las confirma
 * o cancela aquí y manda el WhatsApp ya escrito. El médico tiene las suyas en su Agenda.
 */
export default async function CitasPage({ searchParams }: { searchParams: Promise<{ vista?: string; doctor?: string; page?: string }> }) {
  if ((await vistaMedico()).activa) redirect("/dashboard/asistente/agenda");
  const q = await searchParams;
  const pestana = PESTANAS.find((p) => p.vista === q.vista) ?? PESTANAS[0];
  const page = Math.max(1, Number(q.page) || 1);
  const r = await listarCitas({ vista: pestana.vista, doctor: q.doctor, page });
  const ruta = (vista: VistaCitas, doctor = q.doctor, pagina = 1) =>
    `/dashboard/asistente/citas?${new URLSearchParams({ vista, ...(doctor ? { doctor } : {}), ...(pagina > 1 ? { page: String(pagina) } : {}) })}`;

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-[#102443]">Citas</h1>
        <p className="text-sm text-slate-600">Las que apartan los pacientes en el perfil del doctor. Las de farmacia y del asistente siguen en sus casos.</p>
      </div>

      <nav aria-label="Citas por estado" className="flex gap-1 overflow-x-auto rounded-full bg-slate-200/70 p-1">
        {PESTANAS.map((p) => (
          <Link
            key={p.vista}
            href={ruta(p.vista)}
            aria-current={p.vista === pestana.vista ? "page" : undefined}
            className={`flex-1 whitespace-nowrap rounded-full px-3 py-2 text-center text-sm font-bold ${p.vista === pestana.vista ? "bg-white text-[#102443] shadow-sm" : "text-slate-600"}`}
          >
            {p.texto}
          </Link>
        ))}
      </nav>

      {!r.ok ? (
        <div role="alert" className="rounded-2xl bg-white p-6 text-center ring-1 ring-slate-200">
          <p className="font-semibold text-[#102443]">{r.error}</p>
          <a href={ruta(pestana.vista, q.doctor, page)} className="mt-2 inline-block text-sm font-semibold text-[#1f4fd8] underline">
            Intentar de nuevo
          </a>
        </div>
      ) : (
        <>
          {(r.meta.doctores.length > 1 || q.doctor) && (
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por doctor">
              {[{ documentId: "", nombre: "Todos" }, ...r.meta.doctores].map((d) => (
                <Link
                  key={d.documentId}
                  href={ruta(pestana.vista, d.documentId)}
                  aria-current={(q.doctor ?? "") === d.documentId ? "true" : undefined}
                  className={`rounded-full border px-3 py-1.5 text-sm font-semibold ${(q.doctor ?? "") === d.documentId ? "border-[#102443] bg-[#102443] text-white" : "border-slate-300 bg-white text-[#102443]"}`}
                >
                  {d.nombre}
                </Link>
              ))}
            </div>
          )}
          {r.citas.length ? (
            <ListaCitas key={`${pestana.vista}:${q.doctor ?? ""}:${page}`} iniciales={r.citas} />
          ) : (
            <p className="rounded-2xl bg-white p-6 text-center text-slate-600 ring-1 ring-slate-200">{pestana.vacia}</p>
          )}
          {r.meta.pageCount > 1 && (
            <nav aria-label="Páginas" className="flex items-center justify-between text-sm font-semibold text-[#1f4fd8]">
              {page > 1 ? <Link href={ruta(pestana.vista, q.doctor, page - 1)}>← Anterior</Link> : <span />}
              <span className="font-normal text-slate-500">
                Página {page} de {r.meta.pageCount}
              </span>
              {page < r.meta.pageCount ? <Link href={ruta(pestana.vista, q.doctor, page + 1)}>Siguiente →</Link> : <span />}
            </nav>
          )}
        </>
      )}
    </div>
  );
}
