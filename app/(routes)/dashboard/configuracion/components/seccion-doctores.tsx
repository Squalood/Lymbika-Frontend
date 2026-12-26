"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CheckCircle2, Loader2, UserCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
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
  /** Cuenta sin correo confirmado: dirección decide si el correo es del doctor antes de ligarla. */
  const [porConfirmar, setPorConfirmar] = useState<{ datos: FormDoctor; texto: string; email: string; doctor: string } | null>(null);
  const cambiar = (k: keyof FormDoctor, v: string) => setF((x) => ({ ...x, [k]: v }));

  const conCuenta = new Set(cuentas.map((c) => c.doctor.documentId));
  const libres = doctores
    .filter((d) => !conCuenta.has(d.documentId))
    .map((d) => ({ ...d, nombre: d.nombre.trim() }))
    .sort((a, b) => a.nombre.localeCompare(b.nombre, "es"));

  /** Lo que le falta según el servidor; respaldo para un backend anterior que aún no lo manda. */
  const faltanDe = (c: CuentaDoctor): FaltanteAcceso[] =>
    (c.faltan ?? (c.activo && c.email && !roles.some((r) => r.nombre === c.rol) ? [{ clave: "rol" as const, texto: "Falta darle el rol de los doctores." }] : []))
      // El backend nombra el botón anterior («Terminar de activar»); aquí el botón es «Activar».
      .map((x) => ({ ...x, texto: x.texto.replace("«Terminar de activar»", "«Activar»") }));

  function activar(datos: FormDoctor, confirmarCorreo = false) {
    const v = schemaActivarDoctor.safeParse(datos);
    if (!v.success) return setErrores(erroresPorCampo(v.error));
    setErrores({});
    startTransition(async () => {
      const r = await activarDoctor(datos, confirmarCorreo).catch(() => ({ ok: false as const, error: "No se pudo activar. Intenta de nuevo." }));
      setPorConfirmar(null);
      if (!r.ok) {
        if ("campos" in r && r.campos) setErrores(r.campos);
        return void toast.error(r.error);
      }
      // No se escribió nada: falta que dirección confirme que el correo es del doctor.
      if (r.pregunta) return setPorConfirmar({ datos, ...r.pregunta });
      setResultado({ email: datos.email.trim().toLowerCase(), listo: r.listo, faltan: r.faltan });
      if (r.listo) toast.success("Listo, ya puede entrar. Pídele que recargue la página.");
      else toast.warning("Quedó ligado, pero todavía no puede entrar: revisa lo que falta.");
      setF(vacio);
      router.refresh();
    });
  }

  const pendientes = cuentas.filter((c) => !(c.puedeEntrar ?? faltanDe(c).length === 0));
  const listos = cuentas.filter((c) => !pendientes.includes(c));
  /** El rol de los doctores ya existe: no se pregunta (26-dic-2026, Dr. Parra). */
  const mostrarRol = !rolInicial || Boolean(errores.rol);
  const rolNombre = roles.find((r) => r.id === rolInicial)?.nombre;

  return (
    <div className="space-y-5">
      {resultado && (
        <div
          role="status"
          className={`rounded-xl border p-3 text-sm ${resultado.listo ? "border-emerald-200 bg-emerald-50 text-emerald-950" : "border-amber-200 bg-amber-50 text-amber-950"}`}>
          {resultado.listo ? (
            <p className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> Listo, ya puede entrar ({resultado.email}).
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

      {/* Lo que pide acción va primero: doctores ligados que todavía no pueden entrar. */}
      {pendientes.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold">Todavía no pueden entrar ({pendientes.length})</h2>
          <ul className="space-y-2">
            {pendientes.map((c) => (
              <li key={c.documentId} className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-1">
                    <p className="text-base font-semibold">{c.doctor.nombre}</p>
                    <p className="text-xs text-amber-900/80 [overflow-wrap:anywhere]">{c.email ?? "sin correo"}</p>
                    <ul className="list-disc space-y-1 pl-5">
                      {faltanDe(c).map((x) => <li key={x.clave}>{x.texto}</li>)}
                    </ul>
                  </div>
                  {c.email && (
                    <Button
                      type="button"
                      className="w-full shrink-0 sm:w-auto"
                      disabled={guardando}
                      onClick={() => activar({ email: c.email ?? "", doctor: c.doctor.documentId, rol: rolInicial ? String(rolInicial) : f.rol })}>
                      {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <UserCheck className="mr-1 h-4 w-4" aria-hidden />}
                      Activar
                    </Button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="space-y-2">
        <h2 className="text-sm font-semibold">Pueden entrar ({listos.length})</h2>
        {listos.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay ninguno.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {listos.map((c) => (
              <li key={c.documentId} className="p-3 text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold">{c.doctor.nombre}</p>
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-bold text-emerald-900">Puede entrar</span>
                </div>
                <p className="break-words text-muted-foreground [overflow-wrap:anywhere]">
                  {c.email ?? "sin correo"}
                  {c.rol && ` · ${c.rol}`}
                  {!c.activo && " · cuenta desactivada"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <details className="group rounded-xl border bg-muted/30" open={Object.keys(errores).length > 0 || undefined}>
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 px-3 text-sm font-semibold sm:px-4">
          Activar a otro doctor
          <span aria-hidden className="text-muted-foreground transition group-open:rotate-180">⌄</span>
        </summary>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            activar(f);
          }}
          noValidate
          className="space-y-4 border-t p-3 sm:p-4">
          <p className="text-sm text-muted-foreground">
            El doctor se registra en lymbika.com y aquí ligas su cuenta a su ficha. Entra a su espacio y ve solo sus casos.
            {!mostrarRol && rolNombre && ` Recibe el rol de los demás doctores (${rolNombre}).`}
          </p>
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
            {mostrarRol && (
              <Campo id="doc-rol" etiqueta="Rol" error={errores.rol}>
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
            <Button type="submit" disabled={guardando} className="w-full sm:w-auto">
              {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <UserCheck className="mr-1 h-4 w-4" aria-hidden />}
              Activar
            </Button>
          </div>
        </form>
      </details>

      <Dialog open={porConfirmar !== null} onOpenChange={(abierto) => !abierto && !guardando && setPorConfirmar(null)}>
        <DialogContent className="max-w-[calc(100vw-2rem)] rounded-xl sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{porConfirmar?.texto}</DialogTitle>
            <DialogDescription asChild>
              <div className="space-y-2 text-left text-sm text-muted-foreground">
                <p>
                  <span className="font-semibold text-foreground [overflow-wrap:anywhere]">{porConfirmar?.email}</span> todavía no confirma su correo.
                  {porConfirmar?.doctor && <> Si es de {porConfirmar.doctor}, al activarlo verá sus pacientes.</>}
                </p>
                <p>Queda en la bitácora que tú lo confirmaste.</p>
              </div>
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button type="button" variant="outline" disabled={guardando} onClick={() => setPorConfirmar(null)}>
              Cancelar
            </Button>
            <Button type="button" disabled={guardando} onClick={() => porConfirmar && activar(porConfirmar.datos, true)}>
              {guardando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" aria-hidden /> : <UserCheck className="mr-1 h-4 w-4" aria-hidden />}
              Sí, es del doctor
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
