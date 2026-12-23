import { CalendarCheck } from "lucide-react";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import BotonCita, { type DatosCita } from "./boton-cita";
import { BOTON_LIMA } from "./estilos";

/** Llamado final y barra fija del celular (a la derecha quedan libres los botones flotantes). */
export default function DoctorCierre({ cita, urgencias }: { cita: DatosCita; urgencias?: string }) {
  return (
    <>
      <section className="px-4 pb-24 pt-6 sm:px-0 sm:pb-10">
        {urgencias && (
          <p className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
            <strong>¿Es una urgencia?</strong> {urgencias}
          </p>
        )}
        <div className="rounded-[2rem] px-6 py-10 text-center text-white" style={FONDO_RED}>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Agenda con {cita.nombre}</h2>
          <p className="mx-auto mt-2 max-w-xl text-blue-100">Elige tu horario o escríbenos y te ayudamos a encontrarlo.</p>
          <BotonCita cita={cita} className={`mt-6 ${BOTON_LIMA}`}>
            <CalendarCheck aria-hidden /> Solicitar cita
          </BotonCita>
        </div>
      </section>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-white/95 py-3 pl-4 pr-20 backdrop-blur sm:hidden">
        <BotonCita cita={cita} className={`w-full ${BOTON_LIMA}`}>
          <CalendarCheck aria-hidden /> Solicitar cita
        </BotonCita>
      </div>
    </>
  );
}
