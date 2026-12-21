"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { crearCaso } from "@/app/data/actions/case-actions";
import { useSiteConfig } from "@/components/site-config-provider";
import { whatsappLink } from "@/lib/site-config";
import { event } from "@/lib/gtag";

type Segmento = { clave: string; titulo: string };

const CAMPO =
  "w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-navy outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/20";

/**
 * Contacto de organizaciones. Usa el mismo intake de casos (`crearCaso` → POST /api/cases/intake)
 * sin cambiar su contrato: `utm_source=empresa` hace que el backend marque el caso con origen
 * `company` (`ORIGEN_POR_UTM_SOURCE` en el controlador de case del backend) y `source` = «home:organizaciones».
 * Si el backend falla, queda el WhatsApp con el mismo mensaje.
 */
export default function FormularioOrganizacion({ segmentos }: { segmentos: Segmento[] }) {
  const { whatsappNumber } = useSiteConfig();
  const [estado, setEstado] = useState<"listo" | "enviando" | "hecho" | "error">("listo");
  const [folio, setFolio] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [error, setError] = useState("");

  async function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const datos = new FormData(e.currentTarget);
    const valor = (k: string) => String(datos.get(k) ?? "").trim();

    const tipo = segmentos.find((s) => s.clave === valor("tipo"))?.titulo ?? "Organización";
    const texto = [
      `Organización: ${valor("organizacion")} (${tipo})`,
      valor("poblacion") && `Población: ${valor("poblacion")}`,
      valor("cargo") && `Cargo: ${valor("cargo")}`,
      valor("correo") && `Correo: ${valor("correo")}`,
      valor("necesidad") && `Necesidad: ${valor("necesidad")}`,
    ]
      .filter(Boolean)
      .join(" · ");
    setMensaje(`Hola, soy ${valor("nombre")}. ${texto}`);

    setEstado("enviando");
    setError("");
    const res = await crearCaso({
      narrative: texto.slice(0, 2000),
      reviewedByDoctor: "unsure",
      surgeryIndicated: "unsure",
      documentsStatus: "none",
      intent: "options",
      fullName: valor("nombre"),
      phone: valor("telefono"),
      city: valor("ciudad"),
      consent: true,
      landingPath: "/",
      utm: { utm_source: "empresa", utm_campaign: valor("organizacion").slice(0, 80), utm_content: valor("tipo") },
      source: "home:organizaciones",
      website: valor("website"),
    });

    if (res.ok) {
      setFolio(res.caseNumber);
      setEstado("hecho");
      // Con GA bloqueado (adblock) `window.gtag` no existe: que no tumbe la pantalla de éxito.
      try {
        event({ action: "generate_lead", category: "organizaciones", label: valor("tipo"), value: 1 });
      } catch {}
    } else {
      setError(res.error);
      setEstado("error");
    }
  }

  if (estado === "hecho") {
    return (
      <div className="flex flex-col items-start justify-center rounded-2xl bg-slate-50 p-6">
        <CheckCircle2 className="h-8 w-8 text-primary" aria-hidden />
        <p className="mt-3 text-lg font-semibold">Recibimos tu solicitud{folio ? ` (folio ${folio})` : ""}.</p>
        <p className="mt-1 text-sm text-muted-foreground">Un coordinador de cuentas te contactará pronto.</p>
        <a
          href={whatsappLink(whatsappNumber, `${mensaje}${folio ? ` · Folio ${folio}` : ""}`)}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-4 rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-white"
        >
          Adelantar por WhatsApp
        </a>
      </div>
    );
  }

  return (
    <form onSubmit={enviar} className="grid gap-3 sm:grid-cols-2">
      <input name="nombre" required minLength={2} maxLength={120} placeholder="Tu nombre" className={CAMPO} autoComplete="name" />
      <input name="cargo" maxLength={80} placeholder="Cargo" className={CAMPO} autoComplete="organization-title" />
      <input name="organizacion" required minLength={2} maxLength={120} placeholder="Organización" className={CAMPO} autoComplete="organization" />
      <select name="tipo" required defaultValue="" className={CAMPO} aria-label="Tipo de organización">
        <option value="" disabled>
          Tipo de organización
        </option>
        {segmentos.map((s) => (
          <option key={s.clave} value={s.clave}>
            {s.titulo}
          </option>
        ))}
      </select>
      <input name="telefono" required type="tel" inputMode="tel" placeholder="Teléfono (10 dígitos)" className={CAMPO} autoComplete="tel" />
      <input name="correo" type="email" maxLength={120} placeholder="Correo (opcional)" className={CAMPO} autoComplete="email" />
      <input name="ciudad" maxLength={120} placeholder="Ciudad" className={CAMPO} autoComplete="address-level2" />
      <select name="poblacion" defaultValue="" className={CAMPO} aria-label="Personas a cubrir">
        <option value="">Personas a cubrir</option>
        <option>Menos de 100</option>
        <option>100 a 500</option>
        <option>500 a 2,000</option>
        <option>Más de 2,000</option>
      </select>
      <textarea
        name="necesidad"
        maxLength={600}
        rows={3}
        placeholder="¿Qué necesitas? (consultas, farmacia, cirugías, estudios…)"
        className={`${CAMPO} sm:col-span-2`}
      />
      {/* Trampa para bots: el backend descarta el caso si viene lleno. */}
      <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
      <label className="flex items-start gap-2 text-xs text-muted-foreground sm:col-span-2">
        <input type="checkbox" required className="mt-0.5" />
        <span>
          Acepto que Lymbika me contacte y el{" "}
          <a href="/privacidad" className="underline">
            aviso de privacidad
          </a>
          .
        </span>
      </label>
      {estado === "error" && (
        <p className="text-sm text-destructive sm:col-span-2" role="alert">
          {error}{" "}
          <a
            href={whatsappLink(whatsappNumber, mensaje)}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold underline"
          >
            Mandarlo por WhatsApp
          </a>
        </p>
      )}
      <button
        type="submit"
        disabled={estado === "enviando"}
        className="inline-flex items-center justify-center gap-2 rounded-full bg-navy px-6 py-3 font-semibold text-white transition hover:brightness-110 disabled:opacity-60 sm:col-span-2"
      >
        {estado === "enviando" && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
        Solicitar propuesta
      </button>
    </form>
  );
}
