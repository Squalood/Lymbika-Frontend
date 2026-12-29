import type { Metadata } from "next";
import { Urbanist } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/navbar";
import { SessionErrorBanner } from "@/components/auth/session-error-banner";
import BarraCarrito from "@/components/barra-carrito";
import WhatsAppButton from "@/components/whatsapp-button";
import Recomendador from "@/components/features/recomendador/recomendador";
import Footer from "@/components/footer";
import SoloSitioPublico from "@/components/solo-sitio-publico";
//import { ThemeProvider } from "@/components/theme-provider"
import { Toaster } from "@/components/ui/sonner"
import NextTopLoader from 'nextjs-toploader'
import { getUserMeLoader } from "./data/services/get-user-me-loader";
import Script from "next/script";
import Image from "next/image";
import { GA_TRACKING_ID } from "@/lib/gtag";
import { getNavbarContent, getSiteConfig } from "@/lib/strapi/pages";
import { SiteConfigProvider } from "@/components/site-config-provider";
import { SITE_URL } from "@/lib/seo";
import { Suspense, cache } from "react";
import { connection } from "next/server";


const urbanist = Urbanist({ subsets: ["latin"], display: "swap" });

// Valores por defecto para todo el sitio. Cada page.tsx pone su propio
// título, descripción y canónica relativa ("/shop"); `metadataBase` la
// completa con el dominio. Las canónicas no van en layouts: las heredan
// todas las rutas hijas y Google las toma como copias de la página padre.
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: "Lymbika Healthcare",
  description:
    "Farmacia en línea, doctores, clínicas, cirugías y membresía de salud con Lymbika Healthcare.",
  openGraph: {
    siteName: "Lymbika Healthcare",
    locale: "es_MX",
    type: "website",
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.ico",
    apple: "/apple-touch-icon.png",
  },
};

/**
 * La sesión (`/users/me`, sin caché) ya no detiene la página (28-dic-2026, Dr. Parra: «lenta la
 * entrada»): antes todo el sitio esperaba esa lectura antes de pintar el primer byte. Ahora la
 * barra y el aviso de sesión llegan por streaming; mientras, la barra sale como sin sesión.
 * `cache` es por petición: no se comparte entre usuarios.
 */
const usuario = cache(getUserMeLoader);

async function BarraConSesion({ navContent }: { navContent: Awaited<ReturnType<typeof getNavbarContent>> }) {
  const userData = await usuario();
  return (
    <>
      <SessionErrorBanner error={userData.error} />
      <SoloSitioPublico>
        <Navbar user={userData.ok ? userData.data : null} navContent={navContent} />
      </SoloSitioPublico>
    </>
  );
}

async function CarritoConSesion() {
  const userData = await usuario();
  return <BarraCarrito user={userData.ok ? userData.data : null} />;
}

export default async function RootLayout({children,}: Readonly<{children: React.ReactNode;}>) {
  // Antes la sesión volvía dinámico todo el sitio; se conserva igual (sin esperar a Strapi).
  await connection();
  // La sesión empieza a leerse ya, en paralelo; la barra la espera dentro de su Suspense.
  void usuario();
  // Contenido del sitio con caché de 1 h (no depende de quién entra).
  const [navContent, siteConfig] = await Promise.all([getNavbarContent(), getSiteConfig()]);

  return (
    <html lang="es" data-scroll-behavior="smooth">
      <body className={urbanist.className}>

        {/* Google Analytics */}
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`}
          strategy="afterInteractive"
        />
        <Script id="google-analytics" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GA_TRACKING_ID}');
          `}
        </Script>

        {/* Facebook Pixel Code */}
        <Script id="facebook-pixel" strategy="afterInteractive">
          {`
            !function(f,b,e,v,n,t,s)
            {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
            n.callMethod.apply(n,arguments):n.queue.push(arguments)};
            if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
            n.queue=[];t=b.createElement(e);t.async=!0;
            t.src=v;s=b.getElementsByTagName(e)[0];
            s.parentNode.insertBefore(t,s)}(window,document,'script',
            'https://connect.facebook.net/en_US/fbevents.js');
            fbq('init', '1341384531034676');
            fbq('track', 'PageView');
          `}
        </Script>
        <noscript>
          <Image
            height={1}
            width={1}
            style={{ display: "none" }}
            src="https://www.facebook.com/tr?id=1341384531034676&ev=PageView&noscript=1"
            alt="Facebook Pixel"
            unoptimized
          />
        </noscript>

        <SiteConfigProvider config={siteConfig}>
          <NextTopLoader/>
          <Suspense
            fallback={
              <SoloSitioPublico>
                <Navbar user={null} navContent={navContent} />
              </SoloSitioPublico>
            }
          >
            <BarraConSesion navContent={navContent} />
          </Suspense>
            {children}
          <Toaster richColors/>
          <SoloSitioPublico>
            <Footer />
            <Suspense fallback={null}>
              <CarritoConSesion />
            </Suspense>
          </SoloSitioPublico>
          <WhatsAppButton />
          {/* Asistente de farmacia (Lymbika-Backend/docs/recomendador.md). Se enciende con
              NEXT_PUBLIC_RECOMENDADOR, que se revisa dentro del componente (en el navegador). */}
          <Recomendador />
        </SiteConfigProvider>
      </body>
    </html>
  );
}