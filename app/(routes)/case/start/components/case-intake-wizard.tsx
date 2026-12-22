"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { crearCaso } from "@/app/data/actions/case-actions";
import { detectarEmergencia } from "@/lib/case/emergency-detection";
import { sinAcentos, type OpcionCaso, type ProcedimientoCaso } from "@/lib/case/opciones";
import { formatPrice } from "@/lib/format-price";
import { cn } from "@/lib/utils";
import type { CaseIntent, YesNoUnsure } from "@/types/case";
import { BuscadorProcedimiento } from "./buscador-procedimiento";
import { CaseConfirmation } from "./case-confirmation";
import { EmergencyBanner } from "./emergency-banner";
import { ListaOpciones } from "./lista-opciones";
import { Pastillas } from "./pastillas";
import { PAGOS, RevisarPaquete, VALORACIONES, type Pago, type Valoracion } from "./revisar-paquete";

const MAX_RELATO = 1200;
const PASOS = ["Buscar", "Elegir", "Revisar", "Tus datos"];

type Ciudad = "juarez" | "delicias";
type Cuando = "pronto" | "meses" | "cotizando";
type Indicacion = "indicada" | "revisado" | "no";

const CIUDADES: { value: Ciudad; label: string }[] = [
  { value: "juarez", label: "Ciudad Juárez" },
  { value: "delicias", label: "Delicias" },
];
const CUANDO: { value: Cuando; label: string }[] = [
  { value: "pronto", label: "Este mes" },
  { value: "meses", label: "En 1 a 3 meses" },
  { value: "cotizando", label: "Solo cotizo" },
];
const INDICACION: { value: Indicacion; label: string }[] = [
  { value: "indicada", label: "Sí, me la indicó" },
  { value: "revisado", label: "Me revisó, sin indicarla" },
  { value: "no", label: "Todavía no" },
];
/** Lo que el caso guarda en Strapi (mismos campos que antes) a partir de las respuestas nuevas. */
const REVISION: Record<Indicacion, { reviewedByDoctor: YesNoUnsure; surgeryIndicated: YesNoUnsure }> = {
  indicada: { reviewedByDoctor: "yes", surgeryIndicated: "yes" },
  revisado: { reviewedByDoctor: "yes", surgeryIndicated: "no" },
  no: { reviewedByDoctor: "no", surgeryIndicated: "no" },
};
const INTENCION: Record<Cuando, CaseIntent> = { pronto: "schedule", meses: "assessment", cotizando: "cost" };

type Props = {
  procedimientos: ProcedimientoCaso[];
  inicial: ProcedimientoCaso | null;
  utm: Record<string, string>;
  /** Hospital desde el que llegó (`?hospital=`, menú «Hospitales» o «Coordinar aquí» de la home). */
  hospital?: string | null;
};

/**
 * «Coordinar mi caso» como reservar un vuelo (Dr. Parra, 21-dic-2026): buscar (qué, dónde,
 * cuándo), elegir hospital con precio, datos y pase con folio. El backend no cambió: hospital,
 * precio visto y fecha viajan en el relato, que es lo que lee el coordinador.
 */
export function CaseIntakeWizard({ procedimientos, inicial, utm, hospital = null }: Props) {
  // Llegó desde un paquete o un hospital con precio (landing, home, menú): como en Expedia, cae
  // directo en «Revisa tu paquete» con esa opción ya elegida.
  const [opcionInicial] = useState<OpcionCaso | null>(
    () => (hospital && inicial?.opciones.find((o) => o.precio && sinAcentos(o.lugar) === sinAcentos(hospital))) || null
  );
  const [paso, setPaso] = useState(opcionInicial ? 2 : 0);
  const [procedimiento, setProcedimiento] = useState<ProcedimientoCaso | null>(inicial);
  const [orientacion, setOrientacion] = useState(false);
  const [relato, setRelato] = useState("");
  const [ciudad, setCiudad] = useState<Ciudad>("juarez");
  const [cuando, setCuando] = useState<Cuando | null>(null);
  const [opcion, setOpcion] = useState<OpcionCaso | null>(opcionInicial);
  const [pago, setPago] = useState<Pago | null>(null);
  const [valoracion, setValoracion] = useState<Valoracion | null>(null);
  const [indicacion, setIndicacion] = useState<Indicacion | null>(null);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [website, setWebsite] = useState("");
  const [intentado, setIntentado] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ caseNumber: string; token: string } | null>(null);

  const inicio = useRef<HTMLDivElement>(null);
  const primerRender = useRef(true);
  useEffect(() => {
    if (primerRender.current) {
      primerRender.current = false;
      return;
    }
    inicio.current?.scrollIntoView({ block: "start" });
  }, [paso, resultado]);

  // El botón «atrás» del teléfono regresa un paso en vez de salirse y perder lo contestado.
  useEffect(() => {
    const volver = (e: PopStateEvent) => setPaso(Number(e.state?.pasoCaso) || 0);
    window.addEventListener("popstate", volver);
    return () => window.removeEventListener("popstate", volver);
  }, []);
  function ir(destino: number) {
    window.history.pushState({ ...window.history.state, pasoCaso: destino }, "");
    setPaso(destino);
  }

  // Los precios capturados son de Juárez; en Delicias cotiza el coordinador.
  const base = ciudad === "juarez" ? procedimiento?.opciones ?? [] : [];
  // Llegó desde un hospital: ese va primero; si el procedimiento no tiene tarifa ahí, se ofrece
  // igual con «Precio por confirmar» (lo cotiza el coordinador).
  const esPedido = (o: OpcionCaso) => !!hospital && sinAcentos(o.lugar) === sinAcentos(hospital);
  const opciones =
    hospital && ciudad === "juarez" && procedimiento
      ? [
          ...(base.some(esPedido) ? base.filter(esPedido) : [{ id: "hospital-pedido", lugar: hospital, foto: null, precio: null, incluye: [] }]),
          ...base.filter((o) => !esPedido(o)),
        ]
      : base;
  const nombreCiudad = CIUDADES.find((c) => c.value === ciudad)!.label;
  const textoCuando = CUANDO.find((c) => c.value === cuando)?.label ?? "";
  const nombreProcedimiento = procedimiento?.nombre ?? "Orientación médica";
  const buscarListo = cuando !== null && (procedimiento !== null || relato.trim().length >= 3);
  const falta = {
    nombre: nombre.trim().length < 2 && "Escribe el nombre del paciente.",
    telefono: telefono.replace(/\D/g, "").length < 10 && "Escribe los 10 dígitos.",
    indicacion: !indicacion && "Elige una opción.",
    acepta: !acepta && "Necesitamos tu permiso para contactarte.",
  };
  const datosListos = !Object.values(falta).some(Boolean);

  function paginaDeOrigen() {
    try {
      const origen = new URL(document.referrer);
      return origen.origin === window.location.origin ? origen.pathname : undefined;
    } catch {
      return undefined;
    }
  }

  async function enviar() {
    if (!indicacion || !cuando || enviando) return;
    setEnviando(true);
    setErrorEnvio(null);
    const lugar = opcion
      ? `${opcion.lugar} (${opcion.precio ? `precio visto: ${formatPrice(opcion.precio, 0)}` : "precio por confirmar"})`
      : "que le recomienden";
    const respuesta = await crearCaso({
      narrative: [
        `Procedimiento: ${nombreProcedimiento}`,
        `Dónde se quiere atender: ${nombreCiudad}. Opción elegida: ${lugar}`,
        hospital && `Llegó desde el hospital: ${hospital}`,
        `Cuándo: ${textoCuando}`,
        pago && `Cómo quiere pagar: ${PAGOS.find((p) => p.value === pago)?.label}`,
        valoracion && `Valoración: ${VALORACIONES.find((v) => v.value === valoracion)?.label}`,
        relato.trim() && `En sus palabras: ${relato.trim()}`,
      ]
        .filter(Boolean)
        .join("\n"),
      ...REVISION[indicacion],
      // Los estudios se piden después, en el pase y en «Mi caso».
      documentsStatus: "send_later",
      intent: procedimiento ? INTENCION[cuando] : "unsure",
      fullName: nombre,
      phone: telefono,
      city: nombreCiudad,
      consent: acepta,
      medicalServiceSlug: procedimiento?.slug,
      landingPath: paginaDeOrigen(),
      utm: Object.keys(utm).length > 0 ? utm : undefined,
      website,
    });
    if (!respuesta.ok) {
      setErrorEnvio(respuesta.error);
      setEnviando(false);
      return;
    }
    // Si recarga o vuelve después, cae en su caso y no en un formulario vacío que lo duplique.
    window.history.replaceState(window.history.state, "", `/case/${respuesta.token}`);
    setResultado({ caseNumber: respuesta.caseNumber, token: respuesta.token });
    setEnviando(false);
  }

  if (resultado) {
    return (
      <div ref={inicio} className="scroll-mt-4 px-5 py-10">
        <CaseConfirmation
          {...resultado}
          resumen={{
            procedimiento: nombreProcedimiento,
            lugar: opcion?.lugar ?? "Te recomendamos",
            precio: opcion?.precio ?? null,
            cuando: textoCuando,
            paciente: nombre.trim(),
            ciudad: nombreCiudad,
            pago: PAGOS.find((p) => p.value === pago)?.label,
            valoracion: VALORACIONES.find((v) => v.value === valoracion)?.label,
          }}
        />
      </div>
    );
  }

  return (
    <div ref={inicio} className="scroll-mt-4">
      <div className="px-5 pb-24 pt-7 text-white sm:pt-10" style={FONDO_RED}>
        <div className="mx-auto max-w-2xl">
          <ol className="flex gap-2" aria-label={`Paso ${paso + 1} de ${PASOS.length}`}>
            {PASOS.map((p, i) => (
              <li key={p} className="flex-1" aria-current={i === paso ? "step" : undefined}>
                <span className={cn("block h-1 rounded-full", i <= paso ? "bg-[#c8f031]" : "bg-white/25")} />
                <span className={cn("mt-1.5 block text-xs font-semibold", i <= paso ? "text-white" : "text-blue-200")}>{p}</span>
              </li>
            ))}
          </ol>
          <h1 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            {["Cotiza tu cirugía", opciones.length ? "Elige dónde" : "Te cotizamos", "Revisa tu paquete", "¿Quién se atiende?"][paso]}
          </h1>
          {paso === 0 && hospital && (
            <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
              <span className="h-2 w-2 rounded-full bg-[#c8f031]" aria-hidden /> En {hospital}
            </p>
          )}
          {paso > 0 && (
            <p className="mt-1 text-blue-100">
              {[nombreProcedimiento, nombreCiudad, textoCuando, paso === 3 && opcion?.lugar].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto -mt-16 max-w-2xl px-4 pb-16">
        {paso > 0 && (
          <button
            type="button"
            // Si llegó directo a «Revisar» (desde un paquete), no hay pasos atrás en el historial:
            // «Cambiar» lo lleva a la lista de hospitales en vez de sacarlo de la página.
            onClick={() => (typeof window.history.state?.pasoCaso === "number" ? window.history.back() : ir(paso - 1))}
            className="mb-2 flex min-h-11 items-center gap-1 text-sm font-semibold text-white">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Cambiar
          </button>
        )}

        {paso === 0 && (
          <section className="space-y-6 rounded-3xl bg-white p-5 shadow-xl sm:p-7">
            <div>
              <Label htmlFor={orientacion ? "caso-relato" : "caso-procedimiento"} className="text-sm font-semibold text-navy">
                {orientacion ? "Cuéntanos qué pasa" : "¿Qué necesitas?"}
              </Label>
              <div className="mt-2">
                {orientacion ? (
                  <>
                    <Textarea
                      id="caso-relato"
                      value={relato}
                      onChange={(e) => setRelato(e.target.value.slice(0, MAX_RELATO))}
                      rows={4}
                      placeholder="Ej. Me duele la rodilla y no sé con quién ir"
                      className="rounded-2xl text-base"
                    />
                    <button type="button" onClick={() => setOrientacion(false)} className="min-h-11 text-sm font-semibold text-primary">
                      Mejor busco un procedimiento
                    </button>
                  </>
                ) : (
                  <BuscadorProcedimiento
                    procedimientos={procedimientos}
                    elegido={procedimiento}
                    onElegir={(p) => {
                      setProcedimiento(p);
                      setOpcion(null);
                    }}
                    onNoSe={() => {
                      setProcedimiento(null);
                      setOpcion(null);
                      setOrientacion(true);
                    }}
                  />
                )}
              </div>
              {detectarEmergencia(relato) && <div className="mt-3"><EmergencyBanner /></div>}
            </div>
            <Pastillas titulo="¿Dónde?" opciones={CIUDADES} value={ciudad} onChange={(c) => { setCiudad(c); setOpcion(null); }} />
            <Pastillas titulo="¿Cuándo?" opciones={CUANDO} value={cuando} onChange={setCuando} />
            <Principal onClick={() => ir(1)} disabled={!buscarListo}>
              {procedimiento && opciones.length ? "Ver hospitales y precios" : "Continuar"} <ArrowRight className="h-5 w-5" aria-hidden />
            </Principal>
          </section>
        )}

        {paso === 1 && (
          <>
            <ListaOpciones
              opciones={opciones}
              pedido={hospital}
              onElegir={(o) => {
                setOpcion(o);
                ir(2);
              }}
            />
            {opciones.length > 0 && (
              <p className="mt-4 text-center text-xs text-muted-foreground">Precios en pesos. El definitivo se confirma en la valoración.</p>
            )}
          </>
        )}

        {paso === 2 && (
          <div className="space-y-4">
            <RevisarPaquete
              procedimiento={nombreProcedimiento}
              opcion={opcion}
              ciudad={nombreCiudad}
              cuandoTexto={textoCuando}
              pago={pago}
              onPago={setPago}
              valoracion={valoracion}
              onValoracion={setValoracion}
            />
            {cuando === null && (
              <section className="rounded-3xl bg-white p-5 shadow-sm">
                <Pastillas titulo="¿Para cuándo quieres la cirugía?" opciones={CUANDO} value={cuando} onChange={setCuando} />
              </section>
            )}
            <Principal onClick={() => ir(3)} disabled={!pago || !valoracion || cuando === null}>
              Continuar con mis datos <ArrowRight className="h-5 w-5" aria-hidden />
            </Principal>
          </div>
        )}

        {paso === 3 && (
          <form
            className="space-y-6 rounded-3xl bg-white p-5 shadow-xl sm:p-7"
            onSubmit={(e) => {
              e.preventDefault();
              setIntentado(true);
              if (datosListos) enviar();
            }}
          >
            {opcion && (
              <p className="flex items-center justify-between gap-3 rounded-2xl bg-slate-100 px-4 py-3 text-sm text-navy">
                <span className="font-semibold">{opcion.lugar}</span>
                <span className="shrink-0 font-bold">{opcion.precio ? formatPrice(opcion.precio, 0) : "Por confirmar"}</span>
              </p>
            )}
            <div className="space-y-4">
              <div>
                <Label htmlFor="caso-nombre">Nombre del paciente</Label>
                <Input id="caso-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" maxLength={120} aria-invalid={intentado && !!falta.nombre} className="mt-1.5 h-12 rounded-xl text-base" />
                {intentado && <Falta texto={falta.nombre} />}
              </div>
              <div>
                <Label htmlFor="caso-telefono">WhatsApp (10 dígitos)</Label>
                <Input id="caso-telefono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} autoComplete="tel" maxLength={30} aria-invalid={intentado && !!falta.telefono} className="mt-1.5 h-12 rounded-xl text-base" />
                {intentado && <Falta texto={falta.telefono} />}
              </div>
            </div>
            <div>
              <Pastillas titulo="¿Un médico ya te indicó cirugía?" opciones={INDICACION} value={indicacion} onChange={setIndicacion} />
              {intentado && <Falta texto={falta.indicacion} />}
            </div>
            {/* Trampa para bots: invisible para personas. */}
            <input type="text" name="website" value={website} onChange={(e) => setWebsite(e.target.value)} tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
            <div className="flex items-start gap-3">
              <Checkbox id="caso-acepta" checked={acepta} onCheckedChange={(v) => setAcepta(v === true)} className="mt-0.5 h-5 w-5" />
              <Label htmlFor="caso-acepta" className="text-sm font-normal leading-relaxed">
                Acepto que Lymbika me contacte y el{" "}
                <Link href="/privacidad" target="_blank" className="text-primary underline underline-offset-2">aviso de privacidad</Link>.
              </Label>
            </div>
            {intentado && <Falta texto={falta.acepta} />}
            {errorEnvio && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{errorEnvio}</p>}
            <Principal tipo="submit" disabled={enviando}>
              {enviando ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Enviando…</> : "Obtener mi pase"}
            </Principal>
            <p className="text-center text-xs text-muted-foreground">Sin costo ni compromiso. Lymbika coordina tu atención; no sustituye una valoración médica.</p>
          </form>
        )}
      </div>
    </div>
  );
}

function Falta({ texto }: { texto: string | false }) {
  return texto ? <p role="alert" className="mt-1.5 text-sm text-red-700">{texto}</p> : null;
}

function Principal({ tipo = "button", disabled, onClick, children }: { tipo?: "button" | "submit"; disabled: boolean; onClick?: () => void; children: React.ReactNode }) {
  return (
    <button
      type={tipo}
      disabled={disabled}
      onClick={onClick}
      className="flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[#c8f031] px-6 text-lg font-bold text-navy transition hover:brightness-95 disabled:bg-slate-200 disabled:text-slate-500"
    >
      {children}
    </button>
  );
}
