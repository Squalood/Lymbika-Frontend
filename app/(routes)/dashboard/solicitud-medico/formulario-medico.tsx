"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Camera, Check, Loader2 } from "lucide-react";
import { Marco, Salir } from "@/components/features/cuenta/pantallas-entrada";
import { COLOR } from "@/components/features/marca/marca";
import { comprimirFoto } from "@/app/(routes)/dashboard/asistente/consulta/comprimir";

const CAMPO = "h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-[16px] text-[#102443] outline-none focus:border-[#2459E8]";

/**
 * Lo único que pide el registro del médico (30-dic-2026, Dr. Parra: «súper fácil»): nombre,
 * WhatsApp, cédula y su foto. Lo demás (foto de perfil, horario, precio) se pide cuando haga falta.
 */
export default function FormularioMedico() {
  const router = useRouter();
  const [foto, setFoto] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (enviando) return;
    if (!foto) return setError("Falta la foto de tu cédula.");
    const datos = new FormData(e.currentTarget);
    setError(null);
    setEnviando(true);
    try {
      datos.set("cedulaFoto", await comprimirFoto(foto));
      const r = await fetch("/api/medico/solicitud", { method: "POST", body: datos });
      const j = await r.json().catch(() => null);
      if (!r.ok) throw new Error(j?.error ?? "No se pudo enviar. Intenta de nuevo.");
      // Sin correo, la foto no le llegó al equipo: la pantalla siguiente se lo dice.
      if (j?.correo === false) router.replace("/dashboard/solicitud-medico?foto=whatsapp");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error && err.name !== "TypeError" ? err.message : "Sin conexión. Intenta de nuevo.");
      setEnviando(false);
    }
  }

  return (
    <Marco>
      <div>
        <h1 className="text-2xl font-extrabold leading-tight tracking-tight" style={{ color: COLOR.profundo }}>
          Verifica tu cédula
        </h1>
        <p className="mt-1 text-[15px] text-slate-600">Es lo último. Con esto activamos tu consultorio.</p>
      </div>
      <form onSubmit={enviar} className="space-y-3" noValidate>
        <label className="block text-sm font-semibold text-[#102443]">
          Nombre completo
          <input name="nombre" autoComplete="name" autoCapitalize="words" maxLength={120} required className={`mt-1 font-normal ${CAMPO}`} />
        </label>
        <label className="block text-sm font-semibold text-[#102443]">
          WhatsApp
          <input name="whatsapp" type="tel" inputMode="tel" autoComplete="tel" placeholder="10 dígitos" maxLength={24} required className={`mt-1 font-normal ${CAMPO}`} />
        </label>
        <label className="block text-sm font-semibold text-[#102443]">
          Cédula profesional
          <input name="cedula" inputMode="numeric" autoComplete="off" maxLength={12} required className={`mt-1 font-normal ${CAMPO}`} />
        </label>
        <label className="block text-sm font-semibold text-[#102443]">
          Especialidad <span className="font-normal text-slate-500">(vacío si eres médico general)</span>
          <input name="especialidad" autoComplete="off" placeholder="Medicina general" maxLength={80} className={`mt-1 font-normal ${CAMPO}`} />
        </label>
        <label className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border-2 border-dashed px-3 text-[15px] font-semibold focus-within:ring-2 focus-within:ring-[#2459E8] ${foto ? "border-[#00B7AD] text-[#007f78]" : "border-slate-300 text-[#2459E8]"}`}>
          {foto ? <Check className="h-5 w-5 shrink-0" aria-hidden /> : <Camera className="h-5 w-5 shrink-0" aria-hidden />}
          <span className="min-w-0 truncate">{foto ? foto.name : "Foto de tu cédula"}</span>
          <input type="file" accept="image/*,application/pdf" className="sr-only" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
        </label>
        <label className="flex items-start gap-3 py-1 text-sm text-slate-600">
          <input type="checkbox" name="consentimiento" value="true" required className="mt-0.5 h-5 w-5 shrink-0 accent-[#2459E8]" />
          <span>
            Autorizo a Lymbika a verificar mi cédula, según el{" "}
            <Link href="/privacidad" target="_blank" className="font-semibold text-[#2459E8] underline underline-offset-2">
              aviso de privacidad
            </Link>
            .
          </span>
        </label>
        {error && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-800">
            {error}
          </p>
        )}
        <button type="submit" disabled={enviando} className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full font-bold text-white disabled:opacity-70" style={{ background: COLOR.azul }}>
          {enviando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {enviando ? "Enviando…" : "Enviar"}
        </button>
      </form>
      <Salir />
    </Marco>
  );
}
