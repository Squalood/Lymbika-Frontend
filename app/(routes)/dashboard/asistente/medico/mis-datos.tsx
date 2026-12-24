"use client";

import { useState, useTransition } from "react";
import { Check, ExternalLink, FileSignature, Globe, KeyRound, Loader2, UserRound } from "lucide-react";
import { toast } from "sonner";
import type { Membrete } from "../consulta/tipos";
import { cambiarContrasena, guardarMembrete, guardarNombre } from "./mis-datos-acciones";

/**
 * Mis datos (23-dic-2026, Dr. Parra: «la configuración profesional en español»). Tres bloques:
 * los datos de la receta con la hoja a la vista mientras se escriben, la cuenta (nombre y contraseña)
 * y el perfil público tal como lo ven los pacientes. Lo que aún no se edita aquí lo dice.
 */

const CAMPOS: { k: keyof Membrete; t: string; ancho?: boolean; tipo?: string; ayuda?: string }[] = [
  { k: "nombre", t: "Nombre como sale en la receta", ancho: true, ayuda: "Con «Dr.» o «Dra.» si lo quieres en la hoja" },
  { k: "especialidad", t: "Especialidad" },
  { k: "universidad", t: "Universidad" },
  { k: "cedula", t: "Cédula profesional", tipo: "numeric" },
  { k: "cedulaEspecialidad", t: "Cédula de especialidad", tipo: "numeric" },
  { k: "telefono", t: "Teléfono del consultorio", tipo: "tel" },
  { k: "correo", t: "Correo para pacientes", tipo: "email" },
  { k: "direccion", t: "Dirección del consultorio", ancho: true },
];

const caja = "rounded-3xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(16,36,67,0.04)] sm:p-6";
const entrada =
  "h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-[15px] text-[#102443] outline-none transition focus:border-[#2459E8]/50 focus:bg-white focus:ring-4 focus:ring-[#2459E8]/10 disabled:text-slate-400";
const etiqueta = "mb-1 block text-xs font-semibold text-slate-600";

function Titulo({ icono: Icono, t, d }: { icono: typeof UserRound; t: string; d: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2459E8] to-[#00B7AD] text-white shadow-sm">
        <Icono className="h-5 w-5" />
      </span>
      <span>
        <h2 className="text-lg font-extrabold leading-tight text-[#102443]">{t}</h2>
        <p className="text-sm text-slate-500">{d}</p>
      </span>
    </div>
  );
}

function Boton({ cargando, listo, children }: { cargando: boolean; listo?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="submit"
      disabled={cargando}
      className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-[#2459E8] px-6 text-sm font-bold text-white transition hover:brightness-110 disabled:opacity-60"
    >
      {cargando ? <Loader2 className="h-4 w-4 animate-spin" /> : listo ? <Check className="h-4 w-4" /> : null}
      {children}
    </button>
  );
}

export default function MisDatos({
  membrete,
  errorMembrete,
  cuenta,
  perfil,
}: {
  membrete: Membrete;
  errorMembrete: string | null;
  cuenta: { nombre: string; apellido: string; correo: string; conGoogle: boolean } | null;
  perfil: { slug: string; foto: string | null; nombre: string; especialidad: string | null; ubicacion: string | null; precio: number | null } | null;
}) {
  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <header className="px-1">
        <h1 className="text-[1.6rem] font-semibold tracking-tight text-[#102443] sm:text-[1.9rem]">Mis datos</h1>
        <p className="text-sm text-slate-500">Lo que sale en tus recetas, tu cuenta y cómo te ven tus pacientes.</p>
      </header>
      <BloqueMembrete inicial={membrete} error={errorMembrete} />
      {cuenta && <BloqueCuenta cuenta={cuenta} />}
      <BloquePerfil perfil={perfil} />
    </div>
  );
}

function BloqueMembrete({ inicial, error }: { inicial: Membrete; error: string | null }) {
  const [m, setM] = useState<Membrete>(inicial);
  const [base, setBase] = useState<Membrete>(inicial);
  const [cargando, empezar] = useTransition();
  const cambiado = CAMPOS.some((c) => (m[c.k] ?? "") !== (base[c.k] ?? ""));
  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    empezar(async () => {
      const r = await guardarMembrete(m);
      if (!r.ok) return void toast.error(r.error);
      setBase(m);
      toast.success("Listo. Tus próximas recetas y documentos salen así.");
    });
  };
  const cedulas = [m.cedula ? `Céd. Prof. ${m.cedula}` : null, m.cedulaEspecialidad ? `Céd. Esp. ${m.cedulaEspecialidad}` : null].filter(Boolean).join(" · ");
  return (
    <section className={caja} aria-labelledby="membrete">
      <Titulo icono={FileSignature} t="Datos para recetas y documentos" d="Salen en el membrete de cada receta, orden y constancia." />
      {error && <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">No pude leer tus datos guardados ({error}). Lo que escribas aquí se guarda igual.</p>}

      {/* La hoja como saldrá impresa: se ve mientras se escribe. */}
      <div className="mb-5 overflow-hidden rounded-2xl border border-slate-200 bg-gradient-to-b from-slate-50 to-white">
        <div className="h-1.5 bg-gradient-to-r from-[#2459E8] to-[#00B7AD]" />
        <div className="px-5 py-4 text-center">
          <p className="text-lg font-extrabold text-[#102443]">{m.nombre?.trim() || "Tu nombre"}</p>
          <p className="text-sm font-semibold text-[#2459E8]">{m.especialidad?.trim() || "Especialidad"}</p>
          <p className="text-xs text-slate-500">{[m.universidad, cedulas].filter(Boolean).join(" · ") || "Universidad · cédulas"}</p>
          <p className="mt-1 text-xs text-slate-400">{[m.direccion, m.telefono, m.correo].filter(Boolean).join(" · ") || "Dirección · teléfono · correo"}</p>
        </div>
        <p className="border-t border-dashed border-slate-200 px-5 py-2 text-center text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">Así se ve en la hoja</p>
      </div>

      <form onSubmit={guardar} className="grid gap-3 sm:grid-cols-2">
        {CAMPOS.map((c) => (
          <label key={c.k} className={c.ancho ? "sm:col-span-2" : ""}>
            <span className={etiqueta}>{c.t}</span>
            <input
              className={entrada}
              value={m[c.k] ?? ""}
              inputMode={c.tipo === "numeric" ? "numeric" : c.tipo === "tel" ? "tel" : c.tipo === "email" ? "email" : undefined}
              type={c.tipo === "email" ? "email" : "text"}
              maxLength={200}
              onChange={(e) => setM({ ...m, [c.k]: e.target.value })}
            />
            {c.ayuda && <span className="mt-1 block text-xs text-slate-400">{c.ayuda}</span>}
          </label>
        ))}
        <div className="flex items-center gap-3 pt-1 sm:col-span-2">
          <Boton cargando={cargando} listo={!cambiado}>{cambiado ? "Guardar mis datos" : "Guardado"}</Boton>
          {cambiado && (
            <button type="button" onClick={() => setM(base)} className="text-sm font-semibold text-slate-500 hover:text-[#102443]">
              Deshacer
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function BloqueCuenta({ cuenta }: { cuenta: { nombre: string; apellido: string; correo: string; conGoogle: boolean } }) {
  const [nombre, setNombre] = useState(cuenta.nombre);
  const [apellido, setApellido] = useState(cuenta.apellido);
  const [cargando, empezar] = useTransition();
  const [clave, setClave] = useState({ actual: "", nueva: "", confirmar: "" });
  const [cargandoClave, empezarClave] = useTransition();
  const [verClave, setVerClave] = useState(false);

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    empezar(async () => {
      const r = await guardarNombre(nombre, apellido);
      if (r.ok) toast.success("Tu nombre quedó guardado."); else toast.error(r.error);
    });
  };
  const cambiar = (e: React.FormEvent) => {
    e.preventDefault();
    empezarClave(async () => {
      const r = await cambiarContrasena(clave.actual, clave.nueva, clave.confirmar);
      if (!r.ok) return void toast.error(r.error);
      setClave({ actual: "", nueva: "", confirmar: "" });
      setVerClave(false);
      toast.success("Tu contraseña cambió. Úsala la próxima vez que entres.");
    });
  };

  return (
    <section className={caja} aria-labelledby="cuenta">
      <Titulo icono={UserRound} t="Tu cuenta" d="Con estos datos entras a Lymbika." />
      <form onSubmit={guardar} className="grid gap-3 sm:grid-cols-2">
        <label>
          <span className={etiqueta}>Nombre</span>
          <input className={entrada} value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} />
        </label>
        <label>
          <span className={etiqueta}>Apellidos</span>
          <input className={entrada} value={apellido} maxLength={80} onChange={(e) => setApellido(e.target.value)} />
        </label>
        <label className="sm:col-span-2">
          <span className={etiqueta}>Correo para entrar</span>
          <input className={entrada} value={cuenta.correo} disabled />
          <span className="mt-1 block text-xs text-slate-400">Para cambiarlo, pídelo a tu coordinador de Lymbika.</span>
        </label>
        <div className="pt-1 sm:col-span-2">
          <Boton cargando={cargando}>Guardar nombre</Boton>
        </div>
      </form>

      <div className="mt-5 border-t border-slate-100 pt-5">
        {cuenta.conGoogle ? (
          <p className="flex items-center gap-2 text-sm text-slate-500">
            <KeyRound className="h-4 w-4" /> Entras con Google: tu contraseña la maneja tu cuenta de Google.
          </p>
        ) : !verClave ? (
          <button type="button" onClick={() => setVerClave(true)} className="inline-flex items-center gap-2 text-sm font-semibold text-[#2459E8]">
            <KeyRound className="h-4 w-4" /> Cambiar contraseña
          </button>
        ) : (
          <form onSubmit={cambiar} className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["actual", "Contraseña actual", "current-password"],
                ["nueva", "Nueva (8 o más)", "new-password"],
                ["confirmar", "Repite la nueva", "new-password"],
              ] as const
            ).map(([k, t, auto]) => (
              <label key={k}>
                <span className={etiqueta}>{t}</span>
                <input className={entrada} type="password" autoComplete={auto} value={clave[k]} onChange={(e) => setClave({ ...clave, [k]: e.target.value })} required />
              </label>
            ))}
            <div className="flex items-center gap-3 sm:col-span-3">
              <Boton cargando={cargandoClave}>Cambiar contraseña</Boton>
              <button type="button" onClick={() => setVerClave(false)} className="text-sm font-semibold text-slate-500 hover:text-[#102443]">
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}

function BloquePerfil({ perfil }: { perfil: { slug: string; foto: string | null; nombre: string; especialidad: string | null; ubicacion: string | null; precio: number | null } | null }) {
  return (
    <section className={caja} aria-labelledby="perfil">
      <Titulo icono={Globe} t="Cómo te ven tus pacientes" d="Tu perfil en lymbika.com y en las páginas de la red." />
      {perfil ? (
        <>
          <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-4">
            {perfil.foto ? (
              // eslint-disable-next-line @next/next/no-img-element -- foto del perfil público
              <img src={perfil.foto} alt="" className="h-16 w-16 shrink-0 rounded-2xl object-cover object-top" />
            ) : (
              <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#102443] text-white">
                <UserRound className="h-6 w-6" />
              </span>
            )}
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[15px] text-[#102443]">{perfil.nombre}</b>
              <span className="block truncate text-sm text-slate-500">{[perfil.especialidad, perfil.ubicacion].filter(Boolean).join(" · ") || "Sin especialidad ni ubicación publicadas"}</span>
              <span className="block text-sm font-semibold text-[#102443]">
                {perfil.precio ? `Consulta ${perfil.precio.toLocaleString("es-MX", { style: "currency", currency: "MXN", maximumFractionDigits: 0 })}` : "Sin precio de consulta publicado"}
              </span>
            </span>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <a
              href={`/doctor/${perfil.slug}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-full border border-slate-200 px-5 text-sm font-semibold text-[#102443] hover:border-[#2459E8]/40"
            >
              Ver mi perfil <ExternalLink className="h-4 w-4" />
            </a>
          </div>
          <p className="mt-3 text-xs text-slate-500">
            Horario, servicios y tarifas los cambias en{" "}
            <a href="/dashboard/asistente/mi-practica/servicios" className="font-semibold text-[#2459E8] hover:underline">Servicios y tarifas</a>. La foto la sube tu coordinador de Lymbika.
          </p>
        </>
      ) : (
        <p className="text-sm text-slate-500">Tu usuario aún no está ligado a un perfil de médico. Tu coordinador de Lymbika lo liga y aquí aparece.</p>
      )}
    </section>
  );
}
