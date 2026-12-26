import type { Metadata } from "next";
import { datosDelMedico, redLymbika } from "../medico/datos-medico";
import RedPagina from "../medico/red-pagina";

export const metadata: Metadata = { title: "Tu red | Lymbika", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

/** Tu red Lymbika (26-dic-2026: sale de Inicio a su propia sección): especialistas, hospitales, estudios y farmacia. */
export default async function RedPage() {
  const [m, red] = await Promise.all([datosDelMedico(), redLymbika()]);
  const farmacia = m.datos?.farmacias.find((f) => f.documentId === m.datos?.farmaciaPorOmision) ?? null;
  return (
    <div className="mx-auto max-w-5xl space-y-6 sm:pt-4">
      <header className="px-1">
        <h1 className="text-[1.6rem] font-semibold tracking-tight text-[#102443] sm:text-[1.9rem]">Tu red Lymbika</h1>
        <p className="text-sm text-slate-500">Especialistas, hospitales, estudios y farmacia para tus pacientes.</p>
      </header>
      <RedPagina red={red} farmacia={farmacia ? { id: farmacia.documentId, nombre: farmacia.nombre } : null} porCita={m.porCita} />
    </div>
  );
}
