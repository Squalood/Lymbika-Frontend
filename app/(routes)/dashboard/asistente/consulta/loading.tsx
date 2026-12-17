/** Se ve al instante mientras el servidor trae las consultas (Render puede tardar en despertar). */
export default function CargandoConsultorio() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Cargando el consultorio">
      <div className="flex items-center gap-3 rounded-2xl bg-background p-4">
        {/* eslint-disable-next-line @next/next/no-img-element -- SVG local; el loader de next/image es para la media de S3 */}
        <img src="/logos/logo-lymbika.svg" alt="Lymbika" className="h-8 w-auto" />
        <span className="text-sm text-muted-foreground">Abriendo tu consultorio…</span>
      </div>
      <div className="grid gap-4 lg:grid-cols-[17rem_1fr]">
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-200/70" />)}
        </div>
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-12 animate-pulse rounded-2xl bg-slate-200/70" />
          <div className="h-64 animate-pulse rounded-2xl bg-slate-200/70" />
        </div>
      </div>
    </div>
  );
}
