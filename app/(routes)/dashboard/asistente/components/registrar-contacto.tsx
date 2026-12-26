"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, Loader2, MessageCircle, UserPlus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { hoyEnJuarez } from "@/lib/case/operations";
import { ESTADO_COORDINADOR } from "@/lib/case/labels";
import {
  CANALES,
  INTERESES,
  accionSugerida,
  estaCerrado,
  formatoTelefono,
  leerTelefonos,
  modoSugerido,
  sumarDiasIso,
  type CanalCaptura,
  type InteresCaptura,
  type ModoTelefono,
} from "@/lib/contactos";
import { coincidenciasTelefonos, datosCaptura, registrarContactos, reintentarSeguimiento, type ResultadoCaptura } from "@/app/data/actions/contactos-actions";
import type { CasoConTelefono } from "@/app/data/services/case-admin-service";
import type { CaseEstado, MiembroEquipo } from "@/types/case";

const chip = (activo: boolean) =>
  cn(
    "rounded-full px-3 py-1.5 text-sm font-semibold transition",
    activo ? "bg-[#1f4fd8] text-white" : "bg-white text-slate-700 ring-1 ring-slate-200 hover:ring-[#1f4fd8]/40"
  );

const campo = "mt-1 w-full rounded-xl border border-slate-200 px-3 py-2.5 text-base outline-none focus:border-[#1f4fd8] focus:ring-2 focus:ring-[#1f4fd8]/20";

const MODOS: Array<{ clave: ModoTelefono; etiqueta: string }> = [
  { clave: "existente", etiqueta: "Es el mismo caso" },
  { clave: "episodio", etiqueta: "Vuelve por otra cosa" },
  { clave: "otro", etiqueta: "Es otro paciente" },
];

const estadoLegible = (e: string) => ESTADO_COORDINADOR[e as CaseEstado] ?? e;

/**
 * Registrar contacto (Fase 1, dic-2026): pegar uno o varios teléfonos, tocar canal e interés, y
 * guardar. Si el número ya existe se avisa, no se bloquea: el operador decide si es el mismo caso
 * (se abre, no se crea nada), si la persona vuelve por otra cosa (nuevo episodio) o si es otro
 * paciente con ese teléfono. Cada alta es un caso en etapa «Nuevo» con responsable, próxima
 * acción y fecha (lo que ya hace el alta de Operación). No manda nada al paciente.
 *
 * Es la puerta rápida; las otras dos se ofrecen desde aquí en vez de duplicarlas: «Tengo el
 * mensaje» abre el triage de WhatsApp del asistente, y «Alta completa» el formulario de Operación.
 */
export default function RegistrarContacto({
  onCerrar,
  onAbrirCaso,
  onGuardado,
  onAtenderMensaje,
}: {
  onCerrar: () => void;
  onAbrirCaso: (documentId: string) => void;
  onGuardado: () => void;
  /** Abre «Atender mensaje de WhatsApp» del asistente. Sin él no se ofrece. */
  onAtenderMensaje?: () => void;
}) {
  const hoy = hoyEnJuarez();
  const [equipo, setEquipo] = useState<MiembroEquipo[]>([]);
  const [sedes, setSedes] = useState<string[]>([]);
  const [texto, setTexto] = useState("");
  const [nombre, setNombre] = useState("");
  const [canal, setCanal] = useState<CanalCaptura>("whatsapp");
  const [sede, setSede] = useState("");
  const [intereses, setIntereses] = useState<InteresCaptura[]>([]);
  const [accion, setAccion] = useState("");
  const [accionTocada, setAccionTocada] = useState(false);
  const [fecha, setFecha] = useState<string | null>(hoy);
  const [responsable, setResponsable] = useState<string | null>(null);
  const [nota, setNota] = useState("");
  const [coincidencias, setCoincidencias] = useState<Record<string, CasoConTelefono[]>>({});
  const [modos, setModos] = useState<Record<string, ModoTelefono>>({});
  const [buscando, setBuscando] = useState(false);
  const [resultados, setResultados] = useState<ResultadoCaptura[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [guardando, start] = useTransition();
  // Candado síncrono: el estado de React tarda un render en deshabilitar el botón y un doble
  // clic rápido alcanzaría a mandar dos veces.
  const enviando = useRef(false);
  const [reintentando, setReintentando] = useState<string | null>(null);

  useEffect(() => {
    datosCaptura().then((d) => {
      setEquipo(d.equipo);
      setSedes(d.sedes);
      setResponsable((r) => r ?? d.yo);
    });
  }, []);

  const { telefonos, noLeidos } = useMemo(() => leerTelefonos(texto), [texto]);
  const clave = telefonos.join(",");

  // Coincidencias en cuanto hay teléfonos completos (sin esperar a guardar).
  useEffect(() => {
    if (!clave) {
      setCoincidencias({});
      return;
    }
    let vigente = true;
    setBuscando(true);
    const t = setTimeout(() => {
      coincidenciasTelefonos(clave.split(",")).then((c) => {
        if (!vigente) return;
        setCoincidencias(c);
        setModos((m) => Object.fromEntries(Object.entries(c).map(([tel, lista]) => [tel, m[tel] ?? modoSugerido(lista)])));
        setBuscando(false);
      });
    }, 350);
    return () => {
      vigente = false;
      clearTimeout(t);
    };
  }, [clave]);

  const modoDe = (t: string): ModoTelefono => (coincidencias[t]?.length ? modos[t] ?? modoSugerido(coincidencias[t]) : "nuevo");
  const porCrear = telefonos.filter((t) => coincidencias[t] && modoDe(t) !== "existente");
  const yaExisten = telefonos.filter((t) => modoDe(t) === "existente");
  const unoSolo = telefonos.length === 1;
  const necesitaNombre = unoSolo && modoDe(telefonos[0]) === "otro";

  const alternarInteres = (i: InteresCaptura) => {
    const lista = intereses.includes(i) ? intereses.filter((x) => x !== i) : [...intereses, i];
    setIntereses(lista);
    if (!accionTocada) setAccion(accionSugerida(lista));
  };

  const guardar = () => {
    setError(null);
    if (!telefonos.length) return setError("Pega o escribe al menos un teléfono de 10 dígitos.");
    if (buscando || telefonos.some((t) => !coincidencias[t])) return setError("Espera un momento: reviso si esos teléfonos ya existen.");
    if (!porCrear.length) return setError("Esos teléfonos ya tienen su caso: ábrelo y actualízalo ahí.");
    if (!intereses.length) return setError("Elige qué le interesa.");
    if (necesitaNombre && nombre.trim().length < 2) return setError("Escribe el nombre del otro paciente.");
    if (accion.trim().length < 3) return setError("Escribe la próxima acción.");
    if (enviando.current) return;
    enviando.current = true;
    start(async () => {
      const r = await registrarContactos({
        telefonos: porCrear.map((t) => {
          const m = modoDe(t);
          return { telefono: t, modo: m === "existente" ? "nuevo" : m, referencia: coincidencias[t]?.[0]?.caseNumber ?? null };
        }),
        nombre,
        canal,
        sede,
        intereses,
        responsable,
        proximaAccion: accion,
        fecha,
        nota,
      }).catch(() => ({ ok: false as const, error: "No se pudo conectar. Revisa en la bandeja antes de reintentar: el caso pudo haberse creado." }));
      enviando.current = false;
      if (!r.ok) return setError(r.error);
      setResultados(r.resultados);
      onGuardado();
    });
  };

  /** Guardado parcial: el caso existe; solo se completa su próxima acción y su tarea. */
  const reintentar = async (documentId: string) => {
    setReintentando(documentId);
    const r = await reintentarSeguimiento(documentId, { proximaAccion: accion, responsable, fecha });
    setReintentando(null);
    setResultados((lista) => lista?.map((x) => (x.ok && x.documentId === documentId ? { ...x, falta: r.ok ? undefined : r.error } : x)) ?? null);
    if (r.ok) onGuardado();
  };

  if (resultados) {
    const bien = resultados.filter((r) => r.ok);
    return (
      <section className="rounded-3xl bg-white p-5 ring-1 ring-slate-200" aria-live="polite">
        <p className="flex items-center gap-2 font-semibold text-slate-900">
          <CheckCircle2 className="h-5 w-5 text-[#00B7AD]" aria-hidden />
          {bien.length === 0
            ? "No se registró ningún contacto."
            : `${bien.length === 1 ? "Contacto registrado como caso nuevo" : `${bien.length} contactos registrados como casos nuevos`}${
                bien.some((r) => r.ok && r.falta) ? "; revisa lo que faltó abajo." : ", con su seguimiento en Mi trabajo."
              }`}
        </p>
        <ul className="mt-3 space-y-1.5 text-sm">
          {resultados.map((r) => (
            <li key={r.telefono} className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-slate-700">{formatoTelefono(r.telefono)}</span>
              {r.ok ? (
                <>
                  <button type="button" onClick={() => onAbrirCaso(r.documentId)} className="font-semibold text-[#1f4fd8] hover:underline">
                    Abrir caso
                  </button>
                  {r.falta && (
                    <span className="flex flex-wrap items-center gap-2 text-amber-800">
                      · el caso se creó, pero {r.falta.charAt(0).toLowerCase() + r.falta.slice(1)}
                      <button
                        type="button"
                        onClick={() => reintentar(r.documentId)}
                        disabled={reintentando === r.documentId}
                        className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-200 disabled:opacity-60"
                      >
                        {reintentando === r.documentId ? "Reintentando…" : "Reintentar"}
                      </button>
                    </span>
                  )}
                </>
              ) : (
                <span className="text-red-700">· no se registró: {r.error}</span>
              )}
            </li>
          ))}
        </ul>
        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => {
              setResultados(null);
              setTexto("");
              setNombre("");
              setNota("");
              setModos({});
            }}
            className="h-10 rounded-full bg-[#1f4fd8] px-4 text-sm font-semibold text-white"
          >
            Registrar otro
          </button>
          <button type="button" onClick={onCerrar} className="h-10 rounded-full px-4 text-sm font-semibold text-slate-700 ring-1 ring-slate-300">
            Listo
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-3xl bg-white p-4 ring-1 ring-slate-200 sm:p-5" aria-label="Registrar contacto">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-slate-900">
            <UserPlus className="h-5 w-5 text-[#1f4fd8]" aria-hidden /> Registrar contacto
          </h2>
          <p className="text-sm text-slate-500">Quién escribió, qué le interesa, qué sigue, quién y cuándo.</p>
        </div>
        <button type="button" onClick={onCerrar} aria-label="Cerrar" className="rounded-full p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700">
          <X className="h-5 w-5" aria-hidden />
        </button>
      </div>

      {onAtenderMensaje && (
        <button
          type="button"
          onClick={onAtenderMensaje}
          className="mt-3 flex w-full items-center gap-2 rounded-2xl bg-[#e6f7f5] px-3 py-2.5 text-left text-sm text-slate-700 ring-1 ring-[#00B7AD]/30 hover:ring-[#00B7AD]"
        >
          <MessageCircle className="h-4 w-4 shrink-0 text-[#00897f]" aria-hidden />
          <span>
            <b className="text-slate-900">¿Tienes el mensaje?</b> Pégalo en el asistente: lo clasifica y te deja la respuesta lista.
          </span>
        </button>
      )}

      {/* 1. Quién escribió */}
      <div className="mt-4 grid gap-3 sm:grid-cols-[1.3fr_1fr]">
        <label className="block">
          <span className="text-sm font-semibold text-slate-800">Teléfono(s)</span>
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            rows={telefonos.length > 1 ? 3 : 1}
            autoFocus
            inputMode="tel"
            placeholder="656 123 4567"
            className={cn(campo, "resize-none font-mono")}
          />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-slate-800">
            Nombre{" "}
            <span className="font-normal text-slate-400">{telefonos.length > 1 ? "(solo con un teléfono)" : necesitaNombre ? "(del otro paciente)" : "(si lo sabes)"}</span>
          </span>
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} disabled={telefonos.length > 1} maxLength={120} className={cn(campo, "disabled:bg-slate-50")} />
        </label>
      </div>

      {(telefonos.length > 0 || noLeidos.length > 0) && (
        <ul className="mt-2 space-y-2">
          {telefonos.map((t) => {
            const lista = coincidencias[t];
            if (!lista) {
              return (
                <li key={t} className="text-sm text-slate-500">
                  <span className="font-mono text-slate-700">{formatoTelefono(t)}</span> · revisando…
                </li>
              );
            }
            if (!lista.length) {
              return (
                <li key={t} className="text-sm">
                  <span className="font-mono text-slate-700">{formatoTelefono(t)}</span> <span className="font-semibold text-[#00897f]">· nuevo</span>
                </li>
              );
            }
            const modo = modoDe(t);
            return (
              <li key={t} className="rounded-2xl bg-amber-50 p-3 ring-1 ring-amber-200">
                <p className="flex items-start gap-2 text-sm text-amber-950">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden />
                  <span>
                    <span className="font-mono">{formatoTelefono(t)}</span> ya tiene {lista.length === 1 ? "un caso" : `${lista.length} casos`}:
                  </span>
                </p>
                <ul className="mt-1.5 space-y-1 pl-6 text-sm">
                  {lista.map((c) => (
                    <li key={c.documentId} className="flex flex-wrap items-center gap-x-2">
                      <span className="font-semibold text-slate-900">{c.fullName}</span>
                      <span className={cn("text-xs", estaCerrado(c.estado) ? "text-slate-500" : "font-semibold text-amber-800")}>
                        {c.caseNumber} · {estadoLegible(c.estado)}
                      </span>
                      <button type="button" onClick={() => onAbrirCaso(c.documentId)} className="text-xs font-semibold text-[#1f4fd8] hover:underline">
                        Abrir
                      </button>
                    </li>
                  ))}
                </ul>
                <div className="mt-2 flex flex-wrap gap-1.5 pl-6" role="radiogroup" aria-label={`Qué hacer con ${formatoTelefono(t)}`}>
                  {MODOS.map((m) => (
                    <button key={m.clave} type="button" role="radio" aria-checked={modo === m.clave} onClick={() => setModos((x) => ({ ...x, [t]: m.clave }))} className={cn(chip(modo === m.clave), "py-1 text-xs")}>
                      {m.etiqueta}
                    </button>
                  ))}
                </div>
                <p className="mt-1.5 pl-6 text-xs text-amber-900/80">
                  {modo === "existente"
                    ? "No se crea nada: ábrelo y anota ahí lo nuevo."
                    : modo === "episodio"
                      ? "Se crea un caso nuevo con el mismo nombre, ligado en el relato al anterior."
                      : "Se crea un caso nuevo para otra persona con este teléfono."}
                </p>
              </li>
            );
          })}
          {noLeidos.length > 0 && <li className="text-xs text-red-700">No pude leer: {noLeidos.join(", ")} (deben ser 10 dígitos).</li>}
        </ul>
      )}

      {/* 2. Qué le interesa */}
      <div className="mt-4">
        <p className="text-sm font-semibold text-slate-800">
          ¿Qué le interesa? <span className="font-normal text-slate-400">(uno o varios)</span>
        </p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {INTERESES.map((n) => (
            <button key={n.clave} type="button" aria-pressed={intereses.includes(n.clave)} onClick={() => alternarInteres(n.clave)} className={chip(intereses.includes(n.clave))}>
              {n.etiqueta}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <div>
          <p className="text-sm font-semibold text-slate-800">Canal</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {CANALES.map((c) => (
              <button key={c.clave} type="button" aria-pressed={canal === c.clave} onClick={() => setCanal(c.clave)} className={chip(canal === c.clave)}>
                {c.etiqueta}
              </button>
            ))}
          </div>
        </div>
        {sedes.length > 0 && (
          <div>
            <p className="text-sm font-semibold text-slate-800">
              Sede <span className="font-normal text-slate-400">(opcional)</span>
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {sedes.map((s) => (
                <button key={s} type="button" aria-pressed={sede === s} onClick={() => setSede(sede === s ? "" : s)} className={chip(sede === s)}>
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 3. Qué sigue, quién y cuándo */}
      <div className="mt-4 grid gap-3 sm:grid-cols-[1.4fr_1fr]">
        <label className="block">
          <span className="text-sm font-semibold text-slate-800">Qué sigue</span>
          <input
            value={accion}
            onChange={(e) => {
              setAccion(e.target.value);
              setAccionTocada(true);
            }}
            maxLength={500}
            placeholder="Elige el interés y lo sugerimos"
            className={campo}
          />
        </label>
        <label className="block">
          <span className="text-sm font-semibold text-slate-800">Responsable</span>
          <select value={responsable ?? ""} onChange={(e) => setResponsable(e.target.value || null)} className={cn(campo, "bg-white")}>
            <option value="">Sin asignar</option>
            {equipo.map((m) => (
              <option key={m.documentId} value={m.documentId}>
                {m.nombre}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-sm font-semibold text-slate-800">Cuándo</span>
        {(
          [
            ["Hoy", 0],
            ["Mañana", 1],
            ["En 3 días", 3],
            ["En una semana", 7],
          ] as const
        ).map(([t, n]) => {
          const f = sumarDiasIso(hoy, n);
          return (
            <button key={t} type="button" aria-pressed={fecha === f} onClick={() => setFecha(f)} className={chip(fecha === f)}>
              {t}
            </button>
          );
        })}
        <button type="button" aria-pressed={fecha === null} onClick={() => setFecha(null)} className={chip(fecha === null)}>
          Sin fecha
        </button>
      </div>

      <details className="mt-3 text-sm">
        <summary className="cursor-pointer font-semibold text-slate-600">Agregar nota</summary>
        <label className="mt-2 block">
          <span className="sr-only">Nota</span>
          <input value={nota} onChange={(e) => setNota(e.target.value)} maxLength={500} placeholder="Sin datos clínicos" className={campo} />
        </label>
      </details>

      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={guardar}
          disabled={guardando}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-[#1f4fd8] px-5 font-semibold text-white shadow-[0_10px_24px_-12px_rgba(31,79,216,0.9)] transition hover:brightness-110 disabled:opacity-60"
        >
          {guardando && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
          {porCrear.length > 1 ? `Registrar ${porCrear.length} contactos` : "Registrar contacto"}
        </button>
        {yaExisten.length > 0 && porCrear.length > 0 && (
          <span className="text-xs text-slate-500">
            {yaExisten.length} se queda{yaExisten.length === 1 ? "" : "n"} en su caso: no se duplica{yaExisten.length === 1 ? "" : "n"}.
          </span>
        )}
        <Link href="/dashboard/operations/new" className="ml-auto text-xs font-semibold text-slate-500 hover:text-[#1f4fd8]">
          Alta completa (procedimiento, ciudad) →
        </Link>
      </div>
      <p className="mt-2 text-xs text-slate-400">Se guarda como caso nuevo. Todavía no hay registro de contacto sin caso.</p>
    </section>
  );
}
