"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  apartarCita,
  erroresCita,
  partesFecha,
  pedirDisponibilidad,
  type CampoCita,
  type Disponibilidad,
  type Respuesta,
} from "@/lib/citas";
import { hora12 } from "@/lib/doctor-perfil";
import { cn } from "@/lib/utils";
import type { DatosCita } from "./boton-cita";
import { BOTON_BORDE, BOTON_LIMA } from "./estilos";

type Props = { cita: DatosCita; motivo?: string | null; whatsapp: string; onApartada: (token: string) => Promise<void>; /** Si ya tiene una cita y está apartando otra. */ onVolver?: () => void };

const CAMPOS: CampoCita[] = ["nombre", "telefono", "correo", "consentimiento"];
const opcion = (activa: boolean) =>
  cn("rounded-2xl border transition", activa ? "border-navy bg-navy text-white" : "bg-white text-navy hover:border-primary");

/** Horas libres reales y datos del paciente. La cita queda "apartada" hasta que el equipo la confirma. */
export default function CitaHorario({ cita, motivo, whatsapp, onApartada, onVolver }: Props) {
  const id = useId();
  const lista = useRef<HTMLDivElement>(null);
  const [consulta, setConsulta] = useState(0);
  // null = cargando. Sin la caché de `useSharedResource`: las horas cambian al momento.
  const [respuesta, setRespuesta] = useState<Respuesta<Disponibilidad> | null>(null);
  const [fecha, setFecha] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [paraQuien, setParaQuien] = useState<"mi" | "familiar">("mi");
  const [form, setForm] = useState({ nombre: "", telefono: "", correo: "", motivo: motivo?.trim() ?? "", consentimiento: false });
  const [tocados, setTocados] = useState<CampoCita[]>([]);
  const [faltaHora, setFaltaHora] = useState(false);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    let vigente = true;
    pedirDisponibilidad(cita.slug).then((r) => vigente && setRespuesta(r));
    return () => {
      vigente = false;
    };
  }, [cita.slug, consulta]);

  const recargar = () => {
    setRespuesta(null);
    setConsulta((n) => n + 1);
  };

  const disponible = respuesta?.ok && respuesta.datos.enLinea ? respuesta.datos : null;
  if (respuesta && !disponible?.dias.length) {
    return (
      <Aviso
        texto={
          !respuesta.ok
            ? "No pudimos cargar los horarios. Intenta de nuevo o escríbenos."
            : disponible
              ? "No hay horarios libres en los próximos días. Escríbenos y buscamos uno."
              : "La agenda en línea no está disponible por ahora. Escríbenos y te damos cita."
        }
      >
        {!respuesta.ok && (
          <Button className={BOTON_BORDE} onClick={recargar}>
            Intentar de nuevo
          </Button>
        )}
        <Button asChild className={BOTON_LIMA}>
          <a href={whatsapp} target="_blank" rel="noopener noreferrer">
            Agendar por WhatsApp
          </a>
        </Button>
      </Aviso>
    );
  }

  // Sin día mientras cargan las horas: el formulario ya se puede llenar.
  const dia = disponible?.dias.find((d) => d.fecha === fecha) ?? disponible?.dias[0];
  const errores = erroresCita(form);
  const error = (campo: CampoCita) => (tocados.includes(campo) ? errores[campo] : undefined);
  const tocar = (campo: CampoCita) => setTocados((t) => (t.includes(campo) ? t : [...t, campo]));
  // Mueve solo el formulario: scrollIntoView también movería el Drawer. El horario está hasta arriba.
  const irAHorario = () => lista.current?.scrollTo({ top: 0, behavior: "smooth" });
  /** Lo que comparten los tres campos de texto con validación. */
  const campo = (nombre: "nombre" | "telefono" | "correo") => ({
    id: `${id}-${nombre}`,
    value: form[nombre],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [nombre]: e.target.value }),
    onBlur: () => tocar(nombre),
    "aria-invalid": !!error(nombre),
    "aria-describedby": error(nombre) ? `${id}-${nombre}-error` : undefined,
    className: "h-12 rounded-xl text-base",
  });

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (enviando || !dia) return;
    if (!hora) {
      setFaltaHora(true);
      irAHorario();
      return;
    }
    const primero = CAMPOS.find((c) => errores[c]);
    if (primero) {
      setTocados(CAMPOS);
      document.getElementById(`${id}-${primero}`)?.focus();
      return;
    }
    setEnviando(true);
    const r = await apartarCita({
      doctor: cita.slug,
      fecha: dia.fecha,
      hora,
      paraQuien,
      nombre: form.nombre.trim(),
      telefono: form.telefono.trim(),
      correo: form.correo.trim() || undefined,
      motivo: form.motivo.trim() || undefined,
      consentimiento: form.consentimiento,
    });
    // Sigue «apartando» hasta cambiar de pantalla: un segundo toque apartaría otra hora.
    if (r.ok) return onApartada(r.datos.token);
    setEnviando(false);
    toast.error(r.mensaje);
    if (r.estado === 409) {
      // Otra persona ganó la hora: se piden de nuevo sin quitar lo escrito ni el día.
      setFecha(dia.fecha);
      setHora(null);
      const nueva = await pedirDisponibilidad(cita.slug);
      if (nueva.ok) setRespuesta(nueva);
      irAHorario();
    }
  };

  return (
    <form onSubmit={enviar} noValidate className="flex min-h-0 flex-1 flex-col">
      <div ref={lista} className="grid min-h-0 flex-1 content-start gap-x-8 gap-y-6 overflow-y-auto p-5 sm:p-6 md:grid-cols-2">
        <div className="min-w-0 space-y-6">
          {onVolver && (
            <button type="button" onClick={onVolver} className="flex items-center gap-1 text-sm font-semibold text-primary hover:underline">
              <ArrowLeft className="h-4 w-4" aria-hidden /> Volver a tu cita
            </button>
          )}
          <fieldset>
            <legend className="mb-2 text-sm font-bold text-navy">¿Para quién es la cita?</legend>
            <div className="grid grid-cols-2 gap-2">
              {(["mi", "familiar"] as const).map((p) => (
                <button key={p} type="button" aria-pressed={paraQuien === p} onClick={() => setParaQuien(p)} className={cn("px-3 py-2.5 text-sm font-semibold", opcion(paraQuien === p))}>
                  {p === "mi" ? "Para mí" : "Para un familiar"}
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="min-w-0">
            <legend className="mb-2 text-sm font-bold text-navy">Elige día y hora</legend>
            {!disponible || !dia ? (
              <HorarioSkeleton />
            ) : (
              <>
                <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-2 sm:-mx-6 sm:px-6 md:mx-0 md:px-0">
                  {disponible.dias.map((d) => {
                    const f = partesFecha(d.fecha);
                    const activo = d.fecha === dia.fecha;
                    return (
                      <button
                        key={d.fecha}
                        type="button"
                        aria-pressed={activo}
                        aria-label={f.largo}
                        onClick={() => {
                          setFecha(d.fecha);
                          setHora(null);
                        }}
                        className={cn("flex w-16 shrink-0 flex-col items-center py-2", opcion(activo))}
                      >
                        <span className="text-xs font-semibold uppercase">{f.dia}</span>
                        <span className="text-xl font-extrabold leading-tight">{f.numero}</span>
                        <span className="text-xs">{f.mes}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2 grid grid-cols-3 gap-2">
                  {dia.horas.map((h) => (
                    <button
                      key={h}
                      type="button"
                      aria-pressed={h === hora}
                      onClick={() => {
                        setFecha(dia.fecha);
                        setHora(h);
                        setFaltaHora(false);
                      }}
                      className={cn("py-2.5 text-sm font-semibold", opcion(h === hora))}
                    >
                      {hora12(h)}
                    </button>
                  ))}
                </div>
              </>
            )}
            {faltaHora && <p role="alert" className="mt-2 text-sm font-semibold text-destructive">Elige la hora de tu cita.</p>}
            <p className="mt-3 text-sm text-muted-foreground">
              {disponible && `Consulta de ${disponible.duracion} min. `}Al apartar, el equipo revisa la agenda y te confirma por WhatsApp.
            </p>
          </fieldset>
        </div>

        <div className="min-w-0 space-y-4">
          <Campo id={`${id}-nombre`} etiqueta="Nombre del paciente" error={error("nombre")}>
            <Input {...campo("nombre")} autoComplete="name" placeholder="Nombre y apellido" maxLength={80} />
          </Campo>
          <Campo id={`${id}-telefono`} etiqueta="Tu WhatsApp" error={error("telefono")}>
            <Input {...campo("telefono")} type="tel" autoComplete="tel" placeholder="656 000 0000" maxLength={20} />
          </Campo>
          <Campo id={`${id}-correo`} etiqueta="Correo (opcional)" error={error("correo")}>
            <Input {...campo("correo")} type="email" autoComplete="email" placeholder="tu@correo.com" maxLength={120} />
          </Campo>
          <Campo id={`${id}-motivo`} etiqueta="¿Qué está pasando? (opcional)">
            <Textarea
              id={`${id}-motivo`}
              rows={2}
              maxLength={500}
              value={form.motivo}
              onChange={(e) => setForm({ ...form, motivo: e.target.value })}
              className="rounded-xl text-base"
            />
          </Campo>
          <div>
            <div className="flex items-start gap-3">
              <Checkbox
                id={`${id}-consentimiento`}
                checked={form.consentimiento}
                onCheckedChange={(v) => {
                  setForm({ ...form, consentimiento: v === true });
                  tocar("consentimiento");
                }}
                aria-invalid={!!error("consentimiento")}
                aria-describedby={error("consentimiento") ? `${id}-consentimiento-error` : undefined}
                className="mt-0.5 h-5 w-5"
              />
              <p className="text-sm text-muted-foreground">
                <label htmlFor={`${id}-consentimiento`}>
                  Autorizo que el equipo de {cita.nombre} y Lymbika usen esta información para coordinar mi atención.
                </label>{" "}
                <Link href="/privacidad" target="_blank" className="font-semibold text-primary underline">
                  Aviso de privacidad
                </Link>
              </p>
            </div>
            <MensajeError id={`${id}-consentimiento`} texto={error("consentimiento")} />
          </div>
        </div>
      </div>

      <footer className="shrink-0 border-t bg-white px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 text-center sm:px-6">
        <Button type="submit" disabled={enviando || !dia} className={cn("w-full", BOTON_LIMA)}>
          {enviando ? "Apartando tu cita…" : dia && hora ? `Apartar ${partesFecha(dia.fecha).largo}, ${hora12(hora)}` : "Elige día y hora"}
        </Button>
        <p className="mt-1.5 text-xs text-muted-foreground">Te confirmamos por WhatsApp · Sin pago en línea</p>
      </footer>
    </form>
  );
}

/** Mismas medidas que los días y las horas, para que nada se mueva al cargar. */
function HorarioSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Buscando horarios libres…</span>
      <div className="flex gap-2 overflow-hidden pb-2">
        {Array.from({ length: 5 }, (_, i) => (
          <Skeleton key={i} className="h-[76px] w-16 shrink-0 rounded-2xl" />
        ))}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {Array.from({ length: 10 }, (_, i) => (
          <Skeleton key={i} className="h-[42px] rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

/** Mensaje centrado para error o sin horas. */
export function Aviso({ texto, children }: { texto: string; children?: ReactNode }) {
  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-5 px-6 py-16 text-center">
      <p className="max-w-sm text-muted-foreground">{texto}</p>
      {children && <div className="flex flex-col gap-2 sm:flex-row">{children}</div>}
    </div>
  );
}

function Campo({ id, etiqueta, error, children }: { id: string; etiqueta: string; error?: string; children: ReactNode }) {
  return (
    <div>
      <Label htmlFor={id} className="mb-1.5 block font-bold text-navy">
        {etiqueta}
      </Label>
      {children}
      <MensajeError id={id} texto={error} />
    </div>
  );
}

const MensajeError = ({ id, texto }: { id: string; texto?: string }) =>
  texto ? (
    <p id={`${id}-error`} className="mt-1.5 text-sm font-semibold text-destructive">
      {texto}
    </p>
  ) : null;
