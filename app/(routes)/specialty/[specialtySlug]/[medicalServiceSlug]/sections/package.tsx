import Link from "next/link";
import { Check, MoveRight } from "lucide-react";
import { MedicalServiceType } from "@/types/medical-service";
import { Button } from "@/components/ui/button";
import { getPackageItems } from "@/lib/package-items";
import { hospitalDeConceptos } from "@/lib/case/opciones";
import { mensualidadMinima } from "@/lib/financiamiento";
import { formatPrice } from "@/lib/format-price";
import { FONDO_RED } from "@/components/features/home-v3/contenido";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
} from "@/components/ui/carousel";

export default function Package({ service }: { service: MedicalServiceType }) {
  const serviceRates = service.service_rates ?? [];
  const t = service.landingTexts;
  const packageRates = serviceRates.filter((r) => getPackageItems(r).length > 0);
  if (packageRates.length === 0) return null;

  return (
    <section id="package" className="w-full py-4 px-4 md:px-8 max-w-6xl mx-auto space-y-8">
      <div className="space-y-3 text-center">
        <span className="text-xs font-bold tracking-widest uppercase text-primary">
          {t?.package_label_section ?? "Inversión"}
        </span>
        <h2 className="text-2xl md:text-3xl font-bold text-foreground leading-snug">
          {t?.package_title ?? "Todo incluido, sin sorpresas"}
        </h2>
      </div>

      <Carousel opts={{ align: "center", loop: false }} className="w-full relative">
        <CarouselContent className="-ml-4">
          {packageRates.map((rate, i) => {
            const packageItems = getPackageItems(rate);
            // El paquete abre «Coordinar mi caso» con la cirugía y su hospital ya elegidos (antes
            // iba a /schedules, que ahora redirige a la farmacia de Juárez: el paciente se salía).
            const hospital = hospitalDeConceptos(packageItems);
            const coordinar = `/case/start?servicio=${encodeURIComponent(service.slug)}${hospital ? `&hospital=${encodeURIComponent(hospital)}` : ""}`;
            return (
            <CarouselItem key={rate.id ?? i} className="pl-4 basis-[88%] sm:basis-1/2 mx-auto">
              <div className="rounded-3xl overflow-hidden border bg-white shadow-sm flex flex-col h-full">
                {/* Header oscuro */}
                <div className="px-6 pt-6 pb-5 space-y-3" style={FONDO_RED}>
                  {rate.package_label && (
                    <span className="inline-flex text-xs font-semibold uppercase tracking-widest px-3 py-1 rounded-full bg-white/20 text-white">
                      {rate.package_label}
                    </span>
                  )}
                  <div>
                    <h3 className="text-xl font-bold text-white">
                      {rate.doctor?.doctorName ?? service.name}
                    </h3>
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-4xl font-extrabold text-white">
                      ${rate.price.toLocaleString("es-MX")}
                    </span>
                    <span className="text-sm text-white/60">MXN</span>
                  </div>
                  {service.type === "procedure" && mensualidadMinima(rate.price) && (
                    <p className="text-sm font-semibold text-[#c8f031]">
                      o {formatPrice(mensualidadMinima(rate.price)!.monthly, 0)} al mes a {mensualidadMinima(rate.price)!.meses} meses
                    </p>
                  )}
                </div>

                {/* Items incluidos */}
                {packageItems.length > 0 && (
                  <div className="flex-1 px-6 py-5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3">
                      {packageItems.map((item, j) => (
                        <div key={j} className="flex items-start gap-2.5">
                          <Check className="w-4 h-4 mt-0.5 text-primary shrink-0" />
                          <p className="text-sm text-foreground">{item}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Nota y CTA */}
                <div className="px-6 pb-6 pt-2 space-y-3">
                  {rate.package_note && (
                    <p className="text-xs text-muted-foreground border-t pt-3">{rate.package_note}</p>
                  )}
                  <Button className="w-full gap-2 min-h-12 rounded-full bg-[#c8f031] text-base font-bold text-navy hover:bg-[#c8f031] hover:brightness-95" asChild>
                    <Link href={coordinar}>{t?.package_cta_button ?? "Elegir este paquete"} <MoveRight className="w-4 h-4" /></Link>
                  </Button>
                </div>
              </div>
            </CarouselItem>
            );
          })}
        </CarouselContent>
        {packageRates.length > 1 && (
          <>
            <CarouselPrevious className="-left-4 md:-left-6" />
            <CarouselNext className="-right-4 md:-right-6" />
          </>
        )}
      </Carousel>
    </section>
  );
}
