"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Bookmark, CalendarCheck, Loader2, MessageCircle } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useSiteConfig } from "@/components/site-config-provider";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import { crearCaso, iniciarPrimerPago } from "@/app/data/actions/case-actions";
import { MONTO_PRIMER_PAGO, POLITICA_PRIMER_PAGO } from "@/lib/case/primer-pago";
import { detectarEmergencia } from "@/lib/case/emergency-detection";
import { sinAcentos, type OpcionCaso, type ProcedimientoCaso } from "@/lib/case/opciones";
import { formatPrice } from "@/lib/format-price";
import { whatsappLink } from "@/lib/site-config";
import { medir, type ItemEmbudo } from "@/lib/embudo";
import { cn } from "@/lib/utils";
import type { CaseIntent, YesNoUnsure } from "@/types/case";
import { BuscadorProcedimiento } from "./buscador-procedimiento";
import { CaseConfirmation } from "./case-confirmation";
import { EmergencyBanner } from "./emergency-banner";
import { ListaOpciones } from "./lista-opciones";
import { Pastillas } from "./pastillas";
import { PAGOS, RevisarPaquete, type Pago } from "./revisar-paquete";

const MAX_RELATO = 1200;
/** Tres pasos a la vista (Dr. Parra, 21-dic-2026): buscar y elegir van juntos en la misma pantalla. */
const PASOS = ["Elige", "Revisa", "Tus datos"];
/** Paso interno (0 buscar, 1 «te cotizamos», 2 revisar, 3 datos) → paso que ve el paciente. */
const pasoVisible = (p: number) => Math.max(0, p - 1);

type Ciudad = "juarez" | "delicias";
/** Lo que eligió hacer después de ver su paquete: es la intención que se registra (acción observable). */
type Accion = "valoracion" | "guardar";
type Horario = "manana" | "tarde" | "sabado" | "cualquiera";
type Indicacion = "indicada" | "revisado" | "no";
/**
 * De dónde viene el paciente (23-dic-2026), distinto de la ciudad donde se atiende: solo operamos
 * en Juárez y Delicias, así que aquí no se agregan sedes. Va en el relato del caso (campo existente).
 */
type Procedencia = "aqui" | "el_paso" | "otra";
const PROCEDENCIAS: { value: Procedencia; label: string }[] = [
  { value: "aqui", label: "Vivo aquí" },
  { value: "el_paso", label: "El Paso / EE. UU." },
  { value: "otra", label: "Otra ciudad" },
];

const CIUDADES: { value: Ciudad; label: string }[] = [
  { value: "juarez", label: "Ciudad Juárez" },
  { value: "delicias", label: "Delicias" },
];
const HORARIOS: { value: Horario; label: string }[] = [
  { value: "manana", label: "Mañanas" },
  { value: "tarde", label: "Tardes" },
  { value: "sabado", label: "Sábado" },
  { value: "cualquiera", label: "Cualquiera" },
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
const INTENCION: Record<Accion, CaseIntent> = { valoracion: "assessment", guardar: "cost" };
const ACCION_TEXTO: Record<Accion, string> = { valoracion: "Agendar su valoración", guardar: "Guardar su cotización" };

type Props = {
  procedimientos: ProcedimientoCaso[];
  inicial: ProcedimientoCaso | null;
  utm: Record<string, string>;
  /** Hospital desde el que llegó (`?hospital=`, menú «Hospitales» o «Coordinar aquí» de la home). */
  hospital?: string | null;
};

/**
 * «Coordinar mi caso» como reservar un vuelo (Dr. Parra, 21-dic-2026): buscar (qué y dónde),
 * elegir hospital con precio, revisar el paquete y elegir el siguiente paso (agendar valoración,
 * resolver dudas o guardar la cotización). Sin «¿cuándo quieres tu cirugía?» (corrección del
 * 21-dic-2026): la fecha sale después, de la valoración y la disponibilidad del hospital. El
 * backend no cambió: hospital, precio visto y acción elegida viajan en el relato y en `intent`.
 * Los casos anteriores conservan su línea «Cuándo:» en el relato; nada la lee.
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
  const [opcion, setOpcion] = useState<OpcionCaso | null>(opcionInicial);
  const [pago, setPago] = useState<Pago | null>(null);
  const [procedencia, setProcedencia] = useState<Procedencia | null>(null);
  const [otraCiudad, setOtraCiudad] = useState("");
  const [accion, setAccion] = useState<Accion>("valoracion");
  const [horario, setHorario] = useState<Horario | null>(null);
  const { whatsappNumber } = useSiteConfig();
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
  // Medición del embudo (lib/embudo.ts): solo procedimiento, hospital y precio; nunca datos del paciente.
  const NOMBRE_PASO = ["elige", "cotizamos", "revisa", "datos"];
  useEffect(() => {
    medir({ tipo: "cotizador_abierto", servicio: inicial?.slug ?? null, origen: paginaDeOrigen() ?? null, directoAPaquete: !!opcionInicial });
    // Solo al abrir.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    medir({ tipo: "cotizador_paso", paso: NOMBRE_PASO[paso] ?? String(paso) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso]);
  function itemEmbudo(o: OpcionCaso | null = opcion): ItemEmbudo | null {
    return procedimiento ? { slug: procedimiento.slug, nombre: procedimiento.nombre, precio: o?.precio ?? null, hospital: o?.lugar ?? null } : null;
  }
  function elegirOpcion(o: OpcionCaso | null) {
    setOpcion(o);
    const item = itemEmbudo(o);
    if (item) medir({ tipo: "elige_paquete", item });
    ir(2);
  }
  function elegirAccion(a: Accion) {
    setAccion(a);
    medir({ tipo: "accion", accion: a, item: itemEmbudo() });
    ir(3);
  }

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
  const nombreProcedimiento = procedimiento?.nombre ?? "Orientación médica";
  const buscarListo = procedimiento !== null || relato.trim().length >= 3;
  const falta = {
    nombre: nombre.trim().length < 2 && "Escribe el nombre del paciente.",
    telefono: telefono.replace(/\D/g, "").length < 10 && "Escribe los 10 dígitos.",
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
    if (enviando) return;
    setEnviando(true);
    setErrorEnvio(null);
    const lugar = opcion
      ? `${opcion.lugar} (${opcion.precio ? `precio visto: ${formatPrice(opcion.precio, 0)}` : "precio por confirmar"})`
      : "que le recomienden";
    const respuesta = await crearCaso({
      narrative: [
        `Procedimiento: ${nombreProcedimiento}`,
        `Dónde se quiere atender: ${nombreCiudad}. Opción elegida: ${lugar}`,
        procedencia === "el_paso" && "Viene de: El Paso / Estados Unidos (paciente foráneo)",
        procedencia === "otra" && `Viene de: ${otraCiudad.trim() || "otra ciudad"} (paciente foráneo)`,
        hospital && `Llegó desde el hospital: ${hospital}`,
        `Siguiente paso que eligió: ${ACCION_TEXTO[accion]}`,
        !!opcion?.doctores?.length && `Médico del paquete: ${opcion.doctores.join(" o ")}`,
        pago && `Cómo quiere pagar: ${PAGOS.find((p) => p.value === pago)?.label}`,
        accion === "valoracion" && horario && `Horario que le acomoda para la valoración: ${HORARIOS.find((h) => h.value === horario)?.label}`,
        relato.trim() && `En sus palabras: ${relato.trim()}`,
      ]
        .filter(Boolean)
        .join("\n"),
      ...(indicacion ? REVISION[indicacion] : { reviewedByDoctor: "unsure" as const, surgeryIndicated: "unsure" as const }),
      // Los estudios se piden después, en el pase y en «Mi caso».
      documentsStatus: "send_later",
      intent: procedimiento ? INTENCION[accion] : "unsure",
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
      medir({ tipo: "error", donde: "caso", motivo: respuesta.error });
      setErrorEnvio(respuesta.error);
      setEnviando(false);
      return;
    }
    // Si recarga o vuelve después, cae en su caso y no en un formulario vacío que lo duplique.
    window.history.replaceState(window.history.state, "", `/case/${respuesta.token}`);
    // Valoración: directo al pago, sin otro clic. Si no abre, el pase muestra el botón de pago.
    medir({ tipo: "lead", accion, item: itemEmbudo() });
    if (accion === "valoracion" && procedimiento) {
      medir({ tipo: "inicia_pago", monto: MONTO_PRIMER_PAGO, item: itemEmbudo() });
      const pago = await iniciarPrimerPago(respuesta.token);
      if (pago.ok) {
        window.location.href = pago.url;
        return;
      }
      medir({ tipo: "error", donde: "pago", motivo: pago.error });
    }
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
            paciente: nombre.trim(),
            ciudad: nombreCiudad,
            accion,
            pago: PAGOS.find((p) => p.value === pago)?.label,
            horario: accion === "valoracion" ? HORARIOS.find((h) => h.value === horario)?.label : undefined,
          }}
        />
      </div>
    );
  }

  return (
    <div ref={inicio} className="scroll-mt-4">
      <div className="px-5 pb-24 pt-7 text-white sm:pt-10" style={FONDO_RED}>
        <div className="mx-auto max-w-2xl">
          <ol className="flex gap-2" aria-label={`Paso ${pasoVisible(paso) + 1} de ${PASOS.length}`}>
            {PASOS.map((p, i) => (
              <li key={p} className="flex-1" aria-current={i === pasoVisible(paso) ? "step" : undefined}>
                <span className={cn("block h-1 rounded-full", i <= pasoVisible(paso) ? "bg-[#c8f031]" : "bg-white/25")} />
                <span className={cn("mt-1.5 block text-xs font-semibold", i <= pasoVisible(paso) ? "text-white" : "text-blue-200")}>{p}</span>
              </li>
            ))}
          </ol>
          <h1 className="mt-6 text-3xl font-extrabold leading-tight tracking-tight sm:text-4xl">
            {["Cotiza tu cirugía", opciones.length ? "Elige dónde" : "Te cotizamos", "Revisa tu paquete", accion === "valoracion" ? "Agenda tu valoración" : "Guarda tu cotización"][paso]}
          </h1>
          {paso === 0 && hospital && (
            <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-semibold">
              <span className="h-2 w-2 rounded-full bg-[#c8f031]" aria-hidden /> En {hospital}
            </p>
          )}
          {paso > 0 && (
            <p className="mt-1 text-blue-100">
              {[nombreProcedimiento, nombreCiudad, paso === 3 && opcion?.lugar].filter(Boolean).join(" · ")}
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
                      if (p) medir({ tipo: "elige_procedimiento", item: { slug: p.slug, nombre: p.nombre } });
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
            {/* Con precios a la mano, los hospitales salen aquí mismo (abajo); si no, sigue a «Te cotizamos». */}
            {!(procedimiento && opciones.length) && (
              <Principal onClick={() => ir(1)} disabled={!buscarListo}>
                Continuar <ArrowRight className="h-5 w-5" aria-hidden />
              </Principal>
            )}
          </section>
        )}

        {paso === 0 && procedimiento && opciones.length > 0 && (
          <section className="mt-6" aria-label="Hospitales y precios">
            <h2 className="mb-3 px-1 text-lg font-bold text-navy">Hospitales y precios</h2>
            <ListaOpciones
              opciones={opciones}
              pedido={hospital}
              onElegir={elegirOpcion}
            />
            <p className="mt-4 text-center text-xs text-muted-foreground">Precios en pesos. El definitivo se confirma en la valoración.</p>
          </section>
        )}

        {/* Quien ya guardó su cotización y perdió el enlace: por WhatsApp, porque escribir desde su
            número comprueba que es él. La página nunca busca casos por teléfono (cualquiera vería
            la cotización de otro); el equipo la encuentra y le manda su enlace. */}
        {paso === 0 && (
          <p className="mt-6 text-center text-sm text-muted-foreground">
            ¿Ya tienes una cotización?{" "}
            <a
              href={whatsappLink(whatsappNumber, "Hola, ya tengo una cotización con Lymbika y quiero recuperarla.")}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => medir({ tipo: "accion", accion: "recuperar", item: null })}
              className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
            >
              Pídela por WhatsApp
            </a>
          </p>
        )}

        {paso === 1 && (
          <>
            <ListaOpciones
              opciones={opciones}
              pedido={hospital}
              onElegir={elegirOpcion}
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
              pago={pago}
              onPago={(p) => {
                setPago(p);
                medir({ tipo: "elige_pago", forma: p, servicio: procedimiento?.slug ?? null });
              }}
            />
            <section className="space-y-3 rounded-3xl bg-white p-5 shadow-xl" aria-label="Siguiente paso">
              <h2 className="font-bold text-navy">¿Cómo quieres seguir?</h2>
              {/* Con un procedimiento elegido, la valoración es el paso natural y va primero. */}
              {procedimiento && (
                <Principal onClick={() => elegirAccion("valoracion")} disabled={false}>
                  <CalendarCheck className="h-5 w-5" aria-hidden /> Agendar mi valoración
                </Principal>
              )}
              {procedimiento && (
                <p className="-mt-1 text-center text-xs text-muted-foreground">
                  Primer pago en línea de {formatPrice(MONTO_PRIMER_PAGO, 0)}, con la consulta incluida; se descuenta de tu cirugía.
                </p>
              )}
              <a
                href={whatsappLink(
                  whatsappNumber,
                  `Hola, tengo dudas sobre ${nombreProcedimiento}${opcion ? ` en ${opcion.lugar}` : ""} (${nombreCiudad})${opcion?.precio ? `, precio visto ${formatPrice(opcion.precio, 0)}` : ""}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => medir({ tipo: "accion", accion: "dudas", item: itemEmbudo() })}
                className={cn(
                  "flex min-h-14 w-full items-center justify-center gap-2 rounded-full px-6 text-lg font-bold transition",
                  procedimiento ? "border-2 border-primary text-primary hover:bg-primary/5" : "bg-[#c8f031] text-navy hover:brightness-95"
                )}
              >
                <MessageCircle className="h-5 w-5" aria-hidden /> Resolver mis dudas
              </a>
              <button
                type="button"
                onClick={() => elegirAccion("guardar")}
                className="flex min-h-12 w-full items-center justify-center gap-2 text-base font-semibold text-primary"
              >
                <Bookmark className="h-5 w-5" aria-hidden /> Guardar mi cotización
              </button>
            </section>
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
              <Pastillas titulo="¿Desde dónde vienes? (opcional)" opciones={PROCEDENCIAS} value={procedencia} onChange={setProcedencia} />
              {procedencia === "otra" && (
                <Input value={otraCiudad} onChange={(e) => setOtraCiudad(e.target.value)} placeholder="Ej. Casas Grandes" aria-label="¿De qué ciudad?" maxLength={60} className="mt-2 h-12 rounded-xl text-base" />
              )}
              {procedencia && procedencia !== "aqui" && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Un coordinador te ayuda a organizar tu valoración y tu cirugía antes de viajar.{procedencia === "el_paso" && " We speak English."}
                </p>
              )}
            </div>
            {accion === "valoracion" && (
              <div>
                <Pastillas titulo="¿Qué horario te acomoda? (opcional)" opciones={HORARIOS} value={horario} onChange={setHorario} />
                <p className="mt-2 text-xs text-muted-foreground">Con tu pago te confirmamos la próxima fecha disponible con el cirujano.</p>
              </div>
            )}
            {procedimiento && (
              <Pastillas titulo="¿Un médico ya te la indicó? (opcional)" opciones={INDICACION} value={indicacion} onChange={setIndicacion} />
            )}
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
              {enviando ? <><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Enviando…</> : accion === "valoracion" ? `Continuar al pago · ${formatPrice(MONTO_PRIMER_PAGO, 0)}` : "Guardar mi cotización"}
            </Principal>
            <p className="text-center text-xs text-muted-foreground">
              {accion === "valoracion" && procedimiento
                ? `Primer pago de ${formatPrice(MONTO_PRIMER_PAGO, 0)}, con tarjeta. ${POLITICA_PRIMER_PAGO}`
                : "Sin costo ni compromiso. Lymbika coordina tu atención; no sustituye una valoración médica."}
            </p>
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
