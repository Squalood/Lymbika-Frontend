/** Mientras llega su cuenta: el mismo alto, para que nada brinque. */
export default function EsperaCaratula() {
  return (
    <div className="animate-pulse space-y-4" aria-busy="true" aria-label="Cargando tus lugares">
      <div className="h-7 w-64 rounded-lg bg-slate-200/70" />
      <div className="flex gap-2 overflow-hidden">{[0, 1, 2].map((i) => <div key={i} className="h-[7.5rem] w-[13.5rem] shrink-0 rounded-2xl bg-white ring-1 ring-slate-200/70" />)}</div>
      <div className="h-16 rounded-2xl bg-[#2459E8]/25" />
      <div className="h-40 rounded-[1.4rem] bg-white ring-1 ring-slate-200/70" />
    </div>
  );
}
