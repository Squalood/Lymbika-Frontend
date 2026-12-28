"use client"

import * as React from "react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
  navigationMenuTriggerStyle,
} from "@/components/ui/navigation-menu"
import { useGetCategories } from "@/hooks/use-categories"
import { Skeleton } from "./ui/skeleton"
import Image from "next/image"
import { usePathname, useRouter } from "next/navigation"
import { useGetClinics } from "@/hooks/use-clinics"
import { useGetHospitals } from "@/hooks/use-hospitals"
import { abrirAsistenteSalud, rutaAsistente } from "@/lib/asistente-salud"
import { rutaCotizar } from "@/lib/hospitales-red"
import { HospitalesMenu } from "@/components/hospitales-menu"
import { useGetFeaturedSurgeries } from "@/hooks/use-featured-surgeries"
import ClinicsList from "./clinics-list"
import SurgeriesList from "./surgeries-list"
import CategoryList from "./category-list"
import { NavbarSectionType } from "@/types/single-types/navbar"
import { useSiteConfig } from "@/components/site-config-provider";

type MenuListProps = {
  navContent?: NavbarSectionType;
};

const MenuList = ({ navContent }: MenuListProps) => {
  const { membershipName } = useSiteConfig();
  const { loading, result,} = useGetCategories();
  const { clinics } = useGetClinics();
  const { hospitals } = useGetHospitals();
  const { surgeries } = useGetFeaturedSurgeries();
  const pathname = usePathname();
  const router = useRouter();

  const navStyle = pathname === "/" ? "" : "text-black"

  const brandImageUrl = navContent?.about_brand_image?.url ?? "/logos/logo-lymbika.svg";

  if (loading) {
    return <div className="grid grid-cols-4 gap-4">
            <Skeleton className=" w-[100px] h-[20px] rounded-full" />
            <Skeleton className=" w-[100px] h-[20px] rounded-full" />
            <Skeleton className=" w-[100px] h-[20px] rounded-full" />
            <Skeleton className=" w-[100px] h-[20px] rounded-full" />
           </div>
  }

  return (
    <NavigationMenu>
      <NavigationMenuList>
        {surgeries.length > 0 && (
          <NavigationMenuItem>
            <NavigationMenuTrigger className={navStyle}>
              {navContent?.surgeries_trigger ?? "Cirugías"}
            </NavigationMenuTrigger>
            <NavigationMenuContent>
              <SurgeriesList
                surgeries={surgeries}
                title={navContent?.surgeries_featured_title}
              />
              <ul className="grid grid-cols-3 gap-2 border-t p-3 text-sm font-semibold">
                <li><NavigationMenuLink asChild><Link href="/case/start" className="flex min-h-11 items-center justify-center rounded-xl bg-primary px-3 text-white hover:brightness-110">Cotizar mi cirugía</Link></NavigationMenuLink></li>
                <li><NavigationMenuLink asChild><Link href={rutaCotizar({ pago: "meses" })} className="flex min-h-11 items-center justify-center rounded-xl px-3 hover:bg-accent">Financiamiento</Link></NavigationMenuLink></li>
                <li><NavigationMenuLink asChild><Link href={rutaCotizar({ pago: "seguro" })} className="flex min-h-11 items-center justify-center rounded-xl px-3 hover:bg-accent">Usar mi seguro</Link></NavigationMenuLink></li>
              </ul>
            </NavigationMenuContent>
          </NavigationMenuItem>
        )}

        <NavigationMenuItem>
          <NavigationMenuTrigger className={navStyle}>
            {navContent?.clinics_trigger ?? "Clínicas"}
          </NavigationMenuTrigger>
          <NavigationMenuContent>
            {/* Los hospitales van siempre; si se publican clínicas en Strapi, se suman arriba. */}
            {clinics.length > 0 && (
              <ClinicsList
                clinics={clinics}
                featuredTitle={navContent?.clinics_featured_title}
                othersTitle={navContent?.clinics_others_title}
              />
            )}
            <HospitalesMenu hospitals={hospitals} />
          </NavigationMenuContent>
        </NavigationMenuItem>

        <NavigationMenuItem>
          <NavigationMenuLink asChild>
            <Link href="/doctor-catalog" className={cn(navigationMenuTriggerStyle(), navStyle)}>Especialistas</Link>
          </NavigationMenuLink>
        </NavigationMenuItem>

        <NavigationMenuItem>
          <NavigationMenuLink asChild>
            <Link href={rutaAsistente("estudios")} onClick={() => abrirAsistenteSalud("estudios")} className={cn(navigationMenuTriggerStyle(), navStyle)}>Estudios</Link>
          </NavigationMenuLink>
        </NavigationMenuItem>

        <NavigationMenuItem>
          <NavigationMenuTrigger className={navStyle} onClick={() => router.push("/shop")}>
            {navContent?.pharmacy_trigger ?? "Farmacia"}
          </NavigationMenuTrigger>
          <NavigationMenuContent>
            <CategoryList category={result}/>
          </NavigationMenuContent>
        </NavigationMenuItem>

        <NavigationMenuItem>
          <NavigationMenuTrigger className={navStyle}>
            {navContent?.about_trigger ?? "Sobre Nosotros"}
          </NavigationMenuTrigger>
          <NavigationMenuContent>
            <ul className="grid gap-2 p-4 md:w-[400px] lg:w-[500px] lg:grid-cols-[.75fr_1fr]">
              <li className="row-span-6">
                <NavigationMenuLink asChild>
                  <Link
                    className="flex h-full w-full select-none flex-col justify-end rounded-md bg-gradient-to-b from-muted to-primary p-6 no-underline outline-none focus:shadow-md"
                    href="/about"
                  >
                    <Image
                        src={brandImageUrl}
                        alt="imagen"
                        width={500}
                        height={500}
                        className="rounded-xl"
                    />
                    <div className="mb-2 mt-4 text-lg font-bold text-muted">
                      {navContent?.about_brand ?? "Lymbika"}
                    </div>
                    <p className="text-sm leading-tight text-muted">
                      {navContent?.about_brand_description ?? "Hacemos la salud accesible: Procesos claros, precios transparentes y una experiencia diseñada para tu comodidad."}
                    </p>
                  </Link>
                </NavigationMenuLink>
              </li>
              <ListItem href="/#mi-caso" title="Mi caso">
                Recupera tu cotización o retoma tu atención.
              </ListItem>
              <ListItem href="/shop" title={navContent?.pharmacy_item_title ?? "Farmacia y Tienda"}>
                {navContent?.pharmacy_item_description ?? "Accede a nuestros artículos"}
              </ListItem>
              <ListItem href="/specialty" title={navContent?.services_item_title ?? "Atención Primaria y Especialidades"}>
                {navContent?.services_item_description ?? "Tratamientos y servicios con doctores especializados."}
              </ListItem>
              <ListItem href="/for-doctors" title={navContent?.doctors_item_title ?? "¿Eres doctor?"}>
                {navContent?.doctors_item_description ?? "Del consultorio al negocio. El sistema operativo de tu práctica médica privada."}
              </ListItem>
              <ListItem href="/membership" title={navContent?.membership_item_title ?? "Planes y Membresías"}>
                {navContent?.membership_item_description ?? `Con nuestra membresía ${membershipName}, accede a medicamentos y productos de la salud a precio de proveedor.`}
              </ListItem>
              <ListItem href="/#organizaciones" title="Soy empresa">
                Salud coordinada para colaboradores y afiliados.
              </ListItem>
            </ul>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}

export default MenuList

const ListItem = React.forwardRef<
  React.ElementRef<"a">,
  React.ComponentPropsWithoutRef<"a">
>(({ className, title, children, ...props }, ref) => {
  return (
    <li>
      <NavigationMenuLink asChild>
        <a
          ref={ref}
          className={cn(
            "block select-none space-y-1 rounded-md p-3 leading-none no-underline outline-none transition-colors hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground",
            className
          )}
          {...props}
        >
          <div className="text-sm font-medium leading-none">{title}</div>
          <p className="line-clamp-2 text-sm leading-snug text-muted-foreground">
            {children}
          </p>
        </a>
      </NavigationMenuLink>
    </li>
  )
})
ListItem.displayName = "ListItem"
