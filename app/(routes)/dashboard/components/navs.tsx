"use client";

import { logoutAction } from "@/app/data/actions/auth-actions";
import { limpiarAlSalir } from "@/lib/datos-locales";
import { TransicionDeFormulario } from "@/components/features/marca/pantalla-transicion";
import { UserType } from "@/types/user";
import { Bot, CalendarDays, ChevronRight, ClipboardList, LogOut, LucideIcon, Settings, SlidersHorizontal, SquareUserRound, Stethoscope, Users } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { ContadorAvisos } from "@/components/features/avisos/contador-avisos";

type Props = {
  userData?: UserType | null;
  puedeOperar?: boolean;
  /** Doctor de la red: su Consultorio y sus pacientes en lugar de lo del equipo. */
  esDoctor?: boolean;
  /** Dirección: equipo, agendas, triage y rutinas. */
  puedeConfigurar?: boolean;
};

type CardData = {
  title: string;
  description: string;
  icon: LucideIcon; 
  image: string;
  link: string;
  isBackgroundCard?: boolean;
};

const cards: CardData[] = [
  {
    title: "Mis citas",
    description:
      "Revisa, agrega a tu calendario o cancela tus citas.",
    icon: CalendarDays,
    image: "",
    link: "/dashboard/citas",
  },
  {
    title: "Membresía",
    description:
      "Consulta los detalles y beneficios de tu suscripción actual.",
    icon: SquareUserRound,
    image: "",
    link: "/dashboard/summaries",
  },
  {
    title: "Configuración de Cuenta",
    description:
      "Actualiza tu información personal y preferencias de perfil.",
    icon: Settings,
    image: "",
    link: "/dashboard/account",
  },
  {
    title:
      "Cerrar sesión",
    description: "",
    image:
      "https://images.unsplash.com/photo-1634017839464-5c339ebe3cb4?auto=format&fit=crop&w=560&q=80",
    link: "#",
    icon: Settings,
    isBackgroundCard: true,
  },
];

const doctorCards: CardData[] = [
  {
    title: "Consultorio",
    description: "Tus consultas, recetas y tu práctica.",
    icon: Stethoscope,
    image: "",
    link: "/dashboard/asistente/consulta",
  },
  {
    title: "Mis pacientes",
    description: "Cómo va cada uno de tus casos y qué sigue.",
    icon: Users,
    image: "",
    link: "/dashboard/asistente/pacientes",
  },
];

const operationsCard: CardData = {
  title: "Operación",
  description: "Revisa y coordina los casos de los pacientes.",
  icon: ClipboardList,
  image: "",
  link: "/dashboard/operations",
};

const configuracionCard: CardData = {
  title: "Configuración del equipo",
  description: "Equipo, contacto de agenda, triage y rutinas.",
  icon: SlidersHorizontal,
  image: "",
  link: "/dashboard/configuracion",
};

/**
 * Para el equipo, el asistente es la entrada del día: va arriba de todo, a lo
 * ancho, con el atajo /asistente (el mismo que abre la app del teléfono).
 */
const TarjetaAsistente = () => (
  <Link
    href="/asistente"
    className="group mb-8 flex flex-col gap-5 rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 p-6 text-white shadow-md transition hover:shadow-lg focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-300 sm:flex-row sm:items-center sm:p-8 lg:mb-10"
  >
    <span className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/15 transition-transform duration-500 group-hover:scale-110">
      <Bot className="h-9 w-9" aria-hidden />
      {/* Pendientes y nuevos (urgentes con aviso del navegador): reemplaza el WhatsApp interno. */}
      <ContadorAvisos className="absolute -right-2 -top-2" />
    </span>
    <span className="flex-1">
      <span className="block text-2xl font-bold">Asistente</span>
      <span className="mt-1 block text-blue-100">
        Tus pendientes de hoy, notas de casos y propuestas para aprobar en un solo lugar.
      </span>
    </span>
    <span className="inline-flex items-center gap-1 self-start rounded-full bg-white px-4 py-2 text-sm font-semibold text-blue-700 sm:self-center">
      Abrir
      <ChevronRight size={16} aria-hidden />
    </span>
  </Link>
);

const Card = ({ title, description, icon:Icon, link, image, isBackgroundCard, anchoDoble }: CardData & { anchoDoble?: boolean }) => {
  if (isBackgroundCard) {
    return (
    <form action={logoutAction}
        // C11/C12: al cerrar sesión se borran la conversación y los avisos guardados en el navegador.
        onSubmit={() => limpiarAlSalir()}
        className={cn(
          "group relative flex flex-col w-full min-h-60 bg-center bg-cover rounded-xl hover:shadow-lg transition overflow-hidden lg:col-span-1",
          anchoDoble && "sm:col-span-2"
        )}
        style={{ backgroundImage: `url(${image})` }}
        >
        <TransicionDeFormulario texto="Cerrando sesión…" />
        <button type="submit" className="flex flex-col justify-between h-full w-full text-left p-6 hover:bg-black/40 transition text-white">
            <div className="flex-1" />
                <div className="flex items-center justify-between">
                <span className="text-xl font-medium">{title}</span>
                <LogOut className="w-6 h-6" />
            </div>
        </button>
    </form>
    );
  }

  return (
    <Link href={link} className="group flex flex-col focus:outline-hidden w-5/6 lg:w-full mx-auto">
      <div className="relative flex items-center h-48 pl-4 rounded-xl bg-slate-200">
        <div className="transition-transform duration-500 ease-in-out group-hover:scale-125">
          <Icon className="w-24 h-24 text-blue-600" />
        </div>
      </div>
      <div className="mt-7">
        <h3 className="text-xl font-semibold text-gray-800 group-hover:text-gray-600">
          {title}
        </h3>
        <p className="mt-3 text-gray-800">{description}</p>
        <p className="mt-5 inline-flex items-center gap-x-1 text-sm text-blue-600 decoration-2 group-hover:underline font-medium">
          Entrar
          <ChevronRight size={16} />
        </p>
      </div>
    </Link>
  );
};

const Navs = ({ userData, puedeOperar, esDoctor, puedeConfigurar }: Props) => {
  // Para quien opera casos, Operación es lo primero de la cuadrícula (el
  // asistente va aparte, arriba); dirección ve además Configuración del equipo.
  const visibles = [...(esDoctor ? doctorCards : []), ...(puedeOperar ? [operationsCard] : []), ...(puedeConfigurar ? [configuracionCard] : []), ...cards];

  return (
    <div className="max-w-6xl px-4 py-10 sm:px-6 lg:px-8 lg:py-14 mx-auto">
      {/* Title */}
      <div className="max-w-2xl mx-auto text-center mb-10 lg:mb-14">
        <h2 className="text-2xl font-bold md:text-4xl md:leading-tight">
          Bienvenido {userData?.username}
        </h2>
        {/*<p className="mt-1 text-gray-600">descripcion</p>*/}
      </div>

      {puedeOperar && <TarjetaAsistente />}

      {/* Grid */}
      {/* 3 tarjetas (sin permisos) en 3 columnas; 4 o más, en 4. */}
      <div
        className={cn(
          "grid sm:grid-cols-2 gap-4",
          visibles.length <= 3 ? "lg:grid-cols-3" : "lg:grid-cols-4"
        )}
      >
        {visibles.map((card, index) => (
          // En tablet (2 columnas), si son impares Cerrar sesión ocupa la fila completa.
          <Card key={index} {...card} anchoDoble={visibles.length % 2 === 1} />
        ))}
      </div>
    </div>
  );
};

export default Navs;