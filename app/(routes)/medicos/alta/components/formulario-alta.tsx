"use client";

import { useState } from "react";
import Link from "next/link";
import { Camera, CheckCircle2, FileText, Loader2, X } from "lucide-react";
import { cn } from "@/lib/utils";

const MAX_MB = 8;
const MAX_DOCUMENTOS = 6;

const FONDO_CLARO = {
  backgroundColor: "#fff",
  backgroundImage: [
    "radial-gradient(40rem 26rem at 90% 0%, rgba(26,61,191,.14), transparent 68%)",
    "radial-gradient(24rem 18rem at 0% 30%, rgba(15,157,138,.10), transparent 70%)",
  ].join(","),
};

const campo =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-base text-navy outline-none transition placeholder:text-slate-400 focus:border-primary focus:ring-2 focus:ring-primary/20";

function Campo({ etiqueta, nota, children }: { etiqueta: string; nota?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="text-sm font-semibold text-navy">{etiqueta}</span>
      {children}
      {nota && <span className="mt-1 block text-xs text-slate-500">{nota}</span>}
    </label>
  );
}

function Seccion({ n, titulo, children }: { n: number; titulo: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[1.5rem] bg-white p-5 ring-1 ring-slate-200/70 sm:p-6">
      <h2 className="flex items-center gap-3 text-lg font-bold text-navy">
        <span className="grid h-8 w-8 place-items-center rounded-full bg-[#c8f031] text-sm">{n}</span>
        {titulo}
      </h2>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">{children}</div>
    </section>
  );
}

/**
 * Formulario del alta. La foto pide reglas claras porque hay médicos que mandan un logo o la
 * fachada del hospital (Dr. Parra, 25-dic-2026): sin una foto suya no salen en el directorio.
 */
export default function FormularioAlta() {
  const [foto, setFoto] = useState<File | null>(null);
  const [vistaFoto, setVistaFoto] = useState<string | null>(null);
  const [documentos, setDocumentos] = useState<File[]>([]);
  const [estado, setEstado] = useState<"listo" | "enviando" | "enviado">("listo");
  const [error, setError] = useState<string | null>(null);
  const [sinCorreo, setSinCorreo] = useState(false);

  const elegirFoto = (f: File | undefined) => {
    setError(null);
    if (!f) return;
    if (!f.type.startsWith("image/")) return setError("La foto debe ser una imagen (JPG o PNG).");
    if (f.size > MAX_MB * 1024 * 1024) return setError(`La foto pesa más de ${MAX_MB} MB.`);
    setFoto(f);
    setVistaFoto(URL.createObjectURL(f));
  };

  const agregarDocumentos = (lista: FileList | null) => {
    setError(null);
    const nuevos = Array.from(lista ?? []);
    const malos = nuevos.find((f) => (!f.type.startsWith("image/") && f.type !== "application/pdf") || f.size > MAX_MB * 1024 * 1024);
    if (malos) return setError(`«${malos.name}»: debe ser PDF o imagen de máximo ${MAX_MB} MB.`);
    setDocumentos((d) => [...d, ...nuevos].slice(0, MAX_DOCUMENTOS));
  };

  const enviar = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (!foto) return setError("Sube una foto tuya.");
    if (!documentos.length) return setError("Sube al menos tu cédula profesional.");
    const datos = new FormData(e.currentTarget);
    datos.delete("foto-entrada");
    datos.delete("documentos-entrada");
    datos.set("consentimiento", datos.get("consentimiento") ? "true" : "false");
    datos.append("foto", foto);
    documentos.forEach((d) => datos.append("documentos", d));
    setEstado("enviando");
    try {
      const r = await fetch(`${process.env.NEXT_PUBLIC_BACKEND_URL}/api/alta-medico`, { method: "POST", body: datos });
      const j = await r.json().catch(() => null);
      if (!r.ok) {
        setEstado("listo");
        return setError(j?.error?.message ?? "No pudimos enviar tus datos. Intenta de nuevo.");
      }
      setSinCorreo(j?.correo === false);
      setEstado("enviado");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch {
      setEstado("listo");
      setError("No hay conexión. Revisa tu internet e intenta de nuevo.");
    }
  };

  if (estado === "enviado") {
    return (
      <main className="min-h-[70vh] bg-slate-50 px-5 py-16" style={FONDO_CLARO}>
        <div className="mx-auto max-w-lg rounded-[1.75rem] bg-white p-8 text-center ring-1 ring-slate-200/70">
          <CheckCircle2 className="mx-auto h-12 w-12 text-[#00B7AD]" aria-hidden />
          <h1 className="mt-4 text-2xl font-extrabold text-navy">¡Gracias, ya lo recibimos!</h1>
          <p className="mt-2 text-slate-600">
            Revisamos tus datos y documentos y te escribimos por WhatsApp antes de publicar tu perfil. Nada se publica sin que lo veas.
          </p>
          {sinCorreo && (
            <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Tus datos quedaron guardados, pero tus documentos no nos llegaron. Te pediremos que nos los mandes por WhatsApp.
            </p>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="bg-slate-50 pb-16" style={FONDO_CLARO}>
      <div className="mx-auto max-w-3xl px-5 pt-10 sm:pt-14">
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em] text-primary">
          <span className="h-[3px] w-6 rounded-full bg-[#c8f031]" aria-hidden />
          Red médica Lymbika
        </p>
        <h1 className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-navy sm:text-4xl">
          Tu perfil en Lymbika, <span className="bg-gradient-to-r from-primary to-[#00B7AD] bg-clip-text text-transparent">en 5 minutos</span>.
        </h1>
        <p className="mt-3 text-slate-600">Llena tus datos y sube tus documentos. Nuestro equipo los revisa y arma tu perfil; nada se publica sin que lo veas.</p>
      </div>

      <form onSubmit={enviar} className="mx-auto mt-8 grid max-w-3xl gap-5 px-5">
        {/* Honeypot: invisible para personas. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />

        <Seccion n={1} titulo="Tus datos">
          <Campo etiqueta="Nombre completo *"><input name="nombre" required minLength={5} maxLength={120} placeholder="Dra. Ana Pérez López" className={campo} /></Campo>
          <Campo etiqueta="Especialidad *"><input name="especialidad" required maxLength={80} placeholder="Ginecología y obstetricia" className={campo} /></Campo>
          <Campo etiqueta="Cédula profesional *"><input name="cedula" required inputMode="numeric" maxLength={12} className={campo} /></Campo>
          <Campo etiqueta="Cédula de especialidad"><input name="cedulaEspecialidad" inputMode="numeric" maxLength={12} className={campo} /></Campo>
          <Campo etiqueta="WhatsApp *" nota="10 dígitos"><input name="whatsapp" required inputMode="tel" maxLength={16} placeholder="656 123 4567" className={campo} /></Campo>
          <Campo etiqueta="Correo *"><input name="correo" type="email" required maxLength={120} className={campo} /></Campo>
        </Seccion>

        <Seccion n={2} titulo="Dónde y cuándo atiendes">
          <Campo etiqueta="Ciudad *"><input name="ciudad" required maxLength={80} placeholder="Ciudad Juárez" className={campo} /></Campo>
          <Campo etiqueta="Consultorio u hospital"><input name="consultorio" maxLength={160} placeholder="Torre Médica Star Médica, cons. 913" className={campo} /></Campo>
          <Campo etiqueta="Días de consulta"><input name="dias" maxLength={120} placeholder="Lunes a viernes" className={campo} /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Desde"><input name="horaInicio" type="time" className={campo} /></Campo>
            <Campo etiqueta="Hasta"><input name="horaFin" type="time" className={campo} /></Campo>
          </div>
          <Campo etiqueta="Precio de tu consulta" nota="En pesos. Lo confirmamos contigo antes de publicarlo."><input name="precioConsulta" inputMode="numeric" maxLength={8} placeholder="800" className={campo} /></Campo>
          <Campo etiqueta="Idiomas"><input name="idiomas" maxLength={80} placeholder="Español, inglés" className={campo} /></Campo>
          <div className="sm:col-span-2">
            <Campo etiqueta="Sobre ti" nota="Qué atiendes, tu experiencia y cómo trabajas. Lo verán tus pacientes.">
              <textarea name="sobreMi" rows={4} maxLength={1200} className={campo} />
            </Campo>
          </div>
        </Seccion>

        <Seccion n={3} titulo="Tu foto">
          <div className="sm:col-span-2 flex flex-col gap-4 sm:flex-row sm:items-center">
            <label className={cn("relative grid h-40 w-32 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200 transition hover:ring-primary/40", vistaFoto && "ring-primary/40")}>
              {vistaFoto ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={vistaFoto} alt="Tu foto" className="h-full w-full object-cover" />
              ) : (
                <span className="flex flex-col items-center gap-1 text-xs font-semibold text-slate-500">
                  <Camera className="h-6 w-6" aria-hidden /> Subir foto
                </span>
              )}
              <input name="foto-entrada" type="file" accept="image/*" className="sr-only" onChange={(e) => elegirFoto(e.target.files?.[0])} />
            </label>
            <ul className="space-y-1.5 text-sm text-slate-600">
              <li>✓ Tú, de frente o de tres cuartos, con bata o ropa formal.</li>
              <li>✓ Fondo claro y buena luz; que se vea bien tu cara.</li>
              <li>✗ Sin logos, edificios, consultorios vacíos ni fotos en grupo.</li>
              <li className="text-xs text-slate-500">Sin una foto tuya no podemos publicar tu perfil.</li>
            </ul>
          </div>
        </Seccion>

        <Seccion n={4} titulo="Tus documentos">
          <div className="sm:col-span-2">
            <p className="text-sm text-slate-600">
              Cédula profesional (obligatoria), título, cédula de especialidad y certificación del consejo, si la tienes. PDF o foto, hasta {MAX_DOCUMENTOS} archivos de {MAX_MB} MB.
            </p>
            <label className="mt-3 flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 px-4 py-6 text-sm font-semibold text-primary transition hover:border-primary/50">
              <FileText className="h-5 w-5" aria-hidden /> Agregar documentos
              <input name="documentos-entrada" type="file" accept="application/pdf,image/*" multiple className="sr-only" onChange={(e) => { agregarDocumentos(e.target.files); e.target.value = ""; }} />
            </label>
            {documentos.length > 0 && (
              <ul className="mt-3 divide-y divide-slate-100 rounded-2xl ring-1 ring-slate-200">
                {documentos.map((d, i) => (
                  <li key={`${d.name}-${i}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                    <FileText className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                    <span className="min-w-0 flex-1 truncate text-navy">{d.name}</span>
                    <span className="text-xs text-slate-400">{(d.size / 1024 / 1024).toFixed(1)} MB</span>
                    <button type="button" aria-label={`Quitar ${d.name}`} onClick={() => setDocumentos((x) => x.filter((_, j) => j !== i))} className="rounded-full p-1 text-slate-400 hover:bg-slate-100 hover:text-navy">
                      <X className="h-4 w-4" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-3 text-xs text-slate-500">Tus documentos solo los ve el equipo de Lymbika para verificar tu perfil; no se publican.</p>
          </div>
        </Seccion>

        <label className="flex items-start gap-3 rounded-2xl bg-white p-4 text-sm text-slate-600 ring-1 ring-slate-200/70">
          <input type="checkbox" name="consentimiento" required className="mt-0.5 h-5 w-5 accent-[#1f4fd8]" />
          <span>
            Autorizo a Lymbika a usar estos datos y mi foto para mi perfil público, y mis documentos para verificarlo, según el{" "}
            <Link href="/privacidad" target="_blank" className="font-semibold text-primary underline-offset-4 hover:underline">aviso de privacidad</Link>.
          </span>
        </label>

        {error && <p role="alert" className="rounded-2xl bg-red-50 p-4 text-sm text-red-800">{error}</p>}

        <button
          type="submit"
          disabled={estado === "enviando"}
          className="flex items-center justify-center gap-2 rounded-2xl bg-primary px-5 py-4 text-base font-semibold text-white shadow-[0_12px_26px_-12px_rgba(36,89,232,0.9)] transition hover:brightness-110 disabled:opacity-70"
        >
          {estado === "enviando" ? (<><Loader2 className="h-5 w-5 animate-spin" aria-hidden /> Enviando…</>) : "Enviar mis datos"}
        </button>
      </form>
    </main>
  );
}
