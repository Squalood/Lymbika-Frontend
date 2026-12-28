"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Drawer, DrawerClose, DrawerContent, DrawerDescription, DrawerTitle } from "@/components/ui/drawer";
import { vincularCita } from "@/app/data/actions/citas-actions";
import {
  cargarCitasGuardadas,
  guardarTokenCita,
  leerTokensCita,
  olvidarTokenCita,
  type CitaGuardada,
  type PaseCita,
  type Respuesta,
} from "@/lib/citas";
import type { DatosCita } from "./boton-cita";
import CitaHorario, { Aviso } from "./cita-horario";
import CitaPase, { PaseSkeleton } from "./cita-pase";
import { BOTON_BORDE, BOTON_LIMA } from "./estilos";

type Props = {
  cita: DatosCita;
  motivo?: string | null;
  /** Enlace de WhatsApp para cuando no hay horas o falla la conexión. */
  whatsapp: string;
  /** Celular: Drawer que sube desde abajo. Escritorio: Dialog. */
  celular: boolean;
  onCerrar: () => void;
};

const TITULO = "text-lg font-bold leading-tight text-navy";

/**
 * Agendador en un Dialog (en celular, un Drawer), con las dos pantallas de la landing propia del doctor: elegir horario y
 * pase de la cita. Se monta al abrirse; si en este teléfono ya hay una cita con el doctor, abre en
 * su pase.
 */
export default function CitaDialog({ cita, motivo, whatsapp, celular, onCerrar }: Props) {
  // Fijo mientras está abierto: girar el teléfono cambiaría de contenedor y borraría lo escrito.
  const [enDrawer] = useState(celular);
  const [abierto, setAbierto] = useState(true);

  // Esconde los botones flotantes mientras se agenda.
  useEffect(() => {
    document.body.classList.add("booking-open");
    return () => document.body.classList.remove("booking-open");
  }, []);

  // Lo guardado en el teléfono; null = cargando. Sin nada guardado abre directo en el horario.
  const [citas, setCitas] = useState<Respuesta<CitaGuardada[]> | null>(() =>
    leerTokensCita(cita.slug).length ? null : { ok: true, datos: [] }
  );
  const [elegida, setElegida] = useState<string | null>(null);
  const [otra, setOtra] = useState(false);

  useEffect(() => {
    if (citas) return;
    let vigente = true;
    cargarCitasGuardadas(cita.slug).then((r) => vigente && setCitas(r));
    return () => {
      vigente = false;
    };
  }, [citas, cita.slug]);

  const lista = citas?.ok ? citas.datos : [];
  const enHorario = otra || (citas?.ok === true && !lista.length);
  const actual = lista.find((c) => c.token === elegida) ?? lista[0];

  const apartada = async (token: string) => {
    guardarTokenCita(cita.slug, token);
    // Con sesión queda en su cuenta; si falla, la cita ya está apartada y el pase ofrece guardarla.
    if (cita.sesion) await vincularCita(token);
    setElegida(token);
    setOtra(false);
    setCitas(null);
  };
  const cancelada = (pase: PaseCita) => {
    // Se ve cancelada mientras siga abierto; la próxima vez ya no aparece.
    olvidarTokenCita(cita.slug, actual.token);
    setElegida(actual.token);
    setCitas({ ok: true, datos: lista.map((c) => (c.token === actual.token ? { ...c, pase } : c)) });
  };

  const titulo = enHorario ? "Solicitar cita" : lista.length > 1 ? "Tus citas" : "Tu cita";
  const detalle = [cita.nombre, cita.precio].filter(Boolean).join(" · ");
  const foto = cita.foto && (
    <Image src={cita.foto} alt="" width={100} height={100} className="h-12 w-12 shrink-0 rounded-full border-2 border-[#c8f031] object-cover" />
  );
  const pantalla = enHorario ? (
    <CitaHorario cita={cita} motivo={motivo} whatsapp={whatsapp} onApartada={apartada} onVolver={otra ? () => setOtra(false) : undefined} />
  ) : !citas ? (
    <PaseSkeleton />
  ) : !citas.ok ? (
    <Aviso texto={citas.mensaje}>
      <Button className={BOTON_LIMA} onClick={() => setCitas(null)}>
        Intentar de nuevo
      </Button>
      <Button className={BOTON_BORDE} onClick={() => setOtra(true)}>
        Apartar otra cita
      </Button>
    </Aviso>
  ) : (
    <CitaPase
      key={actual.token}
      token={actual.token}
      pase={actual.pase}
      cita={cita}
      citas={lista}
      onElegir={setElegida}
      onCancelada={cancelada}
      onEnCuenta={() => setCitas({ ok: true, datos: lista.map((c) => (c.token === actual.token ? { ...c, pase: { ...c.pase, enCuenta: true } } : c)) })}
      onOtra={() => setOtra(true)}
    />
  );

  if (enDrawer) {
    return (
      <Drawer open={abierto} onOpenChange={setAbierto} onAnimationEnd={(sigue) => !sigue && onCerrar()} shouldScaleBackground={false}>
        <DrawerContent className="h-[92dvh] rounded-t-3xl">
          <header className="flex shrink-0 items-center gap-3 border-b px-5 pb-3 pt-2">
            {foto}
            <div className="min-w-0 flex-1">
              <DrawerTitle className={TITULO}>{titulo}</DrawerTitle>
              <DrawerDescription className="truncate">{detalle}</DrawerDescription>
            </div>
            <DrawerClose aria-label="Cerrar" className="-mr-2 shrink-0 rounded-full p-2 text-muted-foreground">
              <X className="h-5 w-5" aria-hidden />
            </DrawerClose>
          </header>
          {/* Se cierra deslizando solo desde el encabezado: arrastrar el formulario o los días no
              debe cerrarlo y borrar lo escrito. */}
          <div data-vaul-no-drag className="flex min-h-0 flex-1 flex-col">
            {pantalla}
          </div>
        </DrawerContent>
      </Drawer>
    );
  }

  return (
    <Dialog open onOpenChange={(sigue) => !sigue && onCerrar()}>
      <DialogContent className="flex max-h-[92dvh] max-w-3xl flex-col gap-0 overflow-hidden border-0 p-0 sm:rounded-3xl">
        <header className="flex shrink-0 items-center gap-3 border-b py-3 pl-5 pr-12">
          {foto}
          <div className="min-w-0">
            <DialogTitle className={TITULO}>{titulo}</DialogTitle>
            <DialogDescription className="truncate">{detalle}</DialogDescription>
          </div>
        </header>
        {pantalla}
      </DialogContent>
    </Dialog>
  );
}
