import { Skeleton } from "@/components/ui/skeleton";

const LINEA = "bg-slate-200/80";
const TARJETA = "bg-slate-200/50 ring-1 ring-slate-200";

/**
 * Forma de la pantalla mientras llegan pendientes y tareas (29-dic-2026, Adrián: «tarda mucho en
 * cargar»). `trabajo`: la cara que se va a abrir, Mi trabajo o Lymbika IA. Solo forma, sin datos.
 */
export default function CargandoMiTrabajo({ trabajo }: { trabajo: boolean }) {
  return (
    <div role="status">
      <span className="sr-only">Cargando tus pendientes…</span>
      <div className="mb-4 py-2">
        <Skeleton className="mx-auto h-[52px] w-full max-w-md rounded-full bg-slate-200/80 sm:w-72" />
      </div>
      {trabajo ? (
        <div className="space-y-4">
          <div className="space-y-2">
            <Skeleton className={`h-4 w-36 ${LINEA}`} />
            <Skeleton className={`h-8 w-44 ${LINEA}`} />
            <Skeleton className={`h-4 w-56 ${LINEA}`} />
          </div>
          <div className="flex gap-2">
            <Skeleton className={`h-10 w-36 rounded-full ${LINEA}`} />
            <Skeleton className={`h-10 w-48 rounded-full ${LINEA}`} />
          </div>
          <div className="grid gap-4 lg:grid-cols-[minmax(300px,380px)_minmax(0,1fr)]">
            <div className="flex gap-2 overflow-hidden lg:flex-col">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className={`h-28 w-[78%] shrink-0 rounded-2xl sm:w-72 lg:w-auto ${TARJETA}`} />
              ))}
            </div>
            <Skeleton className={`hidden h-80 rounded-3xl lg:block ${TARJETA}`} />
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] xl:grid-cols-[240px_minmax(0,1fr)_290px]">
          <Skeleton className={`hidden h-[70vh] rounded-3xl lg:block ${TARJETA}`} />
          <div className="mx-auto w-full max-w-2xl space-y-3 px-2 pt-2">
            <Skeleton className={`h-9 w-40 ${LINEA}`} />
            <Skeleton className={`!mt-14 h-6 w-36 rounded-full ${LINEA}`} />
            <Skeleton className={`h-9 w-72 max-w-full ${LINEA}`} />
            <Skeleton className={`h-5 w-full ${LINEA}`} />
            <div className="grid grid-cols-2 gap-3 pt-2 sm:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <Skeleton key={i} className={`h-28 rounded-2xl ${TARJETA} ${i > 3 ? "hidden sm:block" : ""}`} />
              ))}
            </div>
            <Skeleton className={`h-28 rounded-3xl ${TARJETA}`} />
          </div>
          <Skeleton className={`hidden h-28 rounded-3xl xl:block ${TARJETA}`} />
        </div>
      )}
    </div>
  );
}
