/**
 * Pantalla de carga del entorno del médico (28-dic-2026, Dr. Parra: «lenta»). Next la muestra al
 * instante al tocar un espacio (la barra y el encabezado ya están), mientras el servidor trae lo
 * demás: siempre hay respuesta visible, aunque Render tarde en despertar.
 */
export default function Cargando({ texto, filas = 4 }: { texto: string; filas?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-live="polite">
      <p className="flex items-center gap-2 px-1 text-sm font-medium text-slate-500">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#2459E8]" aria-hidden /> {texto}
      </p>
      <div className="h-28 animate-pulse rounded-[1.4rem] bg-white ring-1 ring-slate-200/70" />
      {Array.from({ length: filas }, (_, i) => (
        <div key={i} className="h-16 animate-pulse rounded-2xl bg-slate-200/60" />
      ))}
    </div>
  );
}
