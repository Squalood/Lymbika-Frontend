"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ChevronRight, ClipboardList, FlaskConical, MessageCircle, ShieldCheck, Stethoscope, type LucideIcon } from "lucide-react";
import EsferaLymbika from "@/components/features/marca/esfera-lymbika";
import { IconoLampara } from "@/components/features/marca/iconos-red";
import { useSiteConfig } from "@/components/site-config-provider";
import { EVENTO_ASISTENTE, necesidadDeHash, type Necesidad } from "@/lib/asistente-salud";
import { medir } from "@/lib/embudo";
import { rutaCotizar } from "@/lib/hospitales-red";
import { ASISTENTE_ACTIVO, EVENTO_ABRIR } from "@/lib/recomendador";
import { whatsappLink } from "@/lib/site-config";
import { cn } from "@/lib/utils";
import BuscadorCirugia, { type CirugiaRapida } from "./buscador-cirugia";
import { FONDO_RED, MENSAJE_RECETA } from "./contenido";
import Orientacion from "./orientacion";

const OPCIONES: { clave: Necesidad; texto: string; icono: LucideIcon | typeof IconoLampara }[] = [
  { clave: "orden", texto: "Tengo una orden médica", icono: ClipboardList },
  { clave: "cirugia", texto: "Quiero cotizar una cirugía", icono: IconoLampara },
  { clave: "especialista", texto: "Necesito encontrar un especialista", icono: Stethoscope },
  { clave: "seguro", texto: "Quiero utilizar mi seguro", icono: ShieldCheck },
  { clave: "estudios", texto: "Necesito ayuda con mis estudios", icono: FlaskConical },
];
const TITULOS: Record<Necesidad, string> = {
  orden: "¿Qué dice tu orden?",
  cirugia: "Busca tu cirugía",
  especialista: "¿Qué necesitas revisar?",
  seguro: "Usar mi seguro de gastos médicos",
  estudios: "¿Qué estudio necesitas?",
  opinion: "Segunda opinión",
  cotizacion: "Ya tengo una cotización",
  receta: "Cotizar mi receta",
};
const ESTUDIOS = ["Laboratorio", "Ultrasonido", "Rayos X", "Tomografía", "Resonancia"];

type Buscador = { placeholder?: string; boton?: string; sugerencias?: string[] | null };

/**
 * Asistente de salud de la portada (27-dic-2026): sustituye a la sección que explicaba al «agente
 * médico» con un caso inventado. El paciente dice qué trae y sale con el siguiente paso hecho. Son
 * reglas y buscadores que ya existían, y por eso no se anuncia como IA; la única conversación con
 * IA para pacientes es la de farmacia, que se abre tal cual desde «Cotizar mi receta».
 */
export default function AsistenteSalud({ cirugias, buscador }: { cirugias: CirugiaRapida[]; buscador?: Buscador }) {
  const { whatsappNumber } = useSiteConfig();
  const [necesidad, setNecesidad] = useState<Necesidad | null>(null);
  const [estudio, setEstudio] = useState<string | null>(null);
  const seccion = useRef<HTMLElement>(null);
  const titulo = useRef<HTMLHeadingElement>(null);

  const abrir = (n: Necesidad) => {
    setNecesidad(n);
    requestAnimationFrame(() => titulo.current?.focus({ preventScroll: true }));
  };

  useEffect(() => {
    const llevar = (n: Necesidad | null) => {
      if (n) abrir(n);
      else setNecesidad(null);
      requestAnimationFrame(() => seccion.current?.scrollIntoView({ block: "start" }));
    };
    const deHash = () => {
      const n = necesidadDeHash(window.location.hash);
      if (n) llevar(n);
    };
    const deEvento = (e: Event) => llevar((e as CustomEvent<Necesidad | null>).detail);
    deHash();
    window.addEventListener("hashchange", deHash);
    window.addEventListener(EVENTO_ASISTENTE, deEvento);
    return () => {
      window.removeEventListener("hashchange", deHash);
      window.removeEventListener(EVENTO_ASISTENTE, deEvento);
    };
  }, []);

  // Se miden como los demás accesos de la home y el mensaje dice de qué página viene. Solo el
  // motivo del botón: nada de lo que escriba el paciente.
  const whatsapp = (destino: "orientacion" | "estudios" | "receta", motivo: string, mensaje: string, texto: string, principal = true) => (
    <a
      href={whatsappLink(whatsappNumber, mensaje)}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => medir({ tipo: "acceso", destino, resultado: `whatsapp_inicio_${motivo}` })}
      className={cn("flex min-h-12 items-center justify-center gap-2 rounded-2xl px-4 text-center font-semibold", principal ? "bg-primary text-white hover:brightness-110" : "text-primary ring-1 ring-primary/25 hover:bg-primary/5")}
    >
      <MessageCircle className="h-5 w-5 shrink-0" aria-hidden /> {texto}
    </a>
  );
  const fila = (texto: string, al: Necesidad) => (
    <button key={al} type="button" onClick={() => abrir(al)} className="flex min-h-14 w-full items-center justify-between gap-3 px-1 text-left font-semibold hover:text-primary">
      {texto} <ChevronRight className="h-5 w-5 shrink-0 text-primary" aria-hidden />
    </button>
  );

  return (
    <section ref={seccion} id="asistente" className="scroll-mt-4 py-9 text-white sm:py-20" style={FONDO_RED} aria-labelledby="asistente-titulo">
      <div className="mx-auto grid max-w-6xl items-center gap-6 px-5 lg:grid-cols-[0.9fr_1.1fr] lg:gap-14">
        <div>
          <EsferaLymbika tam={56} className="hidden lg:block" />
          <h2 id="asistente-titulo" className="text-3xl font-bold leading-tight tracking-tight sm:text-5xl lg:mt-6">
            La medicina es complicada. <span className="text-[#c8f031]">Nosotros la hacemos sencilla.</span>
          </h2>
        </div>

        <div className="rounded-[1.75rem] bg-white p-5 text-navy shadow-2xl sm:p-7">
          {necesidad === null ? (
            <>
              <p className="font-bold text-primary">Tu asistente de salud Lymbika</p>
              <ul className="mt-2 divide-y divide-slate-100">
                {OPCIONES.map(({ clave, texto, icono: Icono }) => (
                  <li key={clave}>
                    <button type="button" onClick={() => abrir(clave)} className="group flex min-h-14 w-full items-center gap-3 text-left font-semibold hover:text-primary">
                      <Icono className="h-6 w-6 shrink-0 text-primary" aria-hidden />
                      <span className="flex-1">{texto}</span>
                      <ChevronRight className="h-5 w-5 shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
              <p className="mt-3 flex flex-wrap gap-x-5 border-t border-slate-100 pt-2 text-sm font-semibold text-primary">
                <button type="button" onClick={() => abrir("opinion")} className="min-h-11 hover:underline">Segunda opinión</button>
                <button type="button" onClick={() => abrir("cotizacion")} className="min-h-11 hover:underline">Ya tengo una cotización</button>
              </p>
            </>
          ) : (
            <>
              <button type="button" onClick={() => { setNecesidad(null); setEstudio(null); }} className="-ml-1 flex min-h-11 items-center gap-1 text-sm font-semibold text-primary">
                <ArrowLeft className="h-4 w-4" aria-hidden /> Otra necesidad
              </button>
              <h3 ref={titulo} tabIndex={-1} className="mb-3 text-xl font-bold outline-none">{TITULOS[necesidad]}</h3>

              {necesidad === "orden" && (
                <div className="divide-y divide-slate-100">
                  {fila("Una cirugía", "cirugia")}
                  {fila("Estudios o laboratorios", "estudios")}
                  {fila("Medicamentos", "receta")}
                  {fila("Consulta con un especialista", "especialista")}
                </div>
              )}

              {necesidad === "cirugia" && <BuscadorCirugia cirugias={cirugias} compacto />}

              {necesidad === "especialista" && <Orientacion placeholder={buscador?.placeholder} boton={buscador?.boton} sugerencias={buscador?.sugerencias} />}

              {necesidad === "seguro" && (
                <>
                  <p className="mb-4 text-sm text-slate-700">Elige tu cirugía y un coordinador revisa contigo los requisitos de tu póliza. Tu aseguradora define la cobertura.</p>
                  <BuscadorCirugia cirugias={cirugias} pago="seguro" compacto />
                  <div className="mt-2">{whatsapp("orientacion", "seguro", "Hola, vengo de lymbika.com (inicio) y quiero usar mi seguro de gastos médicos.", "Todavía no tengo cirugía indicada", false)}</div>
                </>
              )}

              {necesidad === "estudios" && (
                <>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Tipo de estudio">
                    {ESTUDIOS.map((e) => (
                      <button key={e} type="button" aria-pressed={estudio === e} onClick={() => setEstudio(estudio === e ? null : e)} className={cn("min-h-11 rounded-full border px-4 text-sm font-semibold", estudio === e ? "border-primary bg-primary text-white" : "hover:border-primary/50")}>
                        {e}
                      </button>
                    ))}
                  </div>
                  <p className="my-4 text-sm text-slate-700">Manda foto de tu orden y un coordinador te responde con precio y lugar.</p>
                  {whatsapp("estudios", "estudios", `Hola, vengo de lymbika.com (inicio) y quiero cotizar ${estudio ? `un estudio: ${estudio.toLowerCase()}` : "unos estudios"}. Les mando mi orden.`, "Mandar mi orden por WhatsApp")}
                  <p className="mt-4 text-sm text-slate-700">¿Ya tienes resultados y un caso con nosotros? Súbelos desde el enlace de tu caso.{" "}
                    <button type="button" onClick={() => abrir("cotizacion")} className="font-semibold text-primary hover:underline">No tengo el enlace</button>
                  </p>
                </>
              )}

              {necesidad === "receta" && (
                <div className="grid gap-2">
                  {whatsapp("receta", "receta", MENSAJE_RECETA, "Mandar foto de mi receta")}
                  <Link href="/shop" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl font-semibold text-primary ring-1 ring-primary/25 hover:bg-primary/5">
                    Buscar en la farmacia en línea <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                  {ASISTENTE_ACTIVO && (
                    <button type="button" onClick={() => window.dispatchEvent(new CustomEvent<string>(EVENTO_ABRIR, { detail: "" }))} className="min-h-11 text-sm font-semibold text-primary hover:underline">
                      Preguntar al asistente de farmacia
                    </button>
                  )}
                </div>
              )}

              {necesidad === "opinion" && (
                <div className="grid gap-2">
                  <p className="mb-2 text-sm text-slate-700">Ten a la mano la indicación y tus estudios. Te ayudamos a agendar con otro especialista.</p>
                  {whatsapp("orientacion", "segunda_opinion", "Hola, vengo de lymbika.com (inicio) y busco una segunda opinión sobre una cirugía.", "Pedir una segunda opinión")}
                  <Link href="/doctor-catalog" className="flex min-h-12 items-center justify-center gap-2 rounded-2xl font-semibold text-primary ring-1 ring-primary/25 hover:bg-primary/5">
                    Elegir yo al especialista <ArrowRight className="h-4 w-4" aria-hidden />
                  </Link>
                </div>
              )}

              {necesidad === "cotizacion" && (
                <div className="grid gap-2">
                  <p className="mb-2 text-sm text-slate-700">Escríbenos desde el número que registraste y te mandamos el enlace de tu caso.</p>
                  {whatsapp("orientacion", "recuperar", "Hola, vengo de lymbika.com (inicio), ya tengo una cotización con Lymbika y quiero recuperarla.", "Recuperar mi cotización")}
                  {whatsapp("orientacion", "otra_cotizacion", "Hola, vengo de lymbika.com (inicio), tengo la cotización de otro hospital y quiero compararla con Lymbika.", "Mi cotización es de otro lugar", false)}
                  <Link href={rutaCotizar()} className="flex min-h-11 items-center justify-center text-sm font-semibold text-primary hover:underline">Hacer una cotización nueva</Link>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
