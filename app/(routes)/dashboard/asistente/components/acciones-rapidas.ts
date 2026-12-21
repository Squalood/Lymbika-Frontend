import {
  CircleAlert,
  ClipboardCheck,
  Compass,
  FolderSearch,
  Route,
  Users,
  FileText,
  FlaskConical,
  HeartPulse,
  Hourglass,
  MessageSquareReply,
  ListTodo,
  MessageCircle,
  PenLine,
  Receipt,
  Stethoscope,
  TrendingUp,
  Sun,
  UserPlus,
  MapPin,
  type LucideIcon,
} from "lucide-react";

/**
 * Preguntas y atajos del asistente, agrupados por categoría. Los usan la
 * tarjeta "¿Qué necesitas?" (chat vacío) y la fila de atajos junto a la caja de
 * texto.
 *
 * Colores: derivados del azul de Lymbika para las categorías; verde solo para
 * WhatsApp y gris para administración. Las clases van completas (no armadas
 * con plantillas) para que Tailwind las encuentre; texto en tonos 700–900.
 */

export type Categoria = "dia" | "guia" | "casos" | "cirugias" | "estudios" | "whatsapp" | "administracion";

export const CATEGORIAS: Record<Categoria, { etiqueta: string; frase: string; icono: string; ficha: string }> = {
  dia: {
    etiqueta: "Mi día",
    frase: "Te digo qué vence hoy y qué sigue, en orden.",
    icono: "text-blue-700",
    ficha: "bg-blue-50 text-blue-700",
  },
  guia: {
    etiqueta: "Guía",
    frase: "Te digo qué hacer, dónde está la información y a quién acudir.",
    icono: "text-sky-700",
    ficha: "bg-sky-50 text-sky-700",
  },
  casos: {
    etiqueta: "Casos",
    frase: "Escríbeme como hablas: yo preparo los cambios y tú los apruebas.",
    icono: "text-indigo-700",
    ficha: "bg-indigo-50 text-indigo-700",
  },
  cirugias: {
    etiqueta: "Cirugías",
    frase: "Cuento las cirugías de la semana y te aviso qué falta antes de cada una.",
    icono: "text-sky-700",
    ficha: "bg-sky-50 text-sky-700",
  },
  estudios: {
    etiqueta: "Estudios",
    frase: "Te digo qué estudios siguen sin resultado o ya vencieron.",
    icono: "text-cyan-700",
    ficha: "bg-cyan-50 text-cyan-800",
  },
  whatsapp: {
    etiqueta: "WhatsApp",
    frase: "Pega el mensaje que llegó y te dejo la respuesta lista con horarios reales; o importa un chat completo.",
    icono: "text-green-700",
    ficha: "bg-green-50 text-green-700",
  },
  administracion: {
    etiqueta: "Administración",
    frase: "Facturación y pagos: solo lo ve quien tiene acceso a lo confidencial.",
    icono: "text-slate-700",
    ficha: "bg-slate-100 text-slate-700",
  },
};

export type Accion = {
  etiqueta: string;
  descripcion: string;
  categoria: Categoria;
  icono: LucideIcon;
  mensaje?: string;
  plantilla?: string;
  importar?: true;
  /** Abre "Atender mensaje de WhatsApp" (triage). */
  atender?: true;
  /** Abre "Foto al paciente". */
  foto?: true;
  /** Pinta al instante la tarjeta de cifras de «¿Cómo vamos?» (sin IA) mientras el asistente contesta. */
  panorama?: true;
};

function semanaActual(hoy: string) {
  const d = new Date(`${hoy}T12:00:00Z`);
  const lunes = new Date(d);
  lunes.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  const domingo = new Date(lunes);
  domingo.setUTCDate(lunes.getUTCDate() + 6);
  return { desde: lunes.toISOString().slice(0, 10), hasta: domingo.toISOString().slice(0, 10) };
}

/**
 * Las seis opciones grandes del inicio («¿Cómo te asisto hoy?»). Dirección y
 * supervisión ven las de llevar el ritmo del equipo; el resto, las de su día.
 */
export function opcionesInicio(hoy: string, lider: boolean): Accion[] {
  const s = semanaActual(hoy);
  const dia: Accion = { etiqueta: "Mi día", descripcion: "Qué vence y qué sigue", categoria: "dia", icono: Sun, mensaje: "¿Cuáles son mis pendientes de hoy?" };
  const paciente: Accion = { etiqueta: "Registrar paciente", descripcion: "Me dictas y lo armo", categoria: "casos", icono: UserPlus, plantilla: "Nuevo paciente: " };
  const cirugias: Accion = { etiqueta: "Cirugías", descripcion: "La semana y lo que falta", categoria: "cirugias", icono: Stethoscope, mensaje: `Cuenta las cirugías del ${s.desde} al ${s.hasta} por especialista y por hospital, y dime qué falta antes de cada una.` };
  if (lider) {
    return [
      dia,
      { etiqueta: "Mensajes del equipo", descripcion: "La lista de cada quien", categoria: "whatsapp", icono: MessageCircle, mensaje: "Mensajes del equipo de hoy" },
      { etiqueta: "¿Cómo vamos?", descripcion: "Ventas, pacientes y equipo", categoria: "dia", icono: TrendingUp, panorama: true, mensaje: "¿Cómo vamos?" },
      { etiqueta: "Mis puntos", descripcion: "Cada consultorio y farmacia", categoria: "dia", icono: MapPin, mensaje: "¿Cómo van los puntos?" },
      // Inconsistencias por persona con su WhatsApp listo (que_pedir_semana, regla 53).
      { etiqueta: "¿Qué les pido?", descripcion: "Lo chueco de cada quien esta semana", categoria: "whatsapp", icono: ClipboardCheck, mensaje: "¿Qué les pido esta semana a cada quien?" },
      cirugias,
    ];
  }
  return [
    dia,
    { etiqueta: "¿Qué hago ahora?", descripcion: "Lo siguiente y cómo hacerlo", categoria: "guia", icono: Compass, mensaje: "¿Qué debo hacer ahora? Dime lo siguiente de mi lista y cómo hacerlo." },
    paciente,
    { etiqueta: "Nota de un caso", descripcion: "Escríbela y la acomodo", categoria: "casos", icono: PenLine, plantilla: "Nota de (paciente) …: " },
    cirugias,
    { etiqueta: "¿Dónde encuentro…?", descripcion: "Sistema, carpeta o enlace", categoria: "guia", icono: FolderSearch, plantilla: "¿Dónde encuentro " },
  ];
}

export function accionesRapidas(hoy: string, administracion: boolean): Accion[] {
  const s = semanaActual(hoy);
  return [
    {
      etiqueta: "Mis pendientes de hoy",
      descripcion: "Lo que vence hoy y lo que está atrasado.",
      categoria: "dia",
      icono: ListTodo,
      mensaje: "¿Cuáles son mis pendientes de hoy?",
    },
    {
      etiqueta: "¿Qué propones esta semana?",
      descripcion: "2 o 3 acciones para crecer, con quién las hace.",
      categoria: "dia",
      icono: TrendingUp,
      mensaje: "¿Qué propones esta semana para crecer? Dame 2 o 3 acciones con el dato que las justifica, quién las ejecuta y para cuándo.",
    },
    {
      etiqueta: "Resumen del día",
      descripcion: "Qué completaste y qué queda pendiente.",
      categoria: "dia",
      icono: FileText,
      mensaje: "Dame el resumen de mi día: qué completé y qué queda pendiente.",
    },
    {
      etiqueta: "¿Qué hago ahora?",
      descripcion: "Lo siguiente en tu lista y cómo hacerlo.",
      categoria: "guia",
      icono: Compass,
      mensaje: "¿Qué debo hacer ahora? Dime lo siguiente de mi lista y cómo hacerlo.",
    },
    {
      etiqueta: "¿Dónde encuentro…?",
      descripcion: "Te digo en qué sistema o carpeta está y te doy el enlace.",
      categoria: "guia",
      icono: FolderSearch,
      plantilla: "¿Dónde encuentro ",
    },
    {
      etiqueta: "¿A quién acudo para…?",
      descripcion: "Quién lo resuelve, su horario y si está disponible.",
      categoria: "guia",
      icono: Users,
      plantilla: "¿A quién acudo para ",
    },
    {
      etiqueta: "¿Cómo resuelvo…?",
      descripcion: "Los pasos del procedimiento y cuándo escalar.",
      categoria: "guia",
      icono: Route,
      plantilla: "¿Cómo resuelvo ",
    },
    {
      etiqueta: "Registrar cómo quedó",
      descripcion: "Cuéntame el resultado y lo registro sin duplicar.",
      categoria: "guia",
      icono: ClipboardCheck,
      plantilla: "Así quedó: ",
    },
    {
      etiqueta: "Registrar nota de un caso",
      descripcion: "Escribe la nota y te propongo los cambios.",
      categoria: "casos",
      icono: PenLine,
      plantilla: "Nota de (paciente) …: ",
    },
    {
      etiqueta: "Llena los casos sin siguiente paso",
      descripcion: "Propongo próxima acción, responsable y fecha; tú apruebas.",
      categoria: "casos",
      icono: CircleAlert,
      mensaje: "Prepárame el siguiente paso de los casos que no lo tienen (o sin responsable): propón próxima acción, responsable y fecha de 5 en 5 para que solo apruebe.",
    },
    {
      etiqueta: "Prospectos de cirugía",
      descripcion: "Con su siguiente paso.",
      categoria: "casos",
      icono: TrendingUp,
      mensaje: "Lista los prospectos de cirugía con su siguiente paso.",
    },
    {
      etiqueta: "Cirugías de esta semana",
      descripcion: "Por especialista y por hospital.",
      categoria: "cirugias",
      icono: Stethoscope,
      mensaje: `Cuenta las cirugías del ${s.desde} al ${s.hasta} por especialista y por hospital.`,
    },
    {
      etiqueta: "Seguimiento de pacientes",
      descripcion: "Cirugías en 7 días con pendientes y postoperatorio de hoy.",
      categoria: "cirugias",
      icono: HeartPulse,
      mensaje: "¿Qué pacientes tienen cirugía en los próximos 7 días con pendientes, o seguimiento postoperatorio hoy?",
    },
    {
      etiqueta: "Estudios pendientes",
      descripcion: "Sin resultado o vencidos.",
      categoria: "estudios",
      icono: FlaskConical,
      mensaje: "¿Qué estudios están pendientes de resultado o vencidos?",
    },
    {
      etiqueta: "Atender mensaje de WhatsApp",
      descripcion: "Pega lo que escribió: te dejo horarios reales listos para enviar.",
      categoria: "whatsapp",
      icono: MessageSquareReply,
      atender: true,
    },
    {
      etiqueta: "Contactos esperando respuesta",
      descripcion: "A quién se le ofrecieron horarios y no ha contestado.",
      categoria: "whatsapp",
      icono: Hourglass,
      mensaje: "¿Qué contactos de WhatsApp están esperando respuesta y cuáles se escalaron hoy? Dime de qué paciente es cada uno.",
    },
    {
      etiqueta: "Importar chat de WhatsApp",
      descripcion: "Detecta estudios, citas y pagos; avisa si hay síntomas.",
      categoria: "whatsapp",
      icono: MessageCircle,
      importar: true,
    },
    ...(administracion
      ? [
          {
            etiqueta: "Facturas y pagos pendientes",
            descripcion: "Facturación, depósitos y conciliación.",
            categoria: "administracion" as const,
            icono: Receipt,
            mensaje: "¿Qué tareas de facturación, pagos, depósitos y conciliación tengo pendientes?",
          },
        ]
      : []),
  ];
}
