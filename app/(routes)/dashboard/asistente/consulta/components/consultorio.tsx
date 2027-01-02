"use client";

import { guardarMembrete } from "../../medico/mis-datos-acciones";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { Calculator, Check, ClipboardList, FileText, Loader2, MessageCircle, Pill, Plus, Printer, Search, Send, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { crearConsulta, guardarConsulta, listarConsultas, verConsulta } from "../acciones";
import { imc, nivelSigno } from "../calculos";
import { alternar, contiene, opcionesCampo, SIGUIENTE_SIGNO, VALORES_SIGNO } from "../opciones";
import { guardarDictado } from "../dictado-recuperado";
import { fechaLarga } from "../plantillas";
import type { CitaDelDia, Consulta, DatosConsultorio, Membrete, ResumenConsulta, Signos } from "../tipos";
import { useRouter } from "next/navigation";
import { PREFIJO_CUENTA } from "@/lib/datos-locales";
import BarraConsulta from "../../medico/cuenta/barra-consulta";
import { usePorCerrar } from "../../medico/cuenta/por-cerrar";
import { tomarPedido } from "../../medico/nueva-consulta";
import Cirugia from "./cirugia";
import { esQuirurgica } from "../especialidades";
import Agente from "./agente";
import CoordinarLymbika from "./coordinar-lymbika";
import Calculadoras from "./calculadoras";
import Documentos from "./documentos";
import OpcionesRapidas from "./opciones-rapidas";
import Hoja, { VistaHoja, type ContenidoHoja } from "./hoja";
import Receta from "./receta";
import Seguimiento from "./seguimiento";

type Pestana = "nota" | "receta" | "documentos" | "calculadoras" | "farmacia";
type Destino = Pestana;
type EstadoGuardado = "guardado" | "pendiente" | "guardando" | "error";

// Pasos de la consulta, en el orden en que se trabaja. Calculadoras va aparte: es una herramienta.
const PESTANAS: { id: Pestana; titulo: string; corto: string; icono: typeof Pill; paso: number | null }[] = [
  { id: "nota", titulo: "Consulta", corto: "Consulta", icono: ClipboardList, paso: 1 },
  { id: "receta", titulo: "Receta", corto: "Receta", icono: Pill, paso: 2 },
  { id: "documentos", titulo: "Documentos", corto: "Docs", icono: FileText, paso: 3 },
  { id: "farmacia", titulo: "Entregar", corto: "Entregar", icono: Send, paso: 4 },
  { id: "calculadoras", titulo: "Calculadoras", corto: "Calc.", icono: Calculator, paso: null },
];

/** Qué paso ya tiene algo: para la palomita del paso. */
function pasoListo(id: Pestana, c: Consulta): boolean {
  if (id === "nota") return Boolean(c.motivo || c.diagnostico);
  if (id === "receta") return (c.receta ?? []).length > 0;
  if (id === "documentos") return (c.documentos ?? []).length > 0;
  if (id === "farmacia") return c.pedidoEstado !== "sin_pedido" || (c.seguimientos ?? []).length > 0;
  return false;
}

const iniciales = (nombre: string | null) =>
  (nombre ?? "").trim().split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join("") || "?";

const CAMPOS_NOTA: { campo: "motivo" | "antecedentes" | "exploracion" | "diagnostico" | "plan"; titulo: string; filas: number; ayuda: string }[] = [
  { campo: "motivo", titulo: "Motivo y padecimiento actual", filas: 3, ayuda: "Qué le pasa, desde cuándo, cómo ha evolucionado" },
  { campo: "antecedentes", titulo: "Antecedentes", filas: 2, ayuda: "Personales, familiares, medicamentos que toma" },
  { campo: "exploracion", titulo: "Exploración física", filas: 3, ayuda: "Hallazgos" },
  { campo: "diagnostico", titulo: "Diagnóstico", filas: 2, ayuda: "Impresión diagnóstica" },
  { campo: "plan", titulo: "Plan", filas: 2, ayuda: "Tratamiento, estudios, próxima cita" },
];

const SIGNOS: { k: keyof Signos; t: string; p: string }[] = [
  { k: "ta", t: "TA", p: "120/80" },
  { k: "fc", t: "FC", p: "lpm" },
  { k: "fr", t: "FR", p: "rpm" },
  { k: "temp", t: "Temp", p: "°C" },
  { k: "spo2", t: "SpO₂", p: "%" },
  { k: "peso", t: "Peso", p: "kg" },
  { k: "talla", t: "Talla", p: "cm" },
  { k: "glucosa", t: "Glucosa", p: "mg/dL" },
];

const FARMACIA_LOCAL = "consultorio:farmacia";

/** Lo manda «Tu día» del modo práctica para abrir la consulta de un paciente con cita. */
export const EVENTO_NUEVA_CONSULTA = "consultorio:nueva";
export type NuevaConsultaDe = { nombre?: string | null; telefono?: string | null; caso?: string | null };

/** Consulta que se abrió y quedó en blanco: sin paciente, sin diagnóstico, sin pedido. */
const esVacia = (c: { estado: string; pacienteNombre?: string | null; diagnostico?: string | null; pedidoEstado?: string | null }) =>
  c.estado === "borrador" && !c.pacienteNombre?.trim() && !c.diagnostico?.trim() && (!c.pedidoEstado || c.pedidoEstado === "sin_pedido");

/** Consulta iniciada desde la carátula del médico general: dónde y desde cuándo (para el cronómetro). */
type EnCurso = { farmacia: string; desde: number };
/** Identifica esta pestaña: Strapi le aparta su hoja en blanco y no se la da a otro aparato. */
let pantalla: string | null = null;
const estaPantalla = () => (pantalla ??= `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
const claveCurso = (id: string) => `${PREFIJO_CUENTA}consulta:${id}`;
function leerCurso(c: Consulta | null): EnCurso | null {
  if (!c || c.estado !== "borrador") return null;
  try {
    const v = JSON.parse(window.sessionStorage.getItem(claveCurso(c.documentId)) ?? "null");
    return v?.farmacia && v?.desde ? v : null;
  } catch {
    return null;
  }
}

export default function Consultorio({ datos, lista: listaInicial, inicial, hoy, siguientes = [] }: { datos: DatosConsultorio; lista: ResumenConsulta[]; inicial: Consulta | null; hoy: string; siguientes?: CitaDelDia[] }) {
  const [lista, setLista] = useState(listaInicial);
  const [consulta, setConsulta] = useState<Consulta | null>(inicial);
  const [pestana, setPestana] = useState<Pestana>("nota");
  const [estado, setEstado] = useState<EstadoGuardado>("guardado");
  const [busqueda, setBusqueda] = useState("");
  const [hoja, setHoja] = useState<ContenidoHoja | null>(null);
  const [editarMembrete, setEditarMembrete] = useState(false);
  const [farmacia, setFarmaciaEstado] = useState<string | null>(null);
  const [creando, setCreando] = useState(false);
  const [verVacias, setVerVacias] = useState(false);
  // Lo que el doctor escribió o dictó en Inicio: el asistente de la consulta lo ordena al abrir.
  const [textoInicial, setTextoInicial] = useState<string | null>(null);
  const [coordinar, setCoordinar] = useState(false);
  const router = useRouter();
  // Médico general: barra con cronómetro y «Siguiente paciente», y solo el nombre al inicio.
  const [enCurso, setEnCurso] = useState<EnCurso | null>(null);
  const [masDatos, setMasDatos] = useState(false);
  const campoNombre = useRef<HTMLInputElement | null>(null);
  const { porCerrar, cerrar, mandar, pendiente: faltaGuardar } = usePorCerrar();
  // Hoja en blanco del siguiente paciente, lista antes de que la pida (Strapi reusa la misma).
  const preparada = useRef<{ hoja: Consulta; lugar: string; en: number } | null>(null);
  const preparando = useRef(false);
  const [abriendo, setAbriendo] = useState(false);
  // Lo que escribe del nombre mientras la hoja se crea: pasa a la hoja al llegar.
  const [nombreAntes, setNombreAntes] = useState("");
  const nombreAntesRef = useRef("");
  useEffect(() => setEnCurso(leerCurso(inicial)), [inicial]);
  // Los datos de la hoja que se usan para cada consulta nueva (el último que guardó el doctor).
  const [membreteBase, setMembreteBase] = useState<Membrete>(datos.membrete);
  // Signo cuyas opciones se ofrecen (al elegir una pasa solo al siguiente): «que me dé las opciones».
  const [signoActivo, setSignoActivo] = useState<keyof Signos | null>("ta");

  /** Lo que falta por guardar, por consulta: lo de un paciente nunca se junta con lo de otro. */
  const pendientes = useRef(new Map<string, Record<string, unknown>>());
  /** Consultas con un dictado acomodándose; `soltada` = el médico ya siguió con otro paciente. */
  const acomodando = useRef(new Map<string, { nombre: string | null; soltada: boolean; cerrar: boolean }>());
  const listaRef = useRef(lista);
  listaRef.current = lista;
  const temporizador = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idActual = useRef<string | null>(inicial?.documentId ?? null);

  useEffect(() => {
    // Primero la del doctor (su última receta enviada, la da Strapi); luego la de este aparato.
    const guardada = window.localStorage.getItem(FARMACIA_LOCAL);
    if (datos.farmaciaPorOmision) setFarmaciaEstado(datos.farmaciaPorOmision);
    else if (guardada && datos.farmacias.some((f) => f.documentId === guardada)) setFarmaciaEstado(guardada);
    else if (datos.farmacias.length === 1) setFarmaciaEstado(datos.farmacias[0].documentId);
  }, [datos.farmacias, datos.farmaciaPorOmision]);

  // Color del punto donde atiende (el de la marca de su farmacia); sin color, el verdeazul de Lymbika.
  const colorFarmacia = datos.farmacias.find((f) => f.documentId === farmacia)?.color ?? null;
  const colorTema = colorFarmacia && /^#[0-9a-f]{6}$/i.test(colorFarmacia) ? colorFarmacia : "#0E9AA7";

  const setFarmacia = (f: string) => {
    setFarmaciaEstado(f || null);
    if (f) window.localStorage.setItem(FARMACIA_LOCAL, f);
  };

  /** Manda a Strapi lo que falte de una consulta. true = quedó guardado. */
  const guardarDe = useCallback(async (id: string): Promise<boolean> => {
    const cambios = pendientes.current.get(id);
    if (!cambios) return true;
    pendientes.current.delete(id);
    if (id === idActual.current) setEstado("guardando");
    // Sin red la acción lanza: se trata como «no se guardó» para no perder lo escrito.
    const r = await guardarConsulta(id, cambios).catch(() => ({ ok: false as const, error: "Sin conexión. Se conserva aquí; vuelve a intentar." }));
    const abierta = id === idActual.current;
    if (!r.ok) {
      // Regresa a los pendientes de esa consulta, aunque el médico ya tenga otra abierta.
      pendientes.current.set(id, { ...cambios, ...pendientes.current.get(id) });
      if (abierta) setEstado("error");
      const quien = String(cambios.pacienteNombre ?? listaRef.current.find((c) => c.documentId === id)?.pacienteNombre ?? "la consulta anterior");
      toast.error(abierta ? `No se guardó: ${r.error}` : `No se guardó lo de ${quien}: ${r.error}`, { id: `guardar-${id}` });
      return false;
    }
    if (abierta) setEstado(pendientes.current.has(id) ? "pendiente" : "guardado");
    // Strapi retiró la receta de la farmacia (cambió algo con el pedido pendiente y choca con una alergia).
    if (typeof r.extra?.aviso === "string") {
      toast.error(abierta ? r.extra.aviso : `${r.data.pacienteNombre ?? "Consulta anterior"}: ${r.extra.aviso}`, { duration: 12000 });
      setConsulta((c) => (c && c.documentId === id ? { ...c, pedidoEstado: r.data.pedidoEstado } : c));
    }
    setLista((l) => l.map((x) => (x.documentId === id ? { ...x, pacienteNombre: r.data.pacienteNombre, diagnostico: r.data.diagnostico, pedidoEstado: r.data.pedidoEstado } : x)));
    return true;
  }, []);

  /** Guarda la consulta abierta. */
  const guardarYa = useCallback(async (): Promise<boolean> => {
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = null;
    return idActual.current ? guardarDe(idActual.current) : true;
  }, [guardarDe]);

  // Lo que no se pudo guardar de otra consulta se reintenta solo.
  useEffect(() => {
    const t = setInterval(() => {
      for (const k of [...pendientes.current.keys()]) if (k !== idActual.current) void guardarDe(k);
    }, 10_000);
    return () => clearInterval(t);
  }, [guardarDe]);
  // Al volver la conexión se guarda solo, sin esperar a que escriba otra cosa.
  useEffect(() => {
    const enLinea = () => void guardarYa();
    window.addEventListener("online", enLinea);
    return () => window.removeEventListener("online", enLinea);
  }, [guardarYa]);

  // Guardado automático: 1 s después de dejar de escribir, y al cerrar la pestaña.
  const cambiar = useCallback(
    (cambios: Partial<Consulta>) => {
      const id = idActual.current;
      if (!id) return;
      setConsulta((c) => (c && c.documentId === id ? { ...c, ...cambios } : c));
      pendientes.current.set(id, { ...pendientes.current.get(id), ...cambios });
      setEstado("pendiente");
      if (temporizador.current) clearTimeout(temporizador.current);
      temporizador.current = setTimeout(() => void guardarYa(), 1000);
    },
    [guardarYa],
  );

  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => {
      if (pendientes.current.size || acomodando.current.size) {
        for (const k of [...pendientes.current.keys()]) void guardarDe(k);
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", avisar);
    return () => window.removeEventListener("beforeunload", avisar);
  }, [guardarDe]);

  const consultaRef = useRef(consulta);
  consultaRef.current = consulta;

  /**
   * Resultado de un dictado. Si su consulta sigue abierta se aplica ahí; si el médico ya cambió de
   * paciente, va a la consulta donde se dictó (1-ene-2027: con «Siguiente paciente» caía en la nueva).
   */
  function planDe(id: string, calcular: ((c: Consulta) => Partial<Consulta>) | null, dictado: string): boolean {
    const info = acomodando.current.get(id) ?? { nombre: null, soltada: false, cerrar: false };
    const abierta = consultaRef.current;
    if (idActual.current === id && !info.soltada && abierta?.documentId === id) {
      acomodando.current.delete(id);
      const cambios = calcular?.(abierta) ?? {};
      if (Object.keys(cambios).length) cambiar(cambios);
      return true;
    }
    void planTarde(id, info, calcular, dictado);
    return false;
  }

  async function planTarde(id: string, info: { nombre: string | null; cerrar: boolean }, calcular: ((c: Consulta) => Partial<Consulta>) | null, dictado: string) {
    const quien = info.nombre?.trim() || "la consulta anterior";
    try {
      // Primero lo que él escribió a mano en esa consulta; el dictado se suma encima.
      await mandar();
      if (calcular && (await guardarDe(id)) && !faltaGuardar(id)) {
        const r = await verConsulta(id);
        // Cerrada o ya en la farmacia: no se cambia sin que él la vea.
        if (r.ok && r.data.estado === "borrador" && r.data.pedidoEstado === "sin_pedido") {
          const cambios: Partial<Consulta> = { ...calcular(r.data), ...(info.cerrar ? { estado: "cerrada" as const } : {}) };
          const g = Object.keys(cambios).length ? await guardarConsulta(id, cambios) : r;
          if (g.ok) {
            // Si volvió a abrirla mientras se guardaba, la pantalla muestra lo que quedó.
            if (idActual.current === id) setConsulta(g.data);
            setLista((l) => l.map((x) => (x.documentId === id ? { ...x, estado: g.data.estado, pacienteNombre: g.data.pacienteNombre, diagnostico: g.data.diagnostico } : x)));
            toast.success(`Lo que dictaste quedó en la consulta de ${quien}.`, { duration: 8000 });
            return;
          }
        }
      }
    } catch {
      // Sin conexión: se avisa abajo y el texto no se pierde.
    } finally {
      acomodando.current.delete(id);
    }
    guardarDictado(id, dictado);
    toast.error(`Falta acomodar lo que dictaste de ${quien}. No se puso en otro paciente.`, {
      duration: Infinity,
      action: { label: "Abrir su consulta", onClick: () => window.location.assign(`/dashboard/asistente/consulta?id=${id}`) },
    });
  }

  /** Al dejar una consulta con un dictado en camino: se cierra cuando termine de acomodarse, no antes. */
  function soltar(id: string): boolean {
    const info = acomodando.current.get(id);
    if (!info) return false;
    acomodando.current.set(id, { nombre: consultaRef.current?.pacienteNombre ?? info.nombre, soltada: true, cerrar: true });
    return true;
  }

  // Ctrl/Cmd + P imprime la receta de la consulta abierta (en lugar de la página entera).
  const imprimirRef = useRef<() => void>(() => {});
  useEffect(() => {
    const atajo = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "p") {
        e.preventDefault();
        imprimirRef.current();
      }
    };
    window.addEventListener("keydown", atajo);
    return () => window.removeEventListener("keydown", atajo);
  }, []);

  async function abrir(id: string) {
    if (!(await guardarYa()) || !(await guardarDe(id))) return;
    if (faltaGuardar(id)) {
      await mandar();
      if (faltaGuardar(id)) return void toast.error("Esa consulta aún no se guarda. Revisa tu conexión.");
    }
    const r = await verConsulta(id);
    if (!r.ok) return toast.error(r.error);
    // Volvió a la consulta mientras se acomodaba su dictado: se aplica aquí, a la vista.
    const enCamino = acomodando.current.get(id);
    if (enCamino) acomodando.current.set(id, { ...enCamino, soltada: false, cerrar: false });
    idActual.current = r.data.documentId;
    setConsulta(r.data);
    setEnCurso(leerCurso(r.data));
    setEstado("guardado");
    setPestana("nota");
    setSignoActivo("ta");
    window.history.replaceState(null, "", `/dashboard/asistente/consulta?id=${r.data.documentId}`);
  }

  async function nueva(paciente?: NuevaConsultaDe, destino: Destino = "nota", lugar?: string) {
    if (!(await guardarYa())) return;
    // Sin paciente, se reusa la consulta vacía de hoy en vez de crear otra «Sin nombre»
    // (22-dic-2026, Dr. Parra: «hay una lista de sin nombre, me satura»).
    const vacia = !paciente && !lugar && listaRef.current.find((c) => esVacia(c) && c.fecha.slice(0, 10) === hoy);
    if (vacia) {
      await abrir(vacia.documentId);
      setPestana(destino);
      return;
    }
    setCreando(true);
    // No hay que volver a entregar la hoja preparada: esta llamada devuelve esa misma.
    preparada.current = null;
    const r = await crearConsulta({ membrete: membreteBase, ...(lugar ? { lugar, pantalla: estaPantalla() } : {}), ...(paciente ? { pacienteNombre: paciente.nombre, pacienteTelefono: paciente.telefono, caso: paciente.caso } : {}) } as Partial<Consulta> & { lugar?: string; pantalla?: string }).catch(() => ({ ok: false as const, error: "Sin conexión. Intenta de nuevo." }));
    setCreando(false);
    if (!r.ok) return toast.error(r.error);
    mostrarNueva(r.data, destino, lugar);
  }

  // En el mismo cuadro en que la hoja sustituye al campo provisional: pasa lo último escrito y el
  // teclado sigue ahí. Hacerlo después (en la respuesta) perdía letras.
  const idEnCurso = enCurso ? consulta?.documentId : null;
  useLayoutEffect(() => {
    const el = campoNombre.current;
    if (!idEnCurso || !el) return;
    const escrito = nombreAntesRef.current;
    nombreAntesRef.current = "";
    if (escrito) cambiar({ pacienteNombre: escrito });
    else if (el.value.trim()) return;
    el.focus({ preventScroll: true });
  }, [idEnCurso, cambiar]);

  function mostrarNueva(hoja: Consulta, destino: Destino, lugar?: string) {
    const r = { data: hoja };
    idActual.current = r.data.documentId;
    setConsulta(r.data);
    setEstado("guardado");
    setPestana(destino);
    setSignoActivo("ta");
    const curso = lugar ? { farmacia: lugar, desde: Date.now() } : null;
    setEnCurso(curso);
    setMasDatos(false);
    if (curso) {
      setFarmacia(curso.farmacia);
      try {
        window.sessionStorage.setItem(claveCurso(r.data.documentId), JSON.stringify(curso));
      } catch {}
      window.scrollTo({ top: 0 });
    }
    setLista((l) => [{ documentId: r.data.documentId, folio: r.data.folio, fecha: r.data.fecha, estado: r.data.estado, pacienteNombre: r.data.pacienteNombre ?? null, pacienteEdad: null, diagnostico: null, pedidoEstado: r.data.pedidoEstado }, ...l.filter((x) => x.documentId !== r.data.documentId)]);
    window.history.replaceState(null, "", `/dashboard/asistente/consulta?id=${r.data.documentId}`);
  }

  /** Termina la consulta abierta. false = falta el nombre o no se guardó (no se pierde nada). */
  async function terminar(): Promise<boolean> {
    if (!consulta) return false;
    if (!consulta.pacienteNombre?.trim()) {
      campoNombre.current?.focus();
      toast.info("Escribe el nombre del paciente para terminar.");
      return false;
    }
    if (!soltar(consulta.documentId)) cambiar({ estado: "cerrada" });
    return guardarYa();
  }

  /** Cambia de paciente al instante: la hoja anterior se guarda y se cierra por detrás. */
  async function siguiente(lugar: string) {
    if (!consulta) return;
    const lista = preparada.current;
    const sirve = lista && lista.lugar === lugar && lista.hoja.documentId !== consulta.documentId && Date.now() - lista.en < 2 * 3600_000;
    // Sin hoja lista, o con un guardado en camino que hay que respetar, va por el camino de siempre.
    if (!sirve || !consulta.pacienteNombre?.trim() || estado === "guardando" || estado === "error") {
      if (await terminar()) await nueva(undefined, "nota", lugar);
      return;
    }
    if (temporizador.current) clearTimeout(temporizador.current);
    temporizador.current = null;
    const { documentId, pacienteNombre, diagnostico } = consulta;
    const cambios = { ...pendientes.current.get(documentId), ...(soltar(documentId) ? {} : { estado: "cerrada" }) };
    pendientes.current.delete(documentId);
    preparada.current = null;
    setLista((l) => l.map((x) => (x.documentId === documentId ? { ...x, estado: "cerrada", pacienteNombre, diagnostico } : x)));
    mostrarNueva({ ...lista.hoja, membrete: membreteBase, fecha: new Date().toISOString() }, "nota", lugar);
    if (Object.keys(cambios).length) void cerrar({ id: documentId, nombre: pacienteNombre, cambios });
  }

  // Con el nombre ya guardado, se prepara la hoja del siguiente (antes Strapi devolvería esta misma).
  const idAbierta = consulta?.documentId;
  const conNombre = Boolean(consulta?.pacienteNombre?.trim());
  const lugarEnCurso = enCurso?.farmacia;
  useEffect(() => {
    if (!lugarEnCurso || !idAbierta || !conNombre || estado !== "guardado" || porCerrar.length || preparando.current) return;
    if (preparada.current && preparada.current.hoja.documentId !== idAbierta) return;
    preparando.current = true;
    void crearConsulta({ membrete: membreteBase, lugar: lugarEnCurso, pantalla: estaPantalla() } as Partial<Consulta> & { lugar?: string; pantalla?: string })
      .catch(() => null)
      .then((r) => {
        preparando.current = false;
        if (r?.ok && r.data.documentId !== idActual.current) preparada.current = { hoja: r.data, lugar: lugarEnCurso, en: Date.now() };
      });
  }, [lugarEnCurso, idAbierta, conNombre, estado, porCerrar.length, membreteBase]);

  // «Empezar» en Tu día (modo práctica) abre aquí la consulta de ese paciente.
  const nuevaRef = useRef(nueva);
  nuevaRef.current = nueva;

  // Desde Inicio, Agenda o el menú: `?nueva=1` (con lo que traiga, en sessionStorage) o `?membrete=1`.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get("membrete") === "1") {
      setEditarMembrete(true);
      window.history.replaceState(null, "", "/dashboard/asistente/consulta");
    }
    if (q.get("nueva") !== "1") return;
    window.history.replaceState(null, "", "/dashboard/asistente/consulta");
    const pedido = tomarPedido();
    if (pedido?.texto) setTextoInicial(pedido.texto);
    if (pedido?.lugar) setAbriendo(true);
    void nuevaRef.current(pedido?.paciente, pedido?.paso ?? "nota", pedido?.lugar).then(() => { 
      setNombreAntes("");
      setAbriendo(false);
      if (pedido?.coordinar && idActual.current) setCoordinar(true); });
    // La pantalla pudo venir ya cargada desde Inicio: la lista se pone al día sin detener nada.
    if (pedido?.lugar) setTimeout(() => void listarConsultas().catch(() => null).then((r) => { if (r?.ok) setLista(r.data); }), 2500);
  }, []);
  useEffect(() => {
    const alPedir = (e: Event) => {
      void nuevaRef.current((e as CustomEvent<NuevaConsultaDe>).detail);
      document.getElementById("consultorio")?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    window.addEventListener(EVENTO_NUEVA_CONSULTA, alPedir);
    return () => window.removeEventListener(EVENTO_NUEVA_CONSULTA, alPedir);
  }, []);

  useEffect(() => {
    const q = busqueda.trim();
    if (!q) return;
    const t = setTimeout(async () => {
      const r = await listarConsultas(q);
      if (r.ok) setLista(r.data);
    }, 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  function cambiarSigno(k: keyof Signos, v: string) {
    if (!consulta) return;
    const signos: Signos = { ...(consulta.signos ?? {}), [k]: v };
    if (k === "peso" || k === "talla") {
      const r = imc(signos.peso, signos.talla);
      signos.imc = r ? String(r.valor) : "";
    }
    cambiar({ signos });
  }

  async function imprimir(contenido: ContenidoHoja) {
    await guardarYa();
    setHoja(contenido);
    // Un cuadro para que React pinte la hoja antes de abrir el diálogo de impresión.
    setTimeout(() => window.print(), 150);
  }

  imprimirRef.current = () => {
    if (consulta) void imprimir({ tipo: "receta" });
  };

  const vacias = lista.filter((c) => esVacia(c) && c.documentId !== consulta?.documentId).length;
  const etiquetaGuardado = { guardado: "Guardado", pendiente: "Sin guardar…", guardando: "Guardando…", error: "Sin guardar" }[estado];

  return (
    <div id="consultorio" className="min-w-0 scroll-mt-4 space-y-4 max-sm:[&_[role=button]]:min-h-[44px] max-sm:[&_a]:min-h-[44px] max-sm:[&_a]:inline-flex max-sm:[&_a]:items-center max-sm:[&_button]:min-h-[44px] max-sm:[&_button]:min-w-[44px] max-sm:[&_select]:min-h-[44px]" style={{ "--tema": colorTema } as React.CSSProperties}>
    <div className="grid min-w-0 gap-4 lg:grid-cols-[17rem_minmax(0,1fr)]">
      <aside className={`space-y-3 ${consulta && !enCurso ? "" : "order-2 lg:order-none"}`}>
        {/* Un solo «Nueva consulta» a la vista: sin consulta abierta lo da la tarjeta de «Empezar». */}
        {consulta && (
          <Button className="h-11 w-full rounded-full bg-[var(--tema,#0E9AA7)] font-semibold text-white hover:brightness-95" onClick={() => nueva()} disabled={creando}>
            {creando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Plus className="mr-1 h-4 w-4" />} Nueva consulta
          </Button>
        )}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Paciente, folio o teléfono" className="pl-9" />
        </div>
        <div className="max-h-[60vh] space-y-1 overflow-auto">
          {lista.length === 0 && <p className="px-2 text-sm text-muted-foreground">Aún no hay consultas.</p>}
          {lista.filter((c) => verVacias || !esVacia(c) || c.documentId === consulta?.documentId).map((c) => (
            <button
              key={c.documentId}
              type="button"
              onClick={() => abrir(c.documentId)}
              className={`w-full rounded-lg px-3 py-2 text-left text-sm transition hover:bg-background ${consulta?.documentId === c.documentId ? "bg-background shadow-sm ring-1 ring-primary/30" : ""}`}
            >
              <span className="flex items-center gap-1.5 truncate font-medium">
                {c.esEjemplo && <span className="shrink-0 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold tracking-wide text-amber-800">EJEMPLO</span>}
                <span className="truncate">{(c.esEjemplo ? c.pacienteNombre?.replace(/^EJEMPLO\s*·\s*/i, "") : c.pacienteNombre) || "Sin nombre"}</span>
              </span>
              <span className="block truncate text-xs text-muted-foreground">
                {fechaLarga(c.fecha)} · {c.diagnostico || c.folio}
                {c.pedidoEstado === "pendiente" ? " · en farmacia" : c.pedidoEstado === "surtido" ? " · surtida" : ""}
              </span>
            </button>
          ))}
          {vacias > 0 && (
            <button type="button" onClick={() => setVerVacias((v) => !v)} className="w-full px-3 py-1.5 text-left text-xs text-slate-500 hover:text-[#102443]">
              {verVacias ? "Ocultar consultas vacías" : `${vacias} ${vacias === 1 ? "consulta vacía" : "consultas vacías"} (sin paciente ni nota)`}
            </button>
          )}
        </div>
        <button type="button" onClick={() => setEditarMembrete(true)} className="flex items-center gap-1 px-2 text-xs text-primary underline-offset-4 hover:underline">
          <Settings2 className="h-3.5 w-3.5" /> Mis datos para la hoja (cédula, especialidad…)
        </button>
      </aside>

      {!consulta && abriendo ? (
        <section className="rounded-2xl border bg-background p-4" aria-busy="true">
          <p className="flex items-center gap-2 text-base font-semibold text-[#102443]"><Loader2 className="h-5 w-5 animate-spin text-[#2459E8]" /> Abriendo la consulta…</p>
          <Input autoFocus value={nombreAntes} onChange={(e) => { nombreAntesRef.current = e.target.value; setNombreAntes(e.target.value); }} placeholder="Nombre del paciente" className="mt-3 h-11 text-base font-semibold" />
        </section>
      ) : !consulta ? (
        <SiguientePaciente siguientes={siguientes} creando={creando} onEmpezar={(c) => nueva(c ? { nombre: c.paciente ?? undefined, telefono: c.telefono ?? undefined, caso: c.caso } : undefined)} />
      ) : (
        <section className="min-w-0 space-y-4">
          {enCurso && (
            <BarraConsulta
              consulta={consulta.documentId}
              farmacia={enCurso.farmacia}
              desde={enCurso.desde}
              recetaSinEnviar={(consulta.receta ?? []).length > 0 && consulta.pedidoEstado === "sin_pedido"}
              porGuardar={porCerrar.map((x) => x.nombre)}
              onSiguiente={() => siguiente(enCurso.farmacia)}
              onTerminar={async () => {
                if (await terminar()) router.push("/dashboard/asistente/inicio");
              }}
              onReferir={() => setCoordinar(true)}
              onEstudios={() => setPestana("documentos")}
              onSeguimiento={() => setPestana("farmacia")}
            />
          )}
          <div className="rounded-2xl border bg-background p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs text-muted-foreground">
                {consulta.folio} · {fechaLarga(consulta.fecha)}
                {consulta.caso?.caseNumber && <span className="ml-2 rounded-full bg-[#00B7AD]/12 px-2 py-0.5 font-semibold text-[#007f78]">Caso {consulta.caso.caseNumber}</span>}
                <span className={`ml-2 inline-flex items-center gap-1 ${estado === "error" ? "text-red-600" : ""}`}>
                  {estado === "guardado" ? <Check className="h-3 w-3" /> : estado === "guardando" ? <Loader2 className="h-3 w-3 animate-spin" /> : null}
                  {etiquetaGuardado}
                </span>
              </p>
              {!consulta.esEjemplo && !enCurso && (
                <button type="button" onClick={() => setCoordinar(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#102443] px-4 text-xs font-bold text-white hover:brightness-110">
                  Coordinar con Lymbika
                </button>
              )}
            </div>
            {consulta.esEjemplo && (
              <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-200">
                <span className="mr-1.5 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold tracking-wide">EJEMPLO</span>
                Practica aquí: escribe, dicta, receta e imprime. No cuenta en reportes, no va a la farmacia ni avisa al equipo.
              </p>
            )}
            <div className="mt-3 grid items-center gap-2 sm:grid-cols-[auto_2fr_1fr_auto_1.2fr]">
              <span className="hidden h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary sm:flex">{iniciales(consulta.pacienteNombre)}</span>
              <Input ref={campoNombre} value={consulta.pacienteNombre ?? ""} onChange={(e) => cambiar({ pacienteNombre: e.target.value })} placeholder="Nombre del paciente" className="h-11 text-base font-semibold" />
              {(!enCurso || masDatos) && <>
              <Input value={consulta.pacienteEdad ?? ""} onChange={(e) => cambiar({ pacienteEdad: e.target.value })} placeholder="Edad (34 años)" />
              <div className="flex gap-1">
                {(["F", "M"] as const).map((x) => (
                  <button key={x} type="button" onClick={() => cambiar({ pacienteSexo: consulta.pacienteSexo === x ? null : x })} className={`h-10 w-10 rounded-md border text-sm ${consulta.pacienteSexo === x ? "border-primary bg-primary text-primary-foreground" : ""}`}>
                    {x}
                  </button>
                ))}
              </div>
              <Input value={consulta.pacienteTelefono ?? ""} onChange={(e) => cambiar({ pacienteTelefono: e.target.value })} placeholder={consulta.esEjemplo ? "Sin WhatsApp (ejemplo)" : "WhatsApp (10 dígitos)"} inputMode="tel" disabled={Boolean(consulta.esEjemplo)} />
              </>}
            </div>
            <Input value={consulta.alergias ?? ""} onChange={(e) => cambiar({ alergias: e.target.value })} placeholder="Alergias" className="mt-2 border-red-200 placeholder:text-red-300" />
            {enCurso && !masDatos && <button type="button" onClick={() => setMasDatos(true)} className="mt-1 min-h-11 text-sm font-semibold text-[#2459E8]">Edad, sexo y WhatsApp</button>}
          </div>

          {esQuirurgica(consulta.membrete?.especialidad ?? membreteBase.especialidad) && <Cirugia
            key={`cirugia-${consulta.documentId}`}
            consulta={consulta}
            hoy={hoy}
            guardar={(documentos) => cambiar({ documentos })}
            imprimir={(d) => imprimir({ tipo: "documento", ...d })}
            coordinar={() => setCoordinar(true)}
            seguimiento={() => setPestana("farmacia")}
          />}

          <Agente
            key={consulta.documentId}
            consulta={consulta}
            inicial={textoInicial}
            sinFoco={Boolean(enCurso)}
            onInicialUsado={() => setTextoInicial(null)}
            hoy={hoy}
            farmacia={farmacia}
            onCambiar={cambiar}
            onEmpieza={() => acomodando.current.set(consulta.documentId, { nombre: consulta.pacienteNombre, soltada: false, cerrar: false })}
            onPlan={(calcular, dictado) => planDe(consulta.documentId, calcular, dictado)}
            onIr={setPestana}
            onImprimir={(d) => imprimir({ tipo: "documento", ...d })}
            antes={guardarYa}
            onArchivos={(archivos) => setConsulta((c) => (c && c.documentId === consulta.documentId ? { ...c, archivos } : c))}
            onActualizada={(c) => {
              setConsulta((x) => (x && x.documentId === c.documentId ? c : x));
              setLista((l) => l.map((x) => (x.documentId === c.documentId ? { ...x, pedidoEstado: c.pedidoEstado } : x)));
            }}
          />

          <nav className="grid grid-cols-5 gap-1 rounded-2xl bg-navy/[0.06] p-1 sm:rounded-full">
            {PESTANAS.map((p) => {
              const listo = pasoListo(p.id, consulta);
              const activo = pestana === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPestana(p.id)}
                  className={`relative flex flex-col items-center gap-1 rounded-xl px-1 sm:rounded-full py-2 text-xs transition sm:flex-row sm:justify-center sm:gap-2 sm:text-sm ${activo ? "font-semibold text-foreground" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {activo && <motion.span layoutId="paso-activo" className="absolute inset-0 rounded-xl bg-background shadow-sm sm:rounded-full" transition={{ type: "spring", bounce: 0.2, duration: 0.4 }} />}
                  <span className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold ${listo ? "bg-[#D7F53B] text-navy" : activo ? "bg-[var(--tema,#0E9AA7)] text-white" : "bg-white text-navy/70"}`}>
                    {listo ? <Check className="h-3.5 w-3.5" /> : p.paso ?? <p.icono className="h-3.5 w-3.5" />}
                  </span>
                  <span className="relative sm:hidden">{p.corto}</span>
                  <span className="relative hidden sm:inline">{p.titulo}</span>
                </button>
              );
            })}
          </nav>

          <AnimatePresence mode="wait">
          <motion.div key={pestana} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
          {pestana === "nota" && (
            <div className="space-y-4">
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
                {SIGNOS.map((s) => {
                  const n = nivelSigno(s.k, consulta.signos?.[s.k]);
                  const color = n.nivel === "alerta" ? "border-red-400 bg-red-50 text-red-800" : n.nivel === "atencion" ? "border-amber-400 bg-amber-50 text-amber-900" : "";
                  return (
                    <div key={s.k} className="space-y-1">
                      <Label className="text-xs text-muted-foreground">{s.t}</Label>
                      <Input value={consulta.signos?.[s.k] ?? ""} onChange={(e) => cambiarSigno(s.k, e.target.value)} onFocus={() => setSignoActivo(s.k)} placeholder={s.p} className={`h-10 px-2 text-center font-semibold transition-colors ${color} ${signoActivo === s.k ? "ring-2 ring-[var(--tema,#0E9AA7)]" : ""}`} inputMode={s.k === "ta" ? "text" : "decimal"} />
                      {n.etiqueta && <p className={`text-[11px] font-medium ${n.nivel === "alerta" ? "text-red-700" : "text-amber-700"}`}>{n.etiqueta}</p>}
                    </div>
                  );
                })}
              </div>
              {signoActivo && VALORES_SIGNO[signoActivo] && (
                <div className="-mt-1 space-y-1 rounded-2xl bg-[color-mix(in_srgb,var(--tema,#0E9AA7)_8%,white)] p-2">
                  <p className="px-1 text-xs font-semibold text-navy/70">{SIGNOS.find((x) => x.k === signoActivo)?.t}: toca el valor</p>
                  <OpcionesRapidas
                    titulo={`Valores de ${signoActivo}`}
                    opciones={VALORES_SIGNO[signoActivo] ?? []}
                    marcada={(o) => consulta.signos?.[signoActivo] === o}
                    onElegir={(o) => {
                      const k = signoActivo;
                      cambiarSigno(k, consulta.signos?.[k] === o ? "" : o);
                      if (consulta.signos?.[k] !== o) setSignoActivo(SIGUIENTE_SIGNO[k] ?? null);
                    }}
                  />
                </div>
              )}
              {consulta.signos?.imc && <p className="-mt-1 inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">IMC {consulta.signos.imc}</p>}

              {CAMPOS_NOTA.map((c) => (
                <div key={c.campo} className="space-y-1">
                  <Label className="text-sm font-medium">{c.titulo}</Label>
                  <Textarea value={consulta[c.campo] ?? ""} onChange={(e) => cambiar({ [c.campo]: e.target.value })} rows={c.filas} placeholder={c.ayuda} />
                  <OpcionesRapidas
                    titulo={c.titulo}
                    opciones={opcionesCampo(c.campo, consulta, consulta.membrete?.especialidad ?? membreteBase.especialidad)}
                    marcada={(o) => contiene(consulta[c.campo], o)}
                    onElegir={(o) => cambiar({ [c.campo]: alternar(c.campo, consulta[c.campo], o) })}
                  />
                </div>
              ))}
            </div>
          )}

          {pestana === "receta" && (
            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_20rem]">
              <Receta consulta={consulta} farmacia={farmacia} frecuentes={datos.frecuentes} porDiagnostico={datos.porDiagnostico} especialidad={consulta.membrete?.especialidad ?? membreteBase.especialidad} onCambiar={cambiar} />
              <div className="hidden xl:block">
                <div className="sticky top-4">
                  <VistaHoja consulta={consulta} contenido={{ tipo: "receta" }} />
                </div>
              </div>
            </div>
          )}

          {pestana === "documentos" && (
            <Documentos consulta={consulta} hoy={hoy} onGuardar={(documentos) => cambiar({ documentos })} onImprimir={(d) => imprimir({ tipo: "documento", ...d })} />
          )}

          {pestana === "calculadoras" && <Calculadoras key={consulta.documentId} consulta={consulta} hoy={hoy} />}

          {pestana === "farmacia" && (
            <Seguimiento
              key={consulta.documentId}
              consulta={consulta}
              datos={datos}
              farmacia={farmacia}
              onFarmacia={setFarmacia}
              hoy={hoy}
              antes={guardarYa}
              onActualizada={(c) => {
                setConsulta((x) => (x && x.documentId === c.documentId ? c : x));
                setLista((l) => l.map((x) => (x.documentId === c.documentId ? { ...x, pedidoEstado: c.pedidoEstado } : x)));
              }}
            />
          )}
          </motion.div>
          </AnimatePresence>

          <div className="sticky bottom-0 z-10 -mx-2 mt-2 border-t bg-slate-50/95 px-2 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:bg-background/95 sm:px-3">
            <div className="grid grid-cols-3 gap-2">
              <Button variant="outline" className="h-14 flex-col gap-0.5 px-1 sm:h-12 sm:flex-row sm:gap-0" onClick={() => imprimir({ tipo: "receta" })} disabled={!(consulta.receta ?? []).length && !consulta.indicaciones}>
                <Printer className="h-5 w-5 sm:mr-1.5" /> <span className="truncate text-xs sm:text-sm">Imprimir<span className="hidden sm:inline"> receta</span></span>
              </Button>
              <Button variant="outline" className="h-14 flex-col gap-0.5 px-1 sm:h-12 sm:flex-row sm:gap-0" onClick={() => setPestana("farmacia")}>
                <Send className="h-5 w-5 sm:mr-1.5" /> <span className="truncate text-xs sm:text-sm">Farmacia</span>
              </Button>
              <Button className="h-14 flex-col gap-0.5 px-1 sm:h-12 sm:flex-row sm:gap-0" onClick={() => setPestana("farmacia")}>
                <MessageCircle className="h-5 w-5 sm:mr-1.5" /> <span className="truncate text-xs sm:text-sm">Seguimiento</span>
              </Button>
            </div>
          </div>

          <Hoja consulta={consulta} contenido={hoja} />
        </section>
      )}

      {consulta && !consulta.esEjemplo && (
        <CoordinarLymbika
          abierto={coordinar}
          consulta={consulta}
          especialidad={consulta.membrete?.especialidad ?? membreteBase.especialidad ?? null}
          antes={guardarYa}
          onCerrar={() => setCoordinar(false)}
          onLigada={(caso, p) => setConsulta((c) => (c && c.documentId === consulta.documentId ? { ...c, caso, pacienteNombre: c.pacienteNombre?.trim() ? c.pacienteNombre : p.nombre, pacienteTelefono: c.pacienteTelefono || p.telefono } : c))}
        />
      )}

      <EditarMembrete
        abierto={editarMembrete}
        inicial={consulta?.membrete ?? membreteBase}
        onCerrar={() => setEditarMembrete(false)}
        onGuardar={(m) => {
          setMembreteBase(m);
          if (consulta) cambiar({ membrete: m });
          setEditarMembrete(false);
          // Se guardan también en su usuario: valen aunque no haya consulta abierta (antes se perdían al recargar).
          void guardarMembrete(m).then((r) => (r.ok ? toast.success("Tus datos quedan en esta y en tus siguientes consultas.") : toast.error(r.error)));
        }}
      />
    </div>
    </div>
  );
}

const CAMPOS_MEMBRETE: { k: keyof Membrete; t: string }[] = [
  { k: "nombre", t: "Nombre como sale en la receta" },
  { k: "especialidad", t: "Especialidad" },
  { k: "cedula", t: "Cédula profesional" },
  { k: "cedulaEspecialidad", t: "Cédula de especialidad" },
  { k: "universidad", t: "Universidad" },
  { k: "telefono", t: "Teléfono" },
  { k: "direccion", t: "Dirección del consultorio" },
  { k: "correo", t: "Correo" },
];

function EditarMembrete({ abierto, inicial, onCerrar, onGuardar }: { abierto: boolean; inicial: Membrete; onCerrar: () => void; onGuardar: (m: Membrete) => void }) {
  const [m, setM] = useState<Membrete>(inicial);
  useEffect(() => {
    if (abierto) setM(inicial);
  }, [abierto, inicial]);
  return (
    <Dialog open={abierto} onOpenChange={(v) => !v && onCerrar()}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Mis datos para la hoja</DialogTitle>
        </DialogHeader>
        <div className="grid gap-2 sm:grid-cols-2">
          {CAMPOS_MEMBRETE.map((c) => (
            <div key={c.k} className={`space-y-1 ${c.k === "direccion" || c.k === "nombre" ? "sm:col-span-2" : ""}`}>
              <Label className="text-xs">{c.t}</Label>
              <Input value={m[c.k] ?? ""} onChange={(e) => setM({ ...m, [c.k]: e.target.value })} />
            </div>
          ))}
        </div>
        <Button onClick={() => onGuardar(m)}>Guardar</Button>
      </DialogContent>
    </Dialog>
  );
}

/**
 * Lo primero al abrir el consultorio: el siguiente paciente de hoy con «Empezar» (abre su consulta
 * con nombre, teléfono y caso). Sin citas, una sola acción para empezar una consulta.
 */
function SiguientePaciente({ siguientes, creando, onEmpezar }: { siguientes: CitaDelDia[]; creando: boolean; onEmpezar: (c?: CitaDelDia) => void }) {
  const hora = (iso: string) => new Intl.DateTimeFormat("es-MX", { hour: "numeric", minute: "2-digit", timeZone: "America/Ciudad_Juarez" }).format(new Date(iso));
  const [primero, ...resto] = siguientes;
  return (
    <div className="min-w-0 space-y-3 rounded-3xl border border-slate-200 bg-white p-4 sm:p-6">
      {primero ? (
        <>
          <p className="text-xs font-bold uppercase tracking-wide text-[#2459E8]">Siguiente paciente · {hora(primero.inicio)}</p>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-xl font-bold text-[#102443]">{primero.paciente || primero.folio || "Paciente"}</p>
              <p className="text-sm text-slate-500">{primero.confirmada ? "Confirmó su cita" : "Cita sin confirmar"}</p>
            </div>
            <Button className="h-12 rounded-full bg-[#2459E8] px-7 text-base font-bold text-white hover:brightness-95" onClick={() => onEmpezar(primero)} disabled={creando}>
              {creando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null} Empezar
            </Button>
          </div>
          {resto.length > 0 && (
            <ul className="divide-y divide-slate-100 border-t border-slate-100 pt-1">
              {resto.slice(0, 4).map((c) => (
                <li key={`${c.caso}-${c.inicio}`} className="flex items-center justify-between gap-2 py-2 text-sm">
                  <span className="min-w-0 truncate"><span className="font-semibold text-[#102443]">{hora(c.inicio)}</span> · {c.paciente || c.folio || "Paciente"}</span>
                  <button type="button" onClick={() => onEmpezar(c)} disabled={creando} className="shrink-0 text-xs font-semibold text-[#2459E8] hover:underline">Empezar</button>
                </li>
              ))}
            </ul>
          )}
          <button type="button" onClick={() => onEmpezar()} disabled={creando} className="text-sm font-semibold text-slate-600 hover:text-[#102443]">
            Otro paciente (sin cita)
          </button>
        </>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-bold text-[#102443]">{creando ? "Abriendo la consulta…" : "Sin citas para hoy"}</p>
            <p className="text-sm text-slate-500">Escribe o dicta todo revuelto: la nota, la receta y los documentos se ordenan solos.</p>
          </div>
          <Button className="h-12 rounded-full bg-[#2459E8] px-7 text-base font-bold text-white hover:brightness-95" onClick={() => onEmpezar()} disabled={creando}>
            {creando ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : null} Empezar
          </Button>
        </div>
      )}
    </div>
  );
}
