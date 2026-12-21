"use client";
import { Baby, BriefcaseMedical, MessageCircleHeart, Plane, Soup, Thermometer } from "lucide-react";
import { abrirAsistente, ASISTENTE_ACTIVO } from "@/lib/recomendador";

const KITS = [
  { nombre: "Gripa", Icono: Thermometer, mensaje: "Ármame un kit para la gripa" },
  { nombre: "Botiquín de casa", Icono: BriefcaseMedical, mensaje: "Ármame un kit de botiquín para mi casa" },
  { nombre: "Viaje", Icono: Plane, mensaje: "Ármame un kit para viaje" },
  { nombre: "Estómago", Icono: Soup, mensaje: "Ármame un kit para malestar estomacal" },
  { nombre: "Niños", Icono: Baby, mensaje: "Ármame un kit de botiquín para niños" },
];

/** Entradas al asistente para que arme el kit: pregunta edad y para quién es, y se agrega completo. */
export default function ArmaTuKit() {
  if (!ASISTENTE_ACTIVO) return null;
  return (
    <section className="mx-auto max-w-6xl px-5 pt-7 sm:pt-10">
      <div className="rounded-3xl bg-navy p-5 text-white sm:p-8">
        <h2 className="flex items-center gap-2 text-2xl font-bold tracking-tight sm:text-3xl">
          <MessageCircleHeart className="h-7 w-7 shrink-0 text-[#c8f031]" aria-hidden /> Te armamos tu kit
        </h2>
        <p className="mt-1 text-sm text-blue-100 sm:text-base">
          Dile al asistente para quién es y agrégalo completo al carrito.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {KITS.map(({ nombre, Icono, mensaje }) => (
            <li key={nombre}>
              <button
                type="button"
                onClick={() => abrirAsistente(mensaje)}
                className="flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-sm font-semibold text-navy transition hover:bg-[#c8f031]"
              >
                <Icono className="h-4 w-4 text-primary" aria-hidden /> {nombre}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
