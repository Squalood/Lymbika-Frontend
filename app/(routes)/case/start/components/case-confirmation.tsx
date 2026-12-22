import { useSiteConfig } from "@/components/site-config-provider";
import { CompartirPase } from "@/components/features/caso/compartir-pase";
import { SubirEstudios } from "@/components/features/caso/subir-estudios";
import { BotonPrimerPago } from "@/components/features/caso/boton-primer-pago";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { formatPrice } from "@/lib/format-price";
import { whatsappLink } from "@/lib/site-config";

export type ResumenCaso = {
  procedimiento: string;
  lugar: string;
  precio: number | null;
  paciente: string;
  ciudad: string;
  /** Lo que eligió en «¿Cómo quieres seguir?». */
  accion: "valoracion" | "guardar";
  pago?: string;
  horario?: string;
};

type Props = { caseNumber: string; token: string; pagaDespues?: boolean; resumen: ResumenCaso };

const QUE_SIGUE = {
  valoracion: [
    ["Haces tu primer pago", "En línea y seguro. Incluye tu consulta de valoración y se descuenta de tu cirugía."],
    ["Te confirmamos la cita", "Por WhatsApp. Puede ser desde el día siguiente."],
    ["Te valora el cirujano", "Confirma si la necesitas y cierra el precio por escrito; la fecha de cirugía se acuerda contigo."],
  ],
  guardar: [
    ["Tu cotización queda guardada", "Con este folio la retomas cuando quieras, en «Ver cómo va mi caso»."],
    ["Pregunta lo que necesites", "Tu coordinador te ayuda por WhatsApp, sin compromiso."],
    ["Cuando decidas, agenda tu valoración", "Ahí se confirma el precio final y se acuerda la fecha."],
  ],
};

/** El pase, como el de abordar: folio, a dónde, cuándo y quién. No confirma la cirugía, y lo dice. */
export function CaseConfirmation({ caseNumber, token, pagaDespues = false, resumen }: Props) {
  const { whatsappNumber } = useSiteConfig();
  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-center text-2xl font-bold text-navy">
        {pagaDespues ? "Listo, ya tenemos tus datos" : resumen.accion === "valoracion" ? "Último paso: tu primer pago" : "Tu cotización quedó guardada"}
      </h1>

      <article className="overflow-hidden rounded-3xl bg-white shadow-xl">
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
            <Dato titulo="Paciente" valor={resumen.paciente} />
            {resumen.pago && <Dato titulo="Pago" valor={resumen.pago} />}
            {resumen.horario && <Dato titulo="Horario preferido" valor={resumen.horario} />}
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

      {resumen.accion === "valoracion" && <BotonPrimerPago token={token} />}

      <a
        href={whatsappLink(whatsappNumber, `Hola, mi folio es ${caseNumber}. ${resumen.accion === "valoracion" ? "Quiero agendar mi valoración" : "Guardé mi cotización"}: ${resumen.procedimiento} (${resumen.lugar}, ${resumen.ciudad}).`)}
        target="_blank"
        rel="noopener noreferrer"
        className={
          resumen.accion === "valoracion"
            ? "flex min-h-12 items-center justify-center rounded-full border-2 border-primary px-6 font-bold text-primary hover:bg-primary/5"
            : "flex min-h-14 items-center justify-center rounded-full bg-[#c8f031] px-6 text-lg font-bold text-navy hover:brightness-95"
        }
      >
        {resumen.accion === "valoracion" ? "Prefiero preguntar antes" : "Resolver mis dudas"}
      </a>

      <section className="rounded-3xl bg-white p-5 shadow-sm">
        <h2 className="font-bold text-navy">Qué sigue</h2>
        <ol className="mt-3 space-y-4">
          {QUE_SIGUE[resumen.accion].map(([titulo, texto], i) => (
            <li key={titulo} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">{i + 1}</span>
              <span>
                <span className="block font-semibold text-navy">{titulo}</span>
                <span className="block text-sm text-muted-foreground">{texto}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>

      <SubirEstudios token={token} />
      <CompartirPase token={token} />
      {/* <a> y no <Link>: la dirección ya es la del caso (ver enviar() en el asistente) y hay que cargarla. */}
      <a href={`/case/${token}`} className="flex min-h-11 items-center justify-center text-sm font-semibold text-primary">
        Ver cómo va mi caso
      </a>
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
