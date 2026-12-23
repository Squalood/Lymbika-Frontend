"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Loader2, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { asignarAsistente, quitarAsistente } from "@/app/data/actions/configuracion-actions";
import type { CuentaAsistente } from "@/types/configuracion";
import { erroresPorCampo, schemaAsisteA, type FormAsisteA } from "../esquemas";
import { Campo, SelectNativo } from "./campos";

type Props = {
  asistentes: CuentaAsistente[];
  doctores: Array<{ documentId: string; nombre: string }>;
  roles: Array<{ id: number; nombre: string }>;
};

/**
 * «Asiste a» (23-dic-2026): p. ej. la enfermera de la farmacia que asiste al doctor. Ve y
 * captura solo las consultas y casos de ese doctor; sigue en el equipo con sus tareas.
 */
export default function SeccionAsistentes({ asistentes, doctores, roles }: Props) {
  const router = useRouter();
  const vacio: FormAsisteA = { email: "", doctor: "", rol: "" };
  const [f, setF] = useState<FormAsisteA>(vacio);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, startTransition] = useTransition();
  const cambiar = (k: keyof FormAsisteA, v: string) => setF((x) => ({ ...x, [k]: v }));
  const lista = doctores.map((d) => ({ ...d, nombre: d.nombre.trim() })).sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  function guardar() {
    const v = schemaAsisteA.safeParse(f);
    if (!v.success) return setErrores(erroresPorCampo(v.error));
    setErrores({});
    startTransition(async () => {
      const r = await asignarAsistente(f).catch(() => ({ ok: false as const, error: "No se pudo guardar. Intenta de nuevo." }));
      if (!r.ok) {
        if ("campos" in r && r.campos) setErrores(r.campos);
        return void toast.error(r.error);
      }
      if (r.aviso) toast.warning(r.aviso, { duration: 12000 });
      else toast.success("Listo. Pídele que recargue la página.");
      setF(vacio);
      router.refresh();
    });
  }

  function quitar(c: CuentaAsistente) {
    if (!c.email) return;
    startTransition(async () => {
      const r = await quitarAsistente(c.email!).catch(() => ({ ok: false as const, error: "No se pudo quitar. Intenta de nuevo." }));
      if (!r.ok) return void toast.error(r.error);
      toast.success(`${c.nombre || c.email} ya no asiste a ${c.asisteA.nombre.trim()}.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <h2 className="text-sm font-semibold">Asistentes de un doctor</h2>
      <p className="text-sm text-muted-foreground">
        Para quien apoya a un doctor en su consulta (por ejemplo, la enfermera de la farmacia): ve y captura solo las consultas y los casos de ese doctor, y
        sigue con sus tareas del equipo. No abre la práctica del doctor.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          guardar();
        }}
        noValidate
        className="space-y-4 rounded-xl border bg-muted/30 p-3 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo id="as-email" etiqueta="Correo de su cuenta" error={errores.email}>
            <Input id="as-email" type="email" autoComplete="off" autoCapitalize="none" value={f.email} onChange={(e) => cambiar("email", e.target.value)} maxLength={120} />
          </Campo>
          <Campo id="as-doctor" etiqueta="Asiste a" error={errores.doctor}>
            <SelectNativo id="as-doctor" value={f.doctor} onChange={(e) => cambiar("doctor", e.target.value)}>
              <option value="">Elige…</option>
              {lista.map((d) => (
                <option key={d.documentId} value={d.documentId}>
                  {d.nombre}
                </option>
              ))}
            </SelectNativo>
          </Campo>
          <Campo
            id="as-rol"
            etiqueta="Rol (opcional)"
            error={errores.rol}
            ayuda="Déjalo vacío si ya tiene un rol, como el del POS: cambiarlo le quitaría lo que ese rol le da.">
            <SelectNativo id="as-rol" value={f.rol} onChange={(e) => cambiar("rol", e.target.value)}>
              <option value="">Sin cambiar</option>
              {roles.map((r) => (
                <option key={r.id} value={String(r.id)}>
                  {r.nombre}
                </option>
              ))}
            </SelectNativo>
          </Campo>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={guardando}>
            {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <UserPlus className="mr-1 h-4 w-4" aria-hidden />}
            Guardar
          </Button>
        </div>
      </form>

      {asistentes.length === 0 ? (
        <p className="text-sm text-muted-foreground">Nadie asiste a un doctor todavía.</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {asistentes.map((c) => (
            <li key={c.documentId} className="flex flex-wrap items-center justify-between gap-2 p-3 text-sm">
              <div className="min-w-0">
                <p className="font-semibold">
                  {c.nombre || c.email} · asiste a {c.asisteA.nombre.trim()}
                </p>
                <p className="break-all text-muted-foreground">
                  {c.email ?? "sin correo"}
                  {c.rol && ` · ${c.rol}`}
                  {!c.activo && " · cuenta desactivada"}
                </p>
              </div>
              <Button type="button" size="sm" variant="outline" disabled={guardando || !c.email} onClick={() => quitar(c)}>
                Quitar
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
