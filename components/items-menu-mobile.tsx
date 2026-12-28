"use client";

import { useRef, useState } from "react";
import {
  BriefcaseMedical,
  Building,
  Building2,
  CreditCard,
  FlaskConical,
  FolderOpen,
  Info,
  MapPin,
  Menu,
  PillBottle,
  Scissors,
  ShieldCheck,
  Stethoscope,
  User,
} from "lucide-react";
import { abrirAsistenteSalud, rutaAsistente } from "@/lib/asistente-salud";
import { rutaCotizar } from "@/lib/hospitales-red";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import Link from "next/link";
import { CategoryType } from "@/types/category";
import { useGetCategories } from "@/hooks/use-categories";
import { useCart } from "@/hooks/use-cart";
import { UseLovedProducts } from "@/hooks/use-loved-products";
import { LoggedInUser } from "./custom/user-login";
import { useGetClinics } from "@/hooks/use-clinics";
import { useGetHospitals } from "@/hooks/use-hospitals";
import { HospitalesMenuMovil } from "@/components/hospitales-menu";
import { useGetFeaturedSurgeries, FeaturedSurgeryType } from "@/hooks/use-featured-surgeries";
import { ClinicType } from "@/types/clinic";
import { ScrollArea } from "@/components/ui/scroll-area";
import { NavbarSectionType } from "@/types/single-types/navbar";
import { ContadorAvisos } from "@/components/features/avisos/contador-avisos";

interface AuthUserProps {
  username: string;
  email: string;
}

interface NavbarProps {
  user: AuthUserProps | null;
  navContent?: NavbarSectionType;
}

const ItemsMenuMobile = ({ user, navContent }: NavbarProps) => {
  const { loading, result } = useGetCategories();
  const { clinics } = useGetClinics();
  const { hospitals } = useGetHospitals();
  const { surgeries } = useGetFeaturedSurgeries();
  const [abierto, setAbierto] = useState(false);
  const cart = useCart();
  const { lovedItems } = UseLovedProducts();

  // Al seguir un enlace, el foco no regresa al botón (subía la página) y, si es una sección de
  // esta misma página, se baja a ella ya cerrado el menú: antes el desplazamiento está bloqueado.
  const destino = useRef<string | null>(null);
  const alCerrar = (e: Event) => {
    if (destino.current === null) return;
    e.preventDefault();
    const [ruta, hash] = destino.current.split("#");
    destino.current = null;
    if (!hash || ruta !== window.location.pathname) return;
    const id = hash.startsWith("asistente-") ? "asistente" : hash;
    setTimeout(() => document.getElementById(id)?.scrollIntoView({ block: "start" }), 50);
  };
  const subItemClass = "flex min-h-11 flex-1 items-center rounded-xl px-3 text-sm transition-colors hover:bg-accent";
  const directo = "flex min-h-14 items-center gap-3 border-b px-1 font-semibold";
  const cabecera = "min-h-14 items-center px-1 py-0 text-base font-semibold hover:no-underline";
  const contador = "rounded-full bg-primary px-2 py-0.5 text-xs font-semibold text-primary-foreground";
  const cuenta = "flex min-h-12 items-center gap-3 rounded-xl px-1 text-sm";

  return (
    <Sheet open={abierto} onOpenChange={setAbierto}>
      <SheetTrigger asChild>
        <Button variant="outline" size="icon" className="relative" aria-label="Abrir menú">
          <Menu />
          <ContadorAvisos className="absolute -right-2 -top-2" />
        </Button>
      </SheetTrigger>

      <SheetContent
        side="right"
        className="w-[88%] max-w-sm rounded-l-3xl p-0"
        onCloseAutoFocus={alCerrar}
      >
        <ScrollArea className="h-full">
          <SheetHeader className="px-5 pb-2 pt-5 text-left">
            <SheetTitle>{navContent?.mobile_menu_title ?? "Menú"}</SheetTitle>
          </SheetHeader>

          {/* Cualquier enlace cierra el menú: varios llevan a una sección de la misma página. */}
          <nav aria-label="Menú principal" className="px-5 pb-8 text-navy" onClick={(e) => {
            const enlace = (e.target as HTMLElement).closest("a");
            if (!enlace) return;
            destino.current = enlace.getAttribute("href");
            setAbierto(false);
          }}>
            <Link href="/case/start" className="mb-2 flex min-h-12 items-center justify-center rounded-full bg-[#c8f031] font-bold">
              Cotizar mi cirugía
            </Link>

            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="surgeries">
                <AccordionTrigger className={cabecera}>
                  <span className="flex items-center gap-3"><Scissors className="h-5 w-5 text-primary" aria-hidden /> {navContent?.surgeries_trigger ?? "Cirugías"}</span>
                </AccordionTrigger>
                <AccordionContent className="pb-3">
                  {surgeries.map((item: FeaturedSurgeryType) => (
                    <Link key={item.service.id} href={`/specialty/${item.service.specialty!.slug}/${item.service.slug}`} className={subItemClass}>
                      {item.service.name}
                    </Link>
                  ))}
                  <Link href="/specialty" className={`${subItemClass} font-semibold text-primary`}>
                    {navContent?.services_item_title ?? "Todas las especialidades"}
                  </Link>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <Link href="/doctor-catalog" className={directo}><Stethoscope className="h-5 w-5 text-primary" aria-hidden /> Especialistas</Link>

            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="clinics">
                <AccordionTrigger className={cabecera}>
                  <span className="flex items-center gap-3"><Building2 className="h-5 w-5 text-primary" aria-hidden /> {navContent?.clinics_trigger ?? "Hospitales"}</span>
                </AccordionTrigger>
                <AccordionContent className="space-y-1 pb-3">
                  <HospitalesMenuMovil hospitals={hospitals} className={subItemClass} />
                  {[...clinics].sort((a, b) => Number(b.featuredClinic) - Number(a.featuredClinic) || a.title.localeCompare(b.title, "es")).map((clinic: ClinicType) => (
                    <Link key={clinic.id} href={`/clinics/${clinic.slug}`} className={subItemClass}>{clinic.title}</Link>
                  ))}
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <Link href={rutaAsistente("estudios")} onClick={() => abrirAsistenteSalud("estudios")} className={directo}><FlaskConical className="h-5 w-5 text-primary" aria-hidden /> Estudios</Link>

            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="pharmacy">
                <AccordionTrigger className={cabecera}>
                  <span className="flex items-center gap-3"><PillBottle className="h-5 w-5 text-primary" aria-hidden /> {navContent?.pharmacy_trigger ?? "Farmacia"}</span>
                </AccordionTrigger>
                <AccordionContent className="pb-3">
                  <Link href="/shop" className={`${subItemClass} font-semibold text-primary`}>Ir a la farmacia en línea</Link>
                  {!loading && Array.isArray(result) && result.map((category: CategoryType) => (
                    <Link key={category.id} href={`/category/${category.slug}`} className={subItemClass}>{category.categoryName}</Link>
                  ))}
                  <Link href="/cart" className={subItemClass}>
                    <span className="flex-1">{navContent?.mobile_cart_link ?? "Carrito"}</span>
                    {cart.items.length > 0 && <span className={contador}>{cart.items.length}</span>}
                  </Link>
                  <Link href="/loved-products" className={subItemClass}>
                    <span className="flex-1">{navContent?.mobile_wishlist_link ?? "Mi Lista"}</span>
                    {lovedItems.length > 0 && <span className={contador}>{lovedItems.length}</span>}
                  </Link>
                  <Link href="/membership" className={subItemClass}>{navContent?.membership_item_title ?? "Membresías"}</Link>
                </AccordionContent>
              </AccordionItem>
            </Accordion>

            <Link href={rutaCotizar({ pago: "meses" })} className={directo}><CreditCard className="h-5 w-5 text-primary" aria-hidden /> Financiamiento</Link>
            <Link href={rutaCotizar({ pago: "seguro" })} className={directo}><ShieldCheck className="h-5 w-5 text-primary" aria-hidden /> Seguros</Link>
            <Link href="/#centros" className={directo}><MapPin className="h-5 w-5 text-primary" aria-hidden /> Centros de atención</Link>
            <Link href="/#mi-caso" className={`${directo} border-b-0`}><FolderOpen className="h-5 w-5 text-primary" aria-hidden /> Mi caso o cotización</Link>

            <div className="mt-4 rounded-2xl bg-slate-100 px-4 py-2 text-navy">
              <Link href="/dashboard" className={cuenta}>
                <User className="h-5 w-5" aria-hidden />
                <span className="flex-1">Mi cuenta</span>
                <ContadorAvisos />
                {user && <span className="text-xs text-slate-600"><LoggedInUser userData={user} /></span>}
              </Link>
              <Link href="/for-doctors" className={cuenta}><BriefcaseMedical className="h-5 w-5" aria-hidden /> Soy médico</Link>
              <Link href="/#organizaciones" className={cuenta}><Building className="h-5 w-5" aria-hidden /> Soy empresa</Link>
              <Link href="/about" className={cuenta}><Info className="h-5 w-5" aria-hidden /> Sobre nosotros</Link>
            </div>
          </nav>
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
};

export default ItemsMenuMobile;
