import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { FaqType } from "@/types/faq";

type FaqProps = {
  faqGroup: FaqType;
  /** Por defecto, el título del faq-group. */
  title?: string;
  /** Por defecto, la descripción del faq-group. */
  description?: string;
  /** Encabezado y márgenes más cortos (home). */
  compacta?: boolean;
};

/**
 * FAQ de diseño simple: título centrado y acordeón. Lo usan la home y
 * /membership. Para el diseño de tarjeta (encabezado oscuro y preguntas
 * numeradas) está FaqCard.
 *
 * Es server component: las preguntas salen en el HTML y Google las lee.
 */
const Faq = ({ faqGroup, title, description, compacta }: FaqProps) => {
  const preguntas = faqGroup.faq ?? [];
  if (preguntas.length === 0) return null;

  const encabezado = title ?? faqGroup.title;
  const descripcion = description ?? faqGroup.descripction;

  return (
    <section className={compacta ? "mx-auto max-w-6xl pt-8 sm:py-12" : "max-w-6xl py-4 mx-auto sm:py-16 sm:px-24"}>
      {(encabezado || descripcion) && (
        <div className="flex text-center justify-center items-center gap-4 flex-col px-4">
          {encabezado && (
            <h2 className={compacta ? "text-3xl font-bold tracking-tight text-navy sm:text-4xl" : "text-3xl md:text-5xl tracking-tighter max-w-xl text-center font-semibold"}>
              {encabezado}
            </h2>
          )}
          {descripcion && (
            <p className="text-muted-foreground text-lg max-w-2xl">{descripcion}</p>
          )}
        </div>
      )}
      <div className={compacta ? "w-full px-5 py-3" : "w-full py-8 px-4"}>
        <div className="max-w-3xl w-full mx-auto">
          <Accordion type="single" collapsible className="w-full">
            {preguntas.map((faq) => (
              <AccordionItem key={faq.id} value={`faq-${faq.id}`}>
                <AccordionTrigger className={compacta ? "py-3.5 text-left" : undefined}>{faq.question}</AccordionTrigger>
                <AccordionContent className="text-gray-500">{faq.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      </div>
    </section>
  );
};

export default Faq;
