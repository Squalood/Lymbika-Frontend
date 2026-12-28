"use client"
import { Heart, Search, ShoppingCart, User } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import MenuList from "./menu-list";
import ItemsMenuMobile from "./items-menu-mobile";
import ToggleTheme from "./toggle-theme";
import { useCart } from "@/hooks/use-cart";
import { useMontado } from "@/hooks/use-montado";
import { UseLovedProducts } from "@/hooks/use-loved-products";
import { LoggedInUser } from "./custom/user-login";
import { Button } from "./ui/button";
import { useEffect, useRef, useState } from "react";
import { SearchGeneral } from "./search-general";
import { AnimatePresence, motion } from "framer-motion";
import { esRutaDeFarmacia } from "@/lib/recomendador";
import { NavbarSectionType } from "@/types/single-types/navbar";
import { SondeoAvisos } from "@/components/features/avisos/sondeo-avisos";
import { ContadorAvisos } from "@/components/features/avisos/contador-avisos";

interface AuthUserProps {
    id?: number;
    username: string;
    email: string;
  }

  interface NavbarProps {
    user: AuthUserProps | null;
    navContent?: NavbarSectionType;
  }

  const Navbar = ({ user, navContent }: NavbarProps) => {
    const router = useRouter();
    const pathname = usePathname();
    const cart = useCart();
    const montado = useMontado();
    const { lovedItems } = UseLovedProducts();
    
    const [showSearch, setShowSearch] = useState(false);
    const searchRef = useRef<HTMLDivElement>(null)

    // La marca era un <h1> en todas las páginas; donde la página ya trae el suyo, sobra.
    const Marca = pathname === "/" || pathname === "/hospitals" ? "div" : "h1";
    const enFarmacia = esRutaDeFarmacia(pathname);
    const textColor = pathname === "/" ? "text-background" : "text-black";
    const fillColor = lovedItems.length > 0 ? (pathname === "/" ? "fill-background" : "fill-black") : "";
    const positionAbs = pathname === "/" ? "absolute top-8 left-0 right-0 z-50" : "";
    const positionSea = pathname === "/" ? "absolute top-24 left-0 right-0 z-50" : "";

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
        if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
            setShowSearch(false);
        }
        };

        if (showSearch) {
        document.addEventListener("mousedown", handleClickOutside);
        }

        return () => {
        document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [showSearch]);

    return (
        <div ref={searchRef}>
            {/* Avisos del equipo (contador y notificaciones): una sola consulta para todo el sitio. */}
            <SondeoAvisos activo={Boolean(user)} usuarioId={user?.id ?? null} />
            <div className={`${positionAbs} flex items-center justify-between p-4 mx-auto sm:max-w-4xl md:max-w-6xl`}>
                <Marca className={`flex items-center gap-2 text-2xl ${textColor} cursor-pointer`} onClick={() => router.push("/")}>
                    {/* Isotipo como máscara: toma el color del texto (blanco en la home, negro en lo demás). */}
                    <span
                        className="h-7 w-7 shrink-0 bg-current"
                        style={{
                            WebkitMask: "url(/logos/isotipo-lymbika.svg) center / contain no-repeat",
                            mask: "url(/logos/isotipo-lymbika.svg) center / contain no-repeat",
                        }}
                        aria-hidden
                    />
                    <span>
                    {navContent?.h1_brand_name ?? "Lymbika"} <span className="font-bold">{navContent?.h1_brand_suffix ?? "Healthcare"}</span>
                    </span>
                </Marca>
                <div className="items-center justify-between hidden lg:flex z-50">
                    <MenuList navContent={navContent} />
                </div>

                <div className="items-center justify-between gap-2 sm:gap-2 hidden lg:flex">
                    <Button variant="ghost" size="icon" className={`${textColor} hover:${!textColor}`} onClick={() => setShowSearch((prev) => !prev)} aria-label="Mostrar búsqueda">
                        <Search/>
                    </Button>

                    {cart.items.length === 0 ? enFarmacia && (
                    <Button variant="ghost" size="icon" className={`${textColor} hover:${!textColor}`} onClick={() => router.push("/cart")}>
                        <ShoppingCart />
                    </Button>
                    ) : (
                    <div className="flex gap-1" onClick={() => router.push("/cart")}>
                        <Button variant="ghost" size="sm" className={`${textColor} hover:${!textColor}`}>
                            <ShoppingCart />
                            <span>{cart.items.length}</span>
                        </Button>
                    </div>
                    )}

                    {lovedItems.length === 0 ? enFarmacia && (
                    <Button variant="ghost" size="sm" className={`${textColor} hover:${!textColor}`} onClick={() => router.push("/loved-products")}>
                        <Heart className={`${fillColor}`}/>
                    </Button>
                    ) : (
                    <Button variant="ghost" size="sm" className={`${textColor} hover:${!textColor}`} onClick={() => router.push("/loved-products")}>
                        <Heart className={`${fillColor}`}/>
                        <span>{lovedItems.length}</span>
                    </Button>
                    )}

                    
                    {/* Icono de usuario con nombre */}
                    <div className="flex items-center gap-2 cursor-pointer" onClick={() => router.push("/dashboard")}>
                        <Button variant="ghost" size="sm" className={`${textColor} hover:${!textColor}`}>
                            <User />
                            {user ? <LoggedInUser userData={user} /> : null}
                            <ContadorAvisos />
                        </Button>
                    </div>

                    {false && <ToggleTheme />}
                </div>

                <div className="flex gap-3 lg:hidden">
                    <Button variant="ghost" size="icon" className={`${textColor} hover:${!textColor}`} onClick={() => setShowSearch((prev) => !prev)} aria-label="Mostrar búsqueda">
                        <Search/>
                    </Button>
                    {/* En celular el carrito solo vivía dentro del menú: con productos, sale aquí. */}
                    {montado && cart.items.length > 0 && (
                        <Button variant="ghost" size="icon" className={`relative ${textColor}`} onClick={() => router.push("/cart")} aria-label={`Ver carrito, ${cart.items.length} productos`}>
                            <ShoppingCart />
                            <span className="absolute right-0 top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#c8f031] px-1 text-[10px] font-bold text-navy">{cart.items.length}</span>
                        </Button>
                    )}
                    <ItemsMenuMobile user={user} navContent={navContent} />
                </div>
            </div>
            <div className={`${positionSea} relative flex justify-end w-11/12 lg:max-w-5xl xl:max-w-6xl mx-auto`}>
                <AnimatePresence>
                    {showSearch && (
                    <motion.div
                        key="search-bar"
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -20 }}
                        transition={{ duration: 0.3 }}
                        className="absolute top-full w-full sm:w-96 z-50 mt-2"
                    >
                        {/* Los catálogos se piden hasta que alguien toca la barra (useSearch). */}
                        <SearchGeneral />
                    </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};

export default Navbar;