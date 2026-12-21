import Link from "next/link";
import { useSiteConfig } from "@/components/site-config-provider";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { formatPrice } from "@/lib/format-price";
import { whatsappLink } from "@/lib/site-config";

export type ResumenCaso = { procedimiento: string; lugar: string; precio: number | null; cuando: string; paciente: string; ciudad: string };

type Props = { caseNumber: string; token: string; uploadFailed: boolean; resumen: ResumenCaso };

/** El pase, como el de abordar: folio, a dónde, cuándo y quién. No confirma la cirugía, y lo dice. */
export function CaseConfirmation({ caseNumber, token, uploadFailed, resumen }: Props) {
  const { whatsappNumber } = useSiteConfig();
  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-center text-2xl font-bold text-navy">Listo, ya tienes tu pase</h1>
      <p className="mt-1 text-center text-muted-foreground">Un coordinador te escribe por WhatsApp para confirmar hospital, fecha y precio.</p>

      <article className="mt-6 overflow-hidden rounded-3xl bg-white shadow-xl">
        <div className="p-5 text-white" style={FONDO_RED}>
          <p className="text-sm text-blue-100">Folio</p>
          <p className="text-2xl font-bold tracking-wide">{caseNumber}</p>
        </div>
        <div className="p-5">
          <p className="text-xs text-muted-foreground">Procedimiento</p>
          <p className="text-lg font-bold text-navy">{resumen.procedimiento}</p>
          <dl className="mt-4 grid grid-cols-2 gap-4 text-sm">
            <Dato titulo="Hospital" valor={resumen.lugar} />
            <Dato titulo="Ciudad" valor={resumen.ciudad} />
            <Dato titulo="Cuándo" valor={resumen.cuando} />
            <Dato titulo="Paciente" valor={resumen.paciente} />
          </dl>
        </div>
        <div className="relative border-t-2 border-dashed p-5">
          <span className="absolute -left-3 -top-3 h-6 w-6 rounded-full bg-slate-100" aria-hidden />
          <span className="absolute -right-3 -top-3 h-6 w-6 rounded-full bg-slate-100" aria-hidden />
          <p className="text-xs text-muted-foreground">Precio de referencia</p>
          <p className="text-2xl font-bold text-navy">{resumen.precio ? formatPrice(resumen.precio, 0) : "Por confirmar"}</p>
          <p className="mt-1 text-xs text-muted-foreground">Todavía no es una cita. El precio definitivo se confirma en la valoración.</p>
        </div>
      </article>

      {uploadFailed && (
        <p className="mt-4 rounded-2xl bg-amber-100 p-4 text-sm text-amber-900">
          Tu caso quedó registrado, pero tus archivos no subieron. Mándalos por WhatsApp con tu folio.
        </p>
      )}

      <div className="mt-6 space-y-3">
        <a
          href={whatsappLink(whatsappNumber, `Hola, mi número de caso es ${caseNumber}.`)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-12 items-center justify-center rounded-full bg-primary px-6 font-semibold text-white hover:brightness-110"
        >
          Hablar con mi coordinador
        </a>
        <Link href={`/case/${token}`} className="flex min-h-12 items-center justify-center rounded-full border bg-white px-6 font-semibold text-navy hover:border-primary">
          Ver cómo va mi caso
        </Link>
      </div>
      <p className="mt-3 text-center text-xs text-muted-foreground">Guarda ese enlace: es tu acceso para consultar el avance.</p>
    </div>
  );
}

function Dato({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{titulo}</dt>
      <dd className="font-semibold text-navy">{valor}</dd>
    </div>
  );
}
