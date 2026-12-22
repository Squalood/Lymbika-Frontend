"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import AvatarAsistente from "./avatar-asistente";

/**
 * Recorrido de bienvenida del consultorio (Dr. Parra, 21-dic-2026: «me gustaría algo para un
 * recorrido»). Sale solo la primera vez en este aparato y se repite con el botón «Recorrido».
 * Cada paso lleva a una parte de la pantalla y la marca; el texto dice para qué sirve, no cómo
 * se programó. Sin librerías: una tarjeta fija abajo y un aro en lo que se explica.
 */

const VISTO = "consultorio:recorrido:v1";
const MARCA = ["ring-4", "ring-[#c8f031]", "ring-offset-2", "rounded-3xl"];

const PASOS: { id: string | null; titulo: string; texto: string }[] = [
  { id: null, titulo: "Soy tu asistente Lymbika", texto: "Esta es tu clínica virtual. Aquí tienes tu consultorio, tus pacientes y toda la red de Lymbika: farmacia, laboratorio, especialistas y cirugía. Te enseño en un minuto." },
  { id: "modo-practica", titulo: "Abre tu consultorio", texto: "Un toque abre tu práctica y registra tu tiempo; si estás en la agenda de una página, tus pacientes te ven «Atendiendo ahora» y pueden apartar cita contigo. Ya abierto, el mismo botón empieza una consulta y abajo ves a quién te toca hoy." },
  { id: "hoy-te-propongo", titulo: "Tu asistente te propone", texto: "Cada día te digo qué conviene hacer para operar y crecer: recetas que esperan en farmacia, pacientes a quienes invitar a regresar y cómo recibir citas desde tu página. Un toque y lo haces." },
  { id: "tu-resumen", titulo: "Cómo va tu práctica", texto: "Tus consultas del mes contra el mes pasado, tus pacientes nuevos, las recetas que mandaste a farmacia y las citas que te llegaron por tu página. Aquí lo ves crecer semana a semana." },
  { id: "tus-servicios", titulo: "Todo lo que tienes", texto: "Cada tarjeta abre lo que dice: receta a la farmacia con existencias, documentos, estudios, especialistas y cirugía con precio cerrado, seguimiento por WhatsApp y tus pacientes." },
  { id: "nueva-consulta", titulo: "Tú atiendes, la IA escribe", texto: "En una consulta escribe o dicta todo revuelto. Los signos y la nota se llenan a toques, y la receta te sugiere lo que sueles dar para ese diagnóstico. Todo se guarda solo." },
];

export function recorridoPendiente(): boolean {
  try {
    return !window.localStorage.getItem(VISTO);
  } catch {
    return false;
  }
}

export default function Recorrido({ abierto, onCerrar }: { abierto: boolean; onCerrar: () => void }) {
  const [paso, setPaso] = useState(0);

  useEffect(() => {
    if (abierto) setPaso(0);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    const id = PASOS[paso].id;
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add(...MARCA);
    return () => el.classList.remove(...MARCA);
  }, [abierto, paso]);

  function terminar() {
    try {
      window.localStorage.setItem(VISTO, "1");
    } catch {
      /* sin almacenamiento: volverá a salir, no pasa nada */
    }
    onCerrar();
  }

  if (!abierto) return null;
  const p = PASOS[paso];
  const ultimo = paso === PASOS.length - 1;
  return (
    <div role="dialog" aria-modal="false" aria-labelledby="recorrido-titulo" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-lg rounded-3xl bg-[#021e59] p-5 text-white shadow-2xl sm:bottom-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-bold text-[#c8f031]">
          {paso + 1} de {PASOS.length}
        </p>
        <button type="button" onClick={terminar} aria-label="Cerrar recorrido" className="-m-2 rounded-full p-2 text-white/70 hover:text-white">
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="mt-1 flex items-start gap-3">
        <AvatarAsistente tam={52} hablando voz={paso} />
        <div className="min-w-0">
          <h2 id="recorrido-titulo" className="text-xl font-extrabold leading-tight">{p.titulo}</h2>
          <p className="mt-1.5 text-[15px] leading-snug text-white/85">{p.texto}</p>
        </div>
      </div>
      <div className="mt-4 flex items-center justify-between gap-2">
        <button type="button" onClick={() => setPaso((n) => Math.max(0, n - 1))} disabled={paso === 0} className="inline-flex h-11 items-center gap-1 rounded-full px-3 text-sm font-bold text-white/80 disabled:opacity-0">
          <ChevronLeft className="h-4 w-4" /> Atrás
        </button>
        <div className="flex gap-1.5" aria-hidden>
          {PASOS.map((_, i) => (
            <span key={i} className={`h-1.5 rounded-full transition-all ${i === paso ? "w-6 bg-[#c8f031]" : "w-1.5 bg-white/30"}`} />
          ))}
        </div>
        <button type="button" onClick={() => (ultimo ? terminar() : setPaso((n) => n + 1))} className="inline-flex h-11 items-center gap-1 rounded-full bg-[#c8f031] px-5 text-sm font-extrabold text-[#021e59]">
          {ultimo ? "Empezar" : "Siguiente"} {!ultimo && <ChevronRight className="h-4 w-4" />}
        </button>
      </div>
    </div>
  );
}
