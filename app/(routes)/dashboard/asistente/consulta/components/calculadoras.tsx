"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cockcroftGault, dosisPorPeso, embarazoPorFum, imc, presionMedia, superficieCorporal } from "../calculos";
import { fechaLarga } from "../plantillas";
import type { Consulta } from "../tipos";

function Campo({ label, value, onChange, placeholder, type = "text" }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      <Input type={type} inputMode={type === "text" ? "decimal" : undefined} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="h-9" />
    </div>
  );
}

function Tarjeta({ titulo, children, resultado }: { titulo: string; children: React.ReactNode; resultado: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-background p-4">
      <p className="mb-3 font-semibold">{titulo}</p>
      <div className="grid grid-cols-2 gap-2">{children}</div>
      <div className="mt-3 min-h-6 rounded-lg bg-slate-50 px-3 py-2 text-sm">{resultado ?? <span className="text-muted-foreground">Completa los datos</span>}</div>
    </div>
  );
}

/** Calculadoras con los datos de la consulta ya puestos (peso, talla, TA, edad). */
export default function Calculadoras({ consulta, hoy }: { consulta: Consulta; hoy: string }) {
  const s = consulta.signos ?? {};
  const [peso, setPeso] = useState(s.peso ?? "");
  const [talla, setTalla] = useState(s.talla ?? "");
  const [mgKg, setMgKg] = useState("");
  const [mgPres, setMgPres] = useState("");
  const [mlPres, setMlPres] = useState("5");
  const [tope, setTope] = useState("");
  const [edad, setEdad] = useState((consulta.pacienteEdad ?? "").match(/\d+/)?.[0] ?? "");
  const [creat, setCreat] = useState("");
  const [sexo, setSexo] = useState<"F" | "M">(consulta.pacienteSexo === "F" ? "F" : "M");
  const [fum, setFum] = useState("");
  const [ta, setTa] = useState(s.ta ?? "");

  const rImc = imc(peso, talla);
  const sc = superficieCorporal(peso, talla);
  const dosis = dosisPorPeso(peso, mgKg, mgPres, mlPres, tope);
  const cg = cockcroftGault(edad, peso, creat, sexo);
  const emb = embarazoPorFum(fum, hoy);
  const [sis, dia] = ta.split("/");
  const pam = presionMedia(sis, dia);

  return (
    <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
      <Tarjeta titulo="IMC y superficie corporal" resultado={rImc && <>IMC <b>{rImc.valor}</b> ({rImc.categoria}){sc ? <> · SC <b>{sc}</b> m²</> : null}</>}>
        <Campo label="Peso (kg)" value={peso} onChange={setPeso} />
        <Campo label="Talla (cm o m)" value={talla} onChange={setTalla} />
      </Tarjeta>

      <Tarjeta
        titulo="Dosis por peso"
        resultado={dosis && <>
          <b>{dosis.mg} mg</b> por toma{dosis.ml !== null ? <> = <b>{dosis.ml} ml</b></> : null}
          {dosis.topado && <span className="block text-xs text-amber-700">Se limitó a la dosis máxima que pusiste.</span>}
        </>}
      >
        <Campo label="Peso (kg)" value={peso} onChange={setPeso} />
        <Campo label="mg/kg por toma" value={mgKg} onChange={setMgKg} />
        <Campo label="Presentación: mg" value={mgPres} onChange={setMgPres} placeholder="250" />
        <Campo label="en ml" value={mlPres} onChange={setMlPres} />
        <Campo label="Dosis máxima (mg, opcional)" value={tope} onChange={setTope} />
      </Tarjeta>

      <Tarjeta titulo="Depuración de creatinina (Cockcroft-Gault)" resultado={cg !== null && <><b>{cg}</b> ml/min</>}>
        <Campo label="Edad (años)" value={edad} onChange={setEdad} />
        <Campo label="Peso (kg)" value={peso} onChange={setPeso} />
        <Campo label="Creatinina (mg/dL)" value={creat} onChange={setCreat} />
        <div className="space-y-1">
          <Label className="text-xs text-muted-foreground">Sexo</Label>
          <div className="flex gap-1">
            {(["F", "M"] as const).map((x) => (
              <button key={x} type="button" onClick={() => setSexo(x)} className={`h-9 flex-1 rounded-md border text-sm ${sexo === x ? "border-primary bg-primary text-primary-foreground" : ""}`}>
                {x === "F" ? "Mujer" : "Hombre"}
              </button>
            ))}
          </div>
        </div>
      </Tarjeta>

      <Tarjeta titulo="Embarazo por FUM" resultado={emb && <><b>{emb.semanas} semanas {emb.dias} días</b> · FPP {fechaLarga(emb.fpp)}</>}>
        <Campo label="Fecha de última menstruación" value={fum} onChange={setFum} type="date" />
      </Tarjeta>

      <Tarjeta titulo="Presión arterial media" resultado={pam !== null && <><b>{pam}</b> mmHg</>}>
        <Campo label="TA (120/80)" value={ta} onChange={setTa} />
      </Tarjeta>
    </div>
  );
}
