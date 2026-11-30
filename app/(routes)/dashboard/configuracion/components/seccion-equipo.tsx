"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Check, Copy, KeyRound, Loader2, Lock, Pencil, Power, UserPlus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { altaPersona, cambiarActivo, guardarPersona } from "@/app/data/actions/configuracion-actions";
import type { PersonaEquipo } from "@/types/configuracion";
import {
  AREAS_EQUIPO,
  ETIQUETA_AREA,
  ETIQUETA_NIVEL,
  NIVELES_EQUIPO,
  erroresPorCampo,
  schemaAltaPersona,
  schemaEdicionPersona,
  type FormPersona,
} from "../esquemas";
import { Campo, SelectNativo } from "./campos";

const VACIO: FormPersona = {
  email: "",
  nombre: "",
  apellido: "",
  whatsapp: "",
  horasJornada: "8",
  bloqueInicio: "09:00",
  bloqueFin: "17:00",
  areas: [],
  nivel: "operativo",
  veConfidencial: false,
  rol: "",
};

const deFila = (p: PersonaEquipo): FormPersona => ({
  email: p.email ?? "",
  nombre: p.nombre,
  apellido: p.apellido,
  whatsapp: p.whatsapp ?? "",
  horasJornada: p.horasJornada == null ? "" : String(p.horasJornada),
  bloqueInicio: p.bloqueInicio ?? "",
  bloqueFin: p.bloqueFin ?? "",
  areas: p.areas,
  nivel: p.nivel ?? "operativo",
  veConfidencial: p.veConfidencial,
});

type PropsForm = {
  id: string;
  inicial: FormPersona;
  modo: "alta" | "edicion";
  roles: Array<{ id: number; nombre: string }>;
  documentId?: string;
  onListo: (r?: { contrasenaTemporal: string | null; creado: boolean; email: string }) => void;
  onCancelar: () => void;
};

function FormularioPersona({ id, inicial, modo, roles, documentId, onListo, onCancelar }: PropsForm) {
  const [f, setF] = useState<FormPersona>(inicial);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, startTransition] = useTransition();
  const cambiar = <K extends keyof FormPersona>(k: K, v: FormPersona[K]) => setF((x) => ({ ...x, [k]: v }));

  function enviar(e: React.FormEvent) {
    e.preventDefault();
    const v = (modo === "alta" ? schemaAltaPersona : schemaEdicionPersona).safeParse(f);
    if (!v.success) return setErrores(erroresPorCampo(v.error));
    setErrores({});
    startTransition(async () => {
      if (modo === "alta") {
        const r = await altaPersona(f).catch(() => ({ ok: false as const, error: "No se pudo dar de alta. Intenta de nuevo." }));
        if (!r.ok) {
          if ("campos" in r && r.campos) setErrores(r.campos);
          return void toast.error(r.error);
        }
        toast.success(r.creado ? "Usuario creado y agregado al equipo." : "Usuario existente agregado al equipo.");
        onListo({ contrasenaTemporal: r.contrasenaTemporal, creado: r.creado, email: f.email.trim().toLowerCase() });
      } else {
        const r = await guardarPersona(documentId!, f).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
        if (!r.ok) {
          if ("campos" in r && r.campos) setErrores(r.campos);
          return void toast.error(r.error);
        }
        toast.success("Cambios guardados.");
        onListo();
      }
    });
  }

  const err = (k: string) => errores[k];

  return (
    <form onSubmit={enviar} noValidate className="space-y-4 rounded-xl border bg-muted/30 p-3 sm:p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Campo id={`${id}-email`} etiqueta="Correo" error={err("email")} ayuda={modo === "alta" ? "Si ya tiene cuenta en lymbika.com, se usa esa." : undefined}>
          <Input id={`${id}-email`} type="email" autoComplete="off" value={f.email} onChange={(e) => cambiar("email", e.target.value)} maxLength={120} />
        </Campo>
        {modo === "alta" && roles.length > 1 && (
          <Campo id={`${id}-rol`} etiqueta="Rol del equipo" error={err("rol")}>
            <SelectNativo id={`${id}-rol`} value={f.rol ?? ""} onChange={(e) => cambiar("rol", e.target.value)}>
              <option value="">Elige…</option>
              {roles.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.nombre}
                </option>
              ))}
            </SelectNativo>
          </Campo>
        )}
        <Campo id={`${id}-nombre`} etiqueta="Nombre" error={err("nombre")}>
          <Input id={`${id}-nombre`} value={f.nombre} onChange={(e) => cambiar("nombre", e.target.value)} maxLength={60} />
        </Campo>
        <Campo id={`${id}-apellido`} etiqueta="Apellido" error={err("apellido")}>
          <Input id={`${id}-apellido`} value={f.apellido} onChange={(e) => cambiar("apellido", e.target.value)} maxLength={60} />
        </Campo>
        <Campo id={`${id}-wa`} etiqueta="WhatsApp (10 dígitos)" error={err("whatsapp")}>
          <Input id={`${id}-wa`} inputMode="tel" value={f.whatsapp} onChange={(e) => cambiar("whatsapp", e.target.value)} maxLength={20} placeholder="6561234567" />
        </Campo>
        <Campo id={`${id}-horas`} etiqueta="Horas de jornada" error={err("horasJornada")} ayuda="0 = no recibe tareas ni avisos de ritmo.">
          <Input id={`${id}-horas`} type="number" inputMode="decimal" min={0} max={12} step={0.5} value={f.horasJornada} onChange={(e) => cambiar("horasJornada", e.target.value)} />
        </Campo>
        <div className="grid grid-cols-2 gap-3 sm:col-span-2">
          <Campo id={`${id}-ini`} etiqueta="Entra" error={err("bloqueInicio")}>
            <Input id={`${id}-ini`} type="time" value={f.bloqueInicio} onChange={(e) => cambiar("bloqueInicio", e.target.value)} />
          </Campo>
          <Campo id={`${id}-fin`} etiqueta="Sale" error={err("bloqueFin")}>
            <Input id={`${id}-fin`} type="time" value={f.bloqueFin} onChange={(e) => cambiar("bloqueFin", e.target.value)} />
          </Campo>
        </div>
        <Campo id={`${id}-nivel`} etiqueta="Nivel" error={err("nivel")}>
          <SelectNativo id={`${id}-nivel`} value={f.nivel} onChange={(e) => cambiar("nivel", e.target.value)}>
            {NIVELES_EQUIPO.map((n) => (
              <option key={n} value={n}>
                {ETIQUETA_NIVEL[n]}
              </option>
            ))}
          </SelectNativo>
        </Campo>
        <div className="flex items-center gap-2 self-end pb-2">
          <Checkbox id={`${id}-conf`} checked={f.veConfidencial} onCheckedChange={(v) => cambiar("veConfidencial", v === true)} />
          <label htmlFor={`${id}-conf`} className="text-sm">
            Ve lo confidencial (pagos, facturas, administración)
          </label>
        </div>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Áreas</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {AREAS_EQUIPO.map((a) => (
            <label key={a} className="flex items-center gap-2 text-sm">
              <Checkbox
                checked={f.areas.includes(a)}
                onCheckedChange={(v) => cambiar("areas", v === true ? [...f.areas, a] : f.areas.filter((x) => x !== a))}
              />
              {ETIQUETA_AREA[a]}
            </label>
          ))}
        </div>
        {err("areas") && <p className="mt-1 text-xs font-medium text-red-700">{err("areas")}</p>}
      </fieldset>

      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onCancelar} disabled={guardando}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardando}>
          {guardando && <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden />}
          {modo === "alta" ? "Dar de alta" : "Guardar"}
        </Button>
      </div>
    </form>
  );
}

/** Se muestra una sola vez: Strapi no la guarda en claro ni la vuelve a mandar. */
function ContrasenaTemporal({ email, clave, onCerrar }: { email: string; clave: string; onCerrar: () => void }) {
  const [copiada, setCopiada] = useState(false);
  return (
    <div role="status" className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
      <p className="flex items-center gap-2 font-semibold">
        <KeyRound className="h-4 w-4" aria-hidden /> Contraseña temporal de {email}
      </p>
      <div className="flex items-center gap-2">
        <code className="min-w-0 flex-1 break-all rounded-md bg-white px-2 py-1.5 font-mono text-base ring-1 ring-amber-200">{clave}</code>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={() => {
            navigator.clipboard
              ?.writeText(clave)
              .then(() => setCopiada(true))
              .catch(() => toast.error("No se pudo copiar; selecciónala y cópiala a mano."));
          }}
        >
          {copiada ? <Check className="mr-1 h-4 w-4" aria-hidden /> : <Copy className="mr-1 h-4 w-4" aria-hidden />}
          {copiada ? "Copiada" : "Copiar"}
        </Button>
      </div>
      <p>No se vuelve a mostrar; compártela por un medio seguro y pide que la cambie al entrar.</p>
      <div className="flex justify-end">
        <Button type="button" size="sm" variant="ghost" onClick={onCerrar}>
          <X className="mr-1 h-4 w-4" aria-hidden /> Ya la guardé
        </Button>
      </div>
    </div>
  );
}

function Persona({ p, roles, editando, onEditar, onCerrar }: { p: PersonaEquipo; roles: PropsForm["roles"]; editando: boolean; onEditar: () => void; onCerrar: () => void }) {
  const router = useRouter();
  const [cambiando, startTransition] = useTransition();

  function alternarActivo() {
    startTransition(async () => {
      const r = await cambiarActivo(p.documentId, !p.activo).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      if (!r.ok) return void toast.error(r.error);
      toast.success(p.activo ? `${p.nombreCompleto} desactivado.` : `${p.nombreCompleto} activado.`);
      router.refresh();
    });
  }

  return (
    <li className={cn("space-y-3 rounded-xl border bg-background p-3", !p.activo && "opacity-70")}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="flex flex-wrap items-center gap-1.5 font-semibold">
            {p.nombreCompleto || p.email}
            {p.veConfidencial && <Lock className="h-3.5 w-3.5 text-slate-700" aria-label="Ve lo confidencial" />}
            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-xs font-medium ring-1",
                p.activo ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-slate-100 text-slate-700 ring-slate-200"
              )}
            >
              {p.activo ? "Activo" : "Inactivo"}
            </span>
          </p>
          <p className="break-all text-sm text-muted-foreground">{p.email ?? "sin correo"}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          {!editando && (
            <Button type="button" size="sm" variant="outline" onClick={onEditar}>
              <Pencil className="mr-1 h-4 w-4" aria-hidden /> Editar
            </Button>
          )}
          <Button type="button" size="sm" variant="outline" onClick={alternarActivo} disabled={cambiando} className={p.activo ? "text-red-700 hover:text-red-800" : "text-emerald-700"}>
            {cambiando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <Power className="mr-1 h-4 w-4" aria-hidden />}
            {p.activo ? "Desactivar" : "Activar"}
          </Button>
        </div>
      </div>
      <dl className="grid grid-cols-1 gap-x-4 gap-y-1 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted-foreground">WhatsApp</dt>
          <dd>{p.whatsapp ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Jornada</dt>
          <dd>
            {p.horasJornada ? `${p.horasJornada} h` : "sin jornada"}
            {p.bloqueInicio && p.bloqueFin && ` · ${p.bloqueInicio}–${p.bloqueFin}`}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Nivel</dt>
          <dd>
            {p.nivel ? ETIQUETA_NIVEL[p.nivel] ?? p.nivel : "—"}
            {p.rol && <span className="text-muted-foreground"> · {p.rol.nombre}</span>}
          </dd>
        </div>
      </dl>
      {p.areas.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Áreas">
          {p.areas.map((a) => (
            <li key={a} className="rounded-full bg-blue-50 px-2 py-0.5 text-xs font-medium text-blue-800 ring-1 ring-blue-200">
              {ETIQUETA_AREA[a] ?? a}
            </li>
          ))}
        </ul>
      )}
      {editando && (
        <FormularioPersona
          id={`ed-${p.documentId}`}
          inicial={deFila(p)}
          modo="edicion"
          roles={roles}
          documentId={p.documentId}
          onListo={() => {
            onCerrar();
            router.refresh();
          }}
          onCancelar={onCerrar}
        />
      )}
    </li>
  );
}

export default function SeccionEquipo({ equipo, roles }: { equipo: PersonaEquipo[]; roles: Array<{ id: number; nombre: string }> }) {
  const router = useRouter();
  const [alta, setAlta] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [clave, setClave] = useState<{ email: string; clave: string } | null>(null);
  const activos = equipo.filter((p) => p.activo).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground">
          {activos} activos de {equipo.length}. La jornada y las áreas deciden qué tareas recibe cada quien y cuándo se le avisa.
        </p>
        {!alta && (
          <Button type="button" size="sm" onClick={() => setAlta(true)}>
            <UserPlus className="mr-1 h-4 w-4" aria-hidden /> Dar de alta
          </Button>
        )}
      </div>

      {clave && <ContrasenaTemporal email={clave.email} clave={clave.clave} onCerrar={() => setClave(null)} />}

      {alta && (
        <FormularioPersona
          id="alta"
          inicial={{ ...VACIO, rol: roles.length === 1 ? String(roles[0].id) : "" }}
          modo="alta"
          roles={roles}
          onListo={(r) => {
            setAlta(false);
            if (r?.contrasenaTemporal) setClave({ email: r.email, clave: r.contrasenaTemporal });
            router.refresh();
          }}
          onCancelar={() => setAlta(false)}
        />
      )}

      {roles.length === 0 && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Ningún rol tiene permiso para ver casos: en el admin de Strapi, Users &amp; Permissions, habilita «case › find» al rol del equipo.
        </p>
      )}

      <ul className="space-y-3">
        {equipo.map((p) => (
          <Persona
            key={p.documentId}
            p={p}
            roles={roles}
            editando={editando === p.documentId}
            onEditar={() => setEditando(p.documentId)}
            onCerrar={() => setEditando(null)}
          />
        ))}
      </ul>
    </div>
  );
}
