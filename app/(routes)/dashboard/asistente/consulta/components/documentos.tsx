"use client";

import { useState } from "react";
import { FileText, Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DOCUMENTOS, fechaLarga, textoDocumento, type ParametrosDocumento } from "../plantillas";
import type { Consulta, Documento, TipoDocumento } from "../tipos";

/**
 * Certificados, constancias, reposo, justificantes, solicitud de estudios y
 * notas: se elige, se llenan 1 o 2 datos, sale el borrador con los datos de
 * la consulta, el doctor lo corrige y se guarda e imprime con la hoja.
 */
export default function Documentos({
  consulta,
  hoy,
  onGuardar,
  onImprimir,
}: {
  consulta: Consulta;
  hoy: string;
  onGuardar: (documentos: Documento[]) => void;
  onImprimir: (d: { titulo: string; texto: string }) => void;
}) {
  const [tipo, setTipo] = useState<TipoDocumento | null>(null);
  const [p, setP] = useState<ParametrosDocumento>({ dias: 1, desde: hoy });
  const [titulo, setTitulo] = useState("");
  const [texto, setTexto] = useState("");
  const guardados = consulta.documentos ?? [];

  function elegir(t: TipoDocumento) {
    const def = DOCUMENTOS.find((d) => d.tipo === t);
    setTipo(t);
    setTitulo(def?.titulo ?? "Documento");
    setTexto(textoDocumento(t, consulta, hoy, p));
  }

  function cambiarParametro(cambios: ParametrosDocumento) {
    const nuevo = { ...p, ...cambios };
    setP(nuevo);
    if (tipo) setTexto(textoDocumento(tipo, consulta, hoy, nuevo));
  }

  function guardarEImprimir() {
    if (!tipo || !texto.trim()) return;
    const doc: Documento = { tipo, titulo: titulo.trim() || "Documento", texto: texto.trim(), creadoEn: new Date().toISOString() };
    onGuardar([...guardados, doc]);
    onImprimir({ titulo: doc.titulo, texto: doc.texto });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-2 md:grid-cols-3">
        {DOCUMENTOS.map((d) => (
          <button
            key={d.tipo}
            type="button"
            onClick={() => elegir(d.tipo)}
            className={`rounded-xl border p-3 text-left transition hover:border-primary ${tipo === d.tipo ? "border-primary bg-primary/5" : "bg-background"}`}
          >
            <p className="font-medium">{d.titulo}</p>
            <p className="text-xs text-muted-foreground">{d.descripcion}</p>
          </button>
        ))}
      </div>

      {tipo && (
        <div className="space-y-3 rounded-xl border bg-background p-4">
          <div className="grid gap-2 sm:grid-cols-3">
            {(tipo === "incapacidad" || tipo === "justificante") && (
              <div className="space-y-1">
                <Label className="text-xs">Días</Label>
                <Input type="number" min={1} max={90} value={p.dias ?? 1} onChange={(e) => cambiarParametro({ dias: Number(e.target.value) || 1 })} />
              </div>
            )}
            {tipo === "incapacidad" && (
              <div className="space-y-1">
                <Label className="text-xs">Desde</Label>
                <Input type="date" value={p.desde ?? hoy} onChange={(e) => cambiarParametro({ desde: e.target.value })} />
              </div>
            )}
            {tipo === "constancia" && (
              <>
                <div className="space-y-1">
                  <Label className="text-xs">Llegó</Label>
                  <Input type="time" value={p.horaEntrada ?? ""} onChange={(e) => cambiarParametro({ horaEntrada: e.target.value })} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">Salió</Label>
                  <Input type="time" value={p.horaSalida ?? ""} onChange={(e) => cambiarParametro({ horaSalida: e.target.value })} />
                </div>
              </>
            )}
            {tipo === "justificante" && (
              <div className="space-y-1 sm:col-span-2">
                <Label className="text-xs">Escuela o empresa</Label>
                <Input value={p.institucion ?? ""} onChange={(e) => cambiarParametro({ institucion: e.target.value })} />
              </div>
            )}
            {tipo === "certificado" && (
              <div className="space-y-1 sm:col-span-3">
                <Label className="text-xs">Para qué (opcional)</Label>
                <Input value={p.proposito ?? ""} onChange={(e) => cambiarParametro({ proposito: e.target.value })} placeholder="actividades laborales, deportivas, escolares…" />
              </div>
            )}
            {tipo === "estudios" && (
              <div className="space-y-1 sm:col-span-3">
                <Label className="text-xs">Estudios (uno por línea o separados por coma)</Label>
                <Textarea rows={3} value={p.estudios ?? ""} onChange={(e) => cambiarParametro({ estudios: e.target.value })} placeholder="Biometría hemática, Química sanguínea de 6 elementos, Radiografía de tórax PA" />
              </div>
            )}
          </div>
          <Input value={titulo} onChange={(e) => setTitulo(e.target.value)} className="font-semibold" />
          <Textarea value={texto} onChange={(e) => setTexto(e.target.value)} rows={10} placeholder="Escribe el documento" />
          <p className="text-xs text-muted-foreground">Revisa y corrige el texto; lo que está entre [corchetes] lo completas tú.</p>
          <Button type="button" onClick={guardarEImprimir} disabled={!texto.trim()}>
            <Printer className="mr-1 h-4 w-4" /> Guardar e imprimir
          </Button>
        </div>
      )}

      {guardados.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-medium">Documentos de esta consulta</p>
          {guardados.map((d, i) => (
            <div key={i} className="flex items-center justify-between gap-2 rounded-lg border bg-background px-3 py-2">
              <span className="flex min-w-0 items-center gap-2">
                <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span className="truncate">{d.titulo}</span>
                <span className="shrink-0 text-xs text-muted-foreground">{fechaLarga(d.creadoEn)}</span>
              </span>
              <Button type="button" variant="ghost" size="sm" onClick={() => onImprimir({ titulo: d.titulo, texto: d.texto })}>
                <Printer className="mr-1 h-4 w-4" /> Imprimir
              </Button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
