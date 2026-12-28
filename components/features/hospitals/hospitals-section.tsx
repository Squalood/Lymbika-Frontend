import { getDirectorioHospitales, type FichaHospital } from "@/lib/hospitales-directorio";
import { NOMBRE_CIUDAD, type CiudadRed } from "@/lib/hospitales-red";
import TarjetaHospital from "./tarjeta-hospital";

const CIUDADES: CiudadRed[] = ["juarez", "delicias"];

/** Directorio completo por ciudad, en el servidor (Google lo lee). Lo usan `/hospitals` y la home de respaldo. */
export default async function HospitalsSection({ servicio, hospitales, title }: { servicio?: string | null; hospitales?: FichaHospital[]; title?: string }) {
  const lista = hospitales ?? (await getDirectorioHospitales());
  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:py-12">
      {title && <p className="mb-6 text-3xl font-bold tracking-tight text-navy">{title}</p>}
      {CIUDADES.map((ciudad) => {
        const deCiudad = lista.filter((h) => h.ciudad === ciudad);
        if (!deCiudad.length) return null;
        return (
          <section key={ciudad} id={ciudad} aria-labelledby={`hospitales-${ciudad}`} className="mb-12 scroll-mt-24 last:mb-0">
            <h2 id={`hospitales-${ciudad}`} className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">{NOMBRE_CIUDAD[ciudad]}</h2>
            <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {deCiudad.map((h) => (
                <li key={h.clave}>
                  <TarjetaHospital hospital={h} servicio={servicio} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
