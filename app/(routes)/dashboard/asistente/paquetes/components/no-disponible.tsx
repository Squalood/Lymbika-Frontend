import Link from "next/link";

/**
 * Lo que se ve cuando Strapi no da la pantalla de paquetes (27-dic-2026). Si dirección apagó los
 * paquetes (`PAQUETES_CIRUGIA=0`), se dice claro y se ofrece seguir como siempre: el caso, la
 * consulta y «Coordinar con Lymbika» no dependen de los paquetes.
 */
export const APAGADO = /paquetes de cirug[ií]a est[aá]n desactivados/i;

export default function NoDisponible({ titulo, error }: { titulo: string; error: string }) {
  const apagado = APAGADO.test(error);
  return (
    <div className="mx-auto max-w-xl space-y-3 px-1 py-6">
      <h1 className="text-[1.6rem] font-semibold tracking-tight text-[#102443]">{titulo}</h1>
      <p className="text-sm text-slate-600">{apagado ? "Los paquetes de cirugía están pausados por ahora. Tus casos y consultas siguen igual; coordina la cirugía con Lymbika como siempre." : error}</p>
      {apagado && (
        <Link href="/dashboard/asistente" className="inline-flex h-11 items-center rounded-xl bg-[#2459E8] px-4 text-sm font-semibold text-white hover:bg-[#1d4ac4]">
          Volver
        </Link>
      )}
    </div>
  );
}
