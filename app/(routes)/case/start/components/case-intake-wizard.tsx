"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Loader2, Paperclip, X } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { crearCaso } from "@/app/data/actions/case-actions";
import { detectarEmergencia } from "@/lib/case/emergency-detection";
import type { OpcionCaso, ProcedimientoCaso } from "@/lib/case/opciones";
import { formatPrice } from "@/lib/format-price";
import { cn } from "@/lib/utils";
import type { CaseIntent, YesNoUnsure } from "@/types/case";
import { BuscadorProcedimiento } from "./buscador-procedimiento";
import { CaseConfirmation } from "./case-confirmation";
import { EmergencyBanner } from "./emergency-banner";
import { ListaOpciones } from "./lista-opciones";
import { Pastillas } from "./pastillas";

const MAX_RELATO = 1200;
const MAX_ARCHIVOS = 5;
const MAX_BYTES_POR_ARCHIVO = 10 * 1024 * 1024;
const PASOS = ["Buscar", "Elegir", "Tus datos"];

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

type Props = { procedimientos: ProcedimientoCaso[]; inicial: ProcedimientoCaso | null; utm: Record<string, string> };

/**
 * «Coordinar mi caso» como reservar un vuelo (Dr. Parra, 21-dic-2026): buscar (qué, dónde,
 * cuándo), elegir hospital con precio, datos y pase con folio. El backend no cambió: hospital,
 * precio visto y fecha viajan en el relato, que es lo que lee el coordinador.
 */
export function CaseIntakeWizard({ procedimientos, inicial, utm }: Props) {
  const [paso, setPaso] = useState(0);
  const [procedimiento, setProcedimiento] = useState<ProcedimientoCaso | null>(inicial);
  const [orientacion, setOrientacion] = useState(false);
  const [relato, setRelato] = useState("");
  const [ciudad, setCiudad] = useState<Ciudad>("juarez");
  const [cuando, setCuando] = useState<Cuando | null>(null);
  const [opcion, setOpcion] = useState<OpcionCaso | null>(null);
  const [indicacion, setIndicacion] = useState<Indicacion | null>(null);
  const [archivos, setArchivos] = useState<File[]>([]);
  const [errorArchivos, setErrorArchivos] = useState<string | null>(null);
  const [nombre, setNombre] = useState("");
  const [telefono, setTelefono] = useState("");
  const [acepta, setAcepta] = useState(false);
  const [website, setWebsite] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ caseNumber: string; token: string; uploadFailed: boolean } | null>(null);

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
  const opciones = ciudad === "juarez" ? procedimiento?.opciones ?? [] : [];
  const nombreCiudad = CIUDADES.find((c) => c.value === ciudad)!.label;
  const textoCuando = CUANDO.find((c) => c.value === cuando)?.label ?? "";
  const nombreProcedimiento = procedimiento?.nombre ?? "Orientación médica";
  const buscarListo = cuando !== null && (procedimiento !== null || relato.trim().length >= 3);
  const datosListos =
    indicacion !== null && nombre.trim().length >= 2 && telefono.replace(/\D/g, "").length >= 10 && acepta;

  function agregarArchivos(lista: FileList | null) {
    const nuevos = Array.from(lista ?? []);
    if (nuevos.some((f) => !(f.type.startsWith("image/") || f.type === "application/pdf"))) {
      return setErrorArchivos("Solo se aceptan imágenes o PDF.");
    }
    if (nuevos.some((f) => f.size > MAX_BYTES_POR_ARCHIVO)) return setErrorArchivos("Cada archivo debe pesar máximo 10 MB.");
    if (archivos.length + nuevos.length > MAX_ARCHIVOS) return setErrorArchivos(`Puedes subir máximo ${MAX_ARCHIVOS} archivos.`);
    setErrorArchivos(null);
    setArchivos([...archivos, ...nuevos]);
  }

  async function subirArchivos(token: string) {
    const datos = new FormData();
    archivos.forEach((a) => datos.append("files", a));
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/cases/by-token/${token}/documents`, { method: "POST", body: datos });
      return res.ok;
    } catch {
      return false;
    }
  }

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
        `Cuándo: ${textoCuando}`,
        relato.trim() && `En sus palabras: ${relato.trim()}`,
      ]
        .filter(Boolean)
        .join("\n"),
      ...REVISION[indicacion],
      documentsStatus: archivos.length ? "upload_now" : "none",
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
    const subio = archivos.length ? await subirArchivos(respuesta.token) : true;
    setResultado({ caseNumber: respuesta.caseNumber, token: respuesta.token, uploadFailed: !subio });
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
            {["Cotiza tu cirugía", opciones.length ? "Elige dónde" : "Te cotizamos", "¿Quién se atiende?"][paso]}
          </h1>
          {paso > 0 && (
            <p className="mt-1 text-blue-100">
              {[nombreProcedimiento, nombreCiudad, textoCuando, paso === 2 && opcion?.lugar].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      </div>

      <div className="mx-auto -mt-16 max-w-2xl px-4 pb-16">
        {paso > 0 && (
          <button type="button" onClick={() => window.history.back()} className="mb-2 flex min-h-11 items-center gap-1 text-sm font-semibold text-white">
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
          <form
            className="space-y-6 rounded-3xl bg-white p-5 shadow-xl sm:p-7"
            onSubmit={(e) => {
              e.preventDefault();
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
                <Input id="caso-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoComplete="name" maxLength={120} className="mt-1.5 h-12 rounded-xl text-base" />
              </div>
              <div>
                <Label htmlFor="caso-telefono">WhatsApp (10 dígitos)</Label>
                <Input id="caso-telefono" type="tel" value={telefono} onChange={(e) => setTelefono(e.target.value)} autoComplete="tel" maxLength={30} className="mt-1.5 h-12 rounded-xl text-base" />
              </div>
            </div>
            <Pastillas titulo="¿Un médico ya te indicó cirugía?" opciones={INDICACION} value={indicacion} onChange={setIndicacion} />
            <div>
              <p className="text-sm font-semibold text-navy">
                Estudios o receta <span className="font-normal text-muted-foreground">(opcional)</span>
              </p>
              <label htmlFor="caso-archivos" className="mt-2 flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-dashed px-4 text-sm font-semibold text-primary focus-within:ring-2 focus-within:ring-primary">
                <Paperclip className="h-4 w-4" aria-hidden /> Agregar foto o PDF
                <input
                  id="caso-archivos"
                  type="file"
                  multiple
                  accept="image/*,application/pdf"
                  className="sr-only"
                  onChange={(e) => {
                    agregarArchivos(e.target.files);
                    e.target.value = "";
                  }}
                />
              </label>
              <ul>
                {archivos.map((a, i) => (
                  <li key={`${a.name}-${i}`} className="flex items-center justify-between gap-2 pl-4 text-sm">
                    <span className="truncate">{a.name}</span>
                    <button type="button" aria-label={`Quitar ${a.name}`} onClick={() => setArchivos(archivos.filter((_, j) => j !== i))} className="flex h-11 w-11 shrink-0 items-center justify-center">
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              {errorArchivos && <p role="alert" className="mt-2 text-sm text-red-700">{errorArchivos}</p>}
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
            {errorEnvio && <p role="alert" className="rounded-2xl bg-red-50 p-3 text-sm text-red-700">{errorEnvio}</p>}
            <Principal tipo="submit" disabled={!datosListos || enviando}>
              {enviando ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Enviando…</> : "Obtener mi pase"}
            </Principal>
            <p className="text-center text-xs text-muted-foreground">Sin costo. Lymbika coordina tu atención; no sustituye una valoración médica.</p>
          </form>
        )}
      </div>
    </div>
  );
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
