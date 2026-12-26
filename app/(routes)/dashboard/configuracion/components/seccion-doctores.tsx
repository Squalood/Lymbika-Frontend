"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Loader2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { activarDoctor } from "@/app/data/actions/configuracion-actions";
import type { CuentaDoctor, FaltanteAcceso } from "@/types/configuracion";
import { erroresPorCampo, schemaActivarDoctor, type FormDoctor } from "../esquemas";
import { Campo, SelectNativo } from "./campos";

type Props = {
  cuentas: CuentaDoctor[];
  doctores: Array<{ documentId: string; nombre: string }>;
  roles: Array<{ id: number; nombre: string }>;
  rolDoctor: number | null;
};

/**
 * Activar a un doctor: su cuenta de lymbika.com queda ligada a su ficha y con
 * rol, juntas. Darle solo el rol (pestaña Equipo) no lo hace doctor y además
 * le mostraría los casos de todos.
 */
export default function SeccionDoctores({ cuentas, doctores, roles, rolDoctor }: Props) {
  const router = useRouter();
  const rolInicial = rolDoctor ?? (roles.length === 1 ? roles[0].id : null);
  const vacio: FormDoctor = { email: "", doctor: "", rol: rolInicial ? String(rolInicial) : "" };
  const [f, setF] = useState<FormDoctor>(vacio);
  const [errores, setErrores] = useState<Record<string, string>>({});
  const [guardando, startTransition] = useTransition();
  /** Lo que respondió el servidor al último «Activar»: «Listo» o qué falta (no se da por hecho). */
  const [resultado, setResultado] = useState<{ email: string; listo: boolean; faltan: FaltanteAcceso[] } | null>(null);
  const cambiar = (k: keyof FormDoctor, v: string) => setF((x) => ({ ...x, [k]: v }));

  const conCuenta = new Set(cuentas.map((c) => c.doctor.documentId));
  const libres = doctores
    .filter((d) => !conCuenta.has(d.documentId))
    .map((d) => ({ ...d, nombre: d.nombre.trim() }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  /** Lo que le falta según el servidor; respaldo para un backend anterior que aún no lo manda. */
  const faltanDe = (c: CuentaDoctor): FaltanteAcceso[] =>
    c.faltan ?? (c.activo && c.email && !roles.some((r) => r.nombre === c.rol) ? [{ clave: "rol", texto: "Falta darle el rol: todavía no puede entrar." }] : []);
  /** Lo que se arregla desde aquí volviendo a activar (rol del equipo). Lo demás se hace en el admin. */
  const seArreglaAqui = (f: FaltanteAcceso[]) => f.some((x) => x.clave === "rol" || x.clave === "ficha");

  function activar(datos: FormDoctor) {
    const v = schemaActivarDoctor.safeParse(datos);
    if (!v.success) return setErrores(erroresPorCampo(v.error));
    setErrores({});
    startTransition(async () => {
      const r = await activarDoctor(datos).catch(() => ({ ok: false as const, error: "No se pudo activar. Intenta de nuevo." }));
      if (!r.ok) {
        if ("campos" in r && r.campos) setErrores(r.campos);
        return void toast.error(r.error);
      }
      setResultado({ email: datos.email.trim().toLowerCase(), listo: r.listo, faltan: r.faltan });
      if (r.listo) toast.success("Listo, ya puede entrar. Pídele que recargue la página.");
      else toast.warning("Quedó ligado, pero todavía no puede entrar: revisa lo que falta.");
      setF(vacio);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        El doctor se registra en lymbika.com y aquí ligas su cuenta a su ficha. Entra a su Consultorio y ve solo sus casos.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          activar(f);
        }}
        noValidate
        className="space-y-4 rounded-xl border bg-muted/30 p-3 sm:p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Campo id="doc-email" etiqueta="Correo con el que se registró" error={errores.email}>
            <Input id="doc-email" type="email" autoComplete="off" autoCapitalize="none" value={f.email} onChange={(e) => cambiar("email", e.target.value)} maxLength={120} />
          </Campo>
          <Campo id="doc-ficha" etiqueta="Su ficha de doctor" error={errores.doctor} ayuda="Solo salen las publicadas que aún no tienen cuenta.">
            <SelectNativo id="doc-ficha" value={f.doctor} onChange={(e) => cambiar("doctor", e.target.value)}>
              <option value="">Elige…</option>
              {libres.map((d) => (
                <option key={d.documentId} value={d.documentId}>
                  {d.nombre}
                </option>
              ))}
            </SelectNativo>
          </Campo>
          {(roles.length !== 1 || errores.rol) && (
            <Campo id="doc-rol" etiqueta="Rol" error={errores.rol} ayuda={rolDoctor ? "Ya está elegido el que usan los demás doctores." : undefined}>
              <SelectNativo id="doc-rol" value={f.rol} onChange={(e) => cambiar("rol", e.target.value)}>
                <option value="">Elige…</option>
                {roles.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.nombre}
                  </option>
                ))}
              </SelectNativo>
            </Campo>
          )}
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={guardando}>
            {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <UserCheck className="mr-1 h-4 w-4" aria-hidden />}
            Activar doctor
          </Button>
        </div>
      </form>

      {resultado && (
        <div
          role="status"
          className={`rounded-xl border p-3 text-sm ${resultado.listo ? "border-emerald-200 bg-emerald-50 text-emerald-950" : "border-amber-200 bg-amber-50 text-amber-950"}`}>
          {resultado.listo ? (
            <p className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4" aria-hidden /> Listo, ya puede entrar ({resultado.email}).
            </p>
          ) : (
            <>
              <p className="font-semibold">Quedó ligado a su ficha, pero todavía no puede entrar ({resultado.email}). Falta:</p>
              <ul className="mt-1 list-disc space-y-1 pl-5">
                {resultado.faltan.map((x) => <li key={x.clave}>{x.texto}</li>)}
              </ul>
            </>
          )}
        </div>
      )}

      <h2 className="text-sm font-semibold">Doctores con cuenta ({cuentas.length})</h2>
      {cuentas.length === 0 ? (
        <p className="text-sm text-muted-foreground">Todavía no hay ninguno.</p>
      ) : (
        <ul className="divide-y rounded-xl border">
          {cuentas.map((c) => {
            const faltan = faltanDe(c);
            const puede = c.puedeEntrar ?? faltan.length === 0;
            return (
            <li key={c.documentId} className="p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{c.doctor.nombre}</p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${puede ? "bg-emerald-100 text-emerald-900" : "bg-amber-100 text-amber-900"}`}>
                  {puede ? "Puede entrar" : "No puede entrar"}
                </span>
              </div>
              <p className="break-all text-muted-foreground">
                {c.email ?? "sin correo"}
                {c.rol && ` · ${c.rol}`}
                {!c.activo && " · cuenta desactivada"}
              </p>
              {!puede && faltan.length > 0 && (
                <div className="mt-2 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-amber-950">
                  <p className="font-semibold">Falta:</p>
                  <ul className="list-disc space-y-1 pl-5">
                    {faltan.map((x) => <li key={x.clave}>{x.texto}</li>)}
                  </ul>
                  {c.email && seArreglaAqui(faltan) && (
                    <Button type="button" size="sm" disabled={guardando} onClick={() => activar({ email: c.email ?? "", doctor: c.doctor.documentId, rol: f.rol })}>
                      {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <UserCheck className="mr-1 h-4 w-4" aria-hidden />}
                      Terminar de activar
                    </Button>
                  )}
                </div>
              )}
            </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
