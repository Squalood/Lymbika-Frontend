import Link from "next/link";

/** Pie legal de la ficha de clínica: aviso de COFEPRIS/precios + aviso de privacidad. */
export default function ClinicLegal({ textos, privacidad }: { textos: (string | null | undefined)[]; privacidad: string }) {
  const lineas = textos.filter(Boolean);
  return (
    <p className="pt-8 text-xs leading-relaxed text-muted-foreground">
      {lineas.join(" · ")}
      {lineas.length > 0 && " · "}
      <Link href="/privacidad" className="underline">
        {privacidad}
      </Link>
    </p>
  );
}
