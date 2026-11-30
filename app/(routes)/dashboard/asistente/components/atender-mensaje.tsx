"use client";

import { useState } from "react";
import { Loader2, MessageCircle, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { Entrante } from "@/types/agente";

/**
 * Atender un mensaje que llegó a la línea de WhatsApp de consultas. La persona
 * pega el mensaje (y, si lo tiene, el teléfono y el nombre del contacto); el
 * asistente lo clasifica y prepara la respuesta. Nadie le escribe al contacto
 * desde aquí: la respuesta se envía desde el WhatsApp de quien atiende.
 */

/** Mismos topes que el servicio (esquemaEntrante). */
const MAX_MENSAJE = 4000;

type Props = {
  ocupado: boolean;
  onAtender: (entrante: Entrante) => void;
  onCerrar: () => void;
};

export default function AtenderMensaje({ ocupado, onAtender, onCerrar }: Props) {
  const [mensaje, setMensaje] = useState("");
  const [telefono, setTelefono] = useState("");
  const [nombre, setNombre] = useState("");
  const digitos = telefono.replace(/\D/g, "");
  const telefonoInvalido = telefono.trim() !== "" && digitos.length < 10;

  return (
    <section aria-labelledby="titulo-atender" className="space-y-3 rounded-2xl border border-green-200 bg-background p-4 shadow-sm">
      <header className="flex items-center justify-between gap-2">
        <h2 id="titulo-atender" className="flex items-center gap-2 font-semibold">
          <MessageCircle className="h-5 w-5 text-green-700" aria-hidden />
          Atender mensaje de WhatsApp
        </h2>
        <Button type="button" variant="ghost" size="icon" onClick={onCerrar} aria-label="Cerrar">
          <X className="h-4 w-4" aria-hidden />
        </Button>
      </header>
      <p className="text-xs text-muted-foreground">
        Pega lo que escribió el contacto. Si pide consulta, te dejo 2 o 3 horarios reales listos para enviar. Si habla de síntomas, quejas o
        precios especiales, se pasa a una persona sin contestarle.
      </p>

      <label htmlFor="entrante-mensaje" className="sr-only">
        Mensaje del contacto
      </label>
      <Textarea
        id="entrante-mensaje"
        rows={4}
        value={mensaje}
        maxLength={MAX_MENSAJE}
        onChange={(e) => setMensaje(e.target.value)}
        placeholder="Ej.: Hola, ¿tienen consulta con médico general esta semana?"
      />

      <div className="grid gap-2 sm:grid-cols-2">
        <div className="space-y-1">
          <label htmlFor="entrante-telefono" className="text-xs text-muted-foreground">
            Teléfono del contacto (con lada)
          </label>
          <Input
            id="entrante-telefono"
            inputMode="tel"
            value={telefono}
            maxLength={30}
            onChange={(e) => setTelefono(e.target.value)}
            placeholder="656 123 4567"
            aria-invalid={telefonoInvalido}
          />
          {telefonoInvalido && <p className="text-xs text-red-700">Faltan dígitos: escribe los 10 con lada.</p>}
        </div>
        <div className="space-y-1">
          <label htmlFor="entrante-nombre" className="text-xs text-muted-foreground">
            Nombre (opcional)
          </label>
          <Input id="entrante-nombre" value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} placeholder="Como aparece en WhatsApp" />
        </div>
      </div>

      <Button
        type="button"
        size="lg"
        className="h-11 w-full bg-green-600 text-white hover:bg-green-700 sm:w-auto"
        disabled={ocupado || mensaje.trim().length < 2 || telefonoInvalido}
        onClick={() =>
          onAtender({
            mensaje: mensaje.trim(),
            ...(digitos.length >= 10 ? { telefono: telefono.trim() } : {}),
            ...(nombre.trim() ? { nombre: nombre.trim() } : {}),
          })
        }
      >
        {ocupado && <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden />}
        Atender mensaje
      </Button>
    </section>
  );
}
